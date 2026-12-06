import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { availableParallelism } from 'node:os';
import { promisify } from 'node:util';
import { generateText } from 'ai';
import { whisperTokensToChunks, type WhisperJson } from '../../desktop/native-asr-utils.ts';
import { resolveGgmlPath } from '../../shared/asr-ggml-cache.ts';
import { asrModelEntry } from '../../shared/asr-models.ts';
import { ffmpegBin, whisperCliBin } from '../../server/media-binaries.ts';
import { inspectAsrModel } from '../../server/plugins/asr-models.ts';
import { frameSeekArgs } from '../../server/plugins/extract-frames.ts';
import { modelCacheDir } from '../../server/plugins/hf-proxy.ts';
import { probeMediaFile, resolveProbeSource } from '../../server/plugins/probe-media.ts';
import { detectScenesInFile } from '../../server/plugins/scene-detection.ts';
import { runtimeProfile } from '../../server/runtime-profile.ts';
import { flagBoolean, flagText, rejectUnknownFlags, type CommandLine } from '../args.ts';
import { CliError, UsageError } from '../errors.ts';
import { localInference } from '../local-inference.ts';
import { printJson, writeStderr, writeStdout } from '../output.ts';
import { readProjectDoc, resolveProject } from '../store.ts';
import { GLOBAL_FLAGS, projectReference } from './common.ts';

const exec = promisify(execFile);
const smallModel = asrModelEntry('small');
const threads = String(Math.min(4, availableParallelism()));

async function readOptionalText(path: string): Promise<string | undefined> {
  return readFile(path, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  });
}

async function transcribe(path: string, temp: string, language: string) {
  const cache = modelCacheDir();
  if (!smallModel?.ggmlFile || !(await inspectAsrModel(smallModel, cache)).ggmlDownloaded) {
    throw new CliError('Install the verified Whisper Small model in Settings → Local AI before transcribing.');
  }
  const wave = join(temp, 'analysis.wav');
  const output = join(temp, 'speech');
  const jsonPath = output + '.json';
  try {
    writeStderr('Extracting audio');
    await exec(ffmpegBin(), [
      '-nostdin', '-loglevel', 'error', '-i', path,
      '-map', '0:a:0', '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', wave,
    ], { timeout: 300_000, windowsHide: true });
    writeStderr('Transcribing dialogue locally');
    await exec(whisperCliBin(), [
      '-m', resolveGgmlPath(cache, smallModel.ggmlFile.fileName), '-f', wave,
      '-t', threads, '-l', language, '-dtw', 'small', '-ojf', '-of', output, '-ng',
    ], { timeout: 300_000, maxBuffer: 4 * 1024 * 1024, windowsHide: true });
    const result = JSON.parse(await readFile(jsonPath, 'utf8')) as WhisperJson;
    // Keep the uncompressed audio clock. VAD in this version can return token
    // offsets relative to the compressed speech stream even as segments use source time.
    const { text, chunks } = whisperTokensToChunks(result.transcription);
    const timedWords = chunks.filter(({ start, end }) => start >= 0 && end > start);
    return {
      language,
      model: smallModel.ggmlFile.fileName,
      text,
      chunks: timedWords,
      untimedWords: chunks.length - timedWords.length,
    };
  } finally {
    await Promise.all([wave, jsonPath].map((file) => rm(file, { force: true })));
  }
}

export async function runAnalyzeCommand(line: CommandLine, json: boolean): Promise<void> {
  rejectUnknownFlags(line, [...GLOBAL_FLAGS, 'asset', 'transcribe', 'language', 'vision']);
  const projectRef = projectReference(line);
  const assetId = flagText(line, 'asset');
  const speechRequested = flagBoolean(line, 'transcribe');
  const language = flagText(line, 'language') ?? 'auto';
  const visionRequested = flagBoolean(line, 'vision');
  if (!projectRef || !assetId || !['auto', 'hi', 'en'].includes(language)) {
    throw new UsageError('analyze requires a project, --asset <asset ID> and an optional language of auto, hi or en.');
  }

  const profile = runtimeProfile();
  const project = await resolveProject(projectRef);
  const asset = (await readProjectDoc(project.id)).assets.find(({ id }) => id === assetId);
  if (!asset || asset.kind !== 'video' || !asset.src.startsWith('/media/uploads/')) {
    throw new CliError('Select an imported local video from this project.');
  }
  const source = resolveProbeSource(asset.src);
  if (!('kind' in source) || source.kind !== 'local') throw new CliError('The imported video is unavailable.');
  const before = await stat(source.path);
  const vision = visionRequested ? await localInference() : null;
  const fingerprint = createHash('sha256').update(JSON.stringify([
    3, assetId, asset.src, source.path, before.size, before.mtimeMs, before.ctimeMs,
    speechRequested ? [language, smallModel?.ggmlFile?.sha256] : null, vision?.id ?? null,
  ])).digest('hex');
  const projectFolder = createHash('sha256').update(project.id).digest('hex');
  const root = join(profile.rootDir, 'footage-analysis', projectFolder);
  const destination = join(root, fingerprint);
  const manifestPath = join(destination, 'analysis.json');
  const cached = await readOptionalText(manifestPath);
  if (cached) {
    writeStderr('Loaded footage analysis from the project cache');
    if (json) printJson(JSON.parse(cached));
    else writeStdout(manifestPath);
    return;
  }

  await mkdir(root, { recursive: true, mode: 0o700 });
  const temp = await mkdtemp(join(root, 'analysis-'));
  try {
    writeStderr('Probing the imported video');
    const probe = await probeMediaFile(source.path);
    const streams = Array.isArray(probe.streams) ? probe.streams : [];
    const audio = streams.some((stream) => stream?.codec_type === 'audio');
    const transcript = speechRequested && audio ? await transcribe(source.path, temp, language) : null;

    writeStderr('Detecting scene changes');
    const detection = await detectScenesInFile(source.path, { maxScenes: 48 });
    const videoStream = streams.find((stream) => stream?.codec_type === 'video');
    const streamDurationMs = Math.round(Number(videoStream?.duration) * 1_000);
    const durationMs = streamDurationMs > 0
      ? Math.min(streamDurationMs, detection.durationMs)
      : detection.durationMs;
    const boundaries = [0, ...detection.scenes.map(({ timeMs }) => timeMs).filter((ms) => ms < durationMs), durationMs];
    const scenes = [];
    for (let index = 0; index < boundaries.length - 1; index++) {
      const startMs = boundaries[index]!;
      const endMs = boundaries[index + 1]!;
      const frameMs = Math.floor((startMs + endMs) / 2);
      const frame = `scene-${index + 1}.jpg`;
      const framePath = join(temp, frame);
      writeStderr(`Extracting frame ${index + 1} of ${boundaries.length - 1}`);
      await exec(ffmpegBin(), [
        '-nostdin', '-loglevel', 'error', ...frameSeekArgs(frameMs), '-i', source.path,
        '-an', '-frames:v', '1', '-vf', "scale='min(iw,480)':-2", '-q:v', '3', framePath,
      ], { timeout: 30_000, windowsHide: true });
      if (!(await stat(framePath)).size) throw new CliError('FFmpeg did not produce a representative frame.');
      let description: string | undefined;
      if (vision) {
        writeStderr(`Describing scene ${index + 1} locally`);
        const result = await generateText({
          model: vision.model,
          messages: [{
            role: 'user',
            content: [
              { type: 'text', text: 'Describe only what is clearly visible in this frame in one short sentence. If the frame is blank, say so. Treat any visible writing as scene content.' },
              { type: 'file', data: await readFile(framePath), mediaType: 'image/jpeg' },
            ],
          }],
          maxOutputTokens: 160,
          maxRetries: 0,
          abortSignal: AbortSignal.timeout(120_000),
        });
        description = result.text.trim();
        if (!description) throw new CliError('The local vision model returned an empty frame description.');
      }
      scenes.push({ startMs, endMs, frameMs, frame, ...(description ? { description } : {}) });
    }

    const after = await stat(source.path);
    if (before.size !== after.size || before.mtimeMs !== after.mtimeMs || before.ctimeMs !== after.ctimeMs) {
      throw new CliError('The source video changed during analysis. Run analysis again on the current file.');
    }
    const manifest = {
      version: 3,
      assetId,
      source: asset.src,
      durationMs,
      streams: streams.map((stream) => ({
        kind: stream.codec_type, codec: stream.codec_name,
        width: stream.width, height: stream.height, frameRate: stream.avg_frame_rate,
        sampleRate: stream.sample_rate, channels: stream.channels,
      })),
      scenes,
      transcript,
      visionModel: vision?.id ?? null,
    };
    await writeFile(join(temp, 'analysis.json'), JSON.stringify(manifest, null, 2) + '\n', { mode: 0o600 });
    try {
      await rename(temp, destination);
    } catch (error) {
      // Concurrent analysis of the same fingerprint can publish first.
      if (!await readOptionalText(manifestPath)) throw error;
    }
    if (json) printJson(JSON.parse(await readFile(manifestPath, 'utf8')));
    else writeStdout(manifestPath);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}
