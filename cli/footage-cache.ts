import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { runtimeProfile } from '../server/runtime-profile.ts';

export function footageCacheRoot(projectId: string): string {
  const folder = createHash('sha256').update(projectId).digest('hex');
  return join(runtimeProfile().rootDir, 'footage-analysis', folder);
}

export async function sourceStamp(src: string, path: string): Promise<string> {
  const file = await stat(path);
  return createHash('sha256').update(JSON.stringify([
    src, path, file.size, file.mtimeMs, file.ctimeMs,
  ])).digest('hex');
}

interface AnalysisScene {
  startMs: number;
  endMs: number;
  description?: string;
}

interface AnalysisWord {
  text: string;
  start: number;
  end: number;
}

interface FootageManifest {
  assetId: string;
  sourceStamp: string;
  scenes: AnalysisScene[];
  transcript?: { chunks?: AnalysisWord[] };
}

export async function cachedFootage(projectId: string, stamps: ReadonlyMap<string, string>) {
  const root = footageCacheRoot(projectId);
  const entries = await readdir(root, { withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  const manifests: FootageManifest[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^[a-f0-9]{64}$/.test(entry.name)) continue;
    const path = join(root, entry.name, 'analysis.json');
    const info = await stat(path).catch(() => undefined);
    if (!info?.isFile() || info.size > 2_000_000) continue;
    try {
      const manifest = JSON.parse(await readFile(path, 'utf8')) as FootageManifest;
      if (typeof manifest.assetId !== 'string' || typeof manifest.sourceStamp !== 'string'
        || manifest.sourceStamp !== stamps.get(manifest.assetId) || !Array.isArray(manifest.scenes)) continue;
      manifests.push(manifest);
    } catch {
      // A malformed derived cache entry can be rebuilt from the original media.
    }
  }
  return manifests;
}
