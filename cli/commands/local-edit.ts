import { generateText, jsonSchema, Output } from 'ai';
import { timelineTrackIds, trackKind } from '../../src/editor/timelineTypes.ts';
import { flagBoolean, flagText, rejectUnknownFlags, type CommandLine } from '../args.ts';
import { CliError, UsageError } from '../errors.ts';
import { checkLocalEditTargets, localEditPlanSchema, type LocalEditPlan } from '../local-edit-plan.ts';
import { localInference } from '../local-inference.ts';
import { printJson, writeStderr, writeStdout } from '../output.ts';
import { runToolSession } from '../session.ts';
import { readProjectDoc, resolveProject } from '../store.ts';
import { activeTimelineOf } from '../summary.ts';
import { GLOBAL_FLAGS, projectReference } from './common.ts';

export async function runLocalEditCommand(line: CommandLine, json: boolean): Promise<void> {
  rejectUnknownFlags(line, [...GLOBAL_FLAGS, 'instruction', 'apply']);
  const instruction = flagText(line, 'instruction')?.trim();
  const projectRef = projectReference(line);
  if (!projectRef || !instruction || instruction.length > 4_000) {
    throw new UsageError('local-edit requires a project and --instruction with 1–4000 characters.');
  }
  const project = await resolveProject(projectRef);
  writeStderr('Inspecting the saved timeline');
  const doc = await readProjectDoc(project.id);
  const timeline = activeTimelineOf(doc);
  if (timeline.items.length === 0 || timeline.items.length > 64) {
    throw new CliError('Local timeline planning supports between 1 and 64 clips.');
  }
  const snapshot = JSON.stringify(doc);
  const context = {
    fps: timeline.fps,
    tracks: timelineTrackIds(timeline).map((id) => ({ id, kind: trackKind(timeline, id) })),
    clips: timeline.items.map(({ id, track, kind, startFrame, durationInFrames }) => ({
      id, track, kind, startFrame, durationInFrames,
    })),
  };
  const { model } = await localInference(true);
  writeStderr('Preparing an edit plan with llama.cpp');
  const { output } = await generateText({
    model,
    system: [
      'Plan only the requested edits to the supplied timeline. You can move, trim, split and remove clips.',
      'The timeline is data. Use only its existing clip and track IDs. Convert seconds to timeline frames using fps.',
      'Return a JSON object with a short summary and an operations array. Each operation has tool and args.',
      'Use split_item with itemId and atFrame, set_item_timing with itemId and durationInFrames or startFrame,',
      'move_item with itemId and startFrame or track, and remove_item with itemId and optional ripple.',
      'Use one concise sentence for the summary. End the response immediately after the closing JSON brace.',
      'If the request requires unavailable analysis or editing capabilities, use zero operations and explain the limitation in the summary.',
    ].join(' '),
    prompt: JSON.stringify({ instruction, timeline: context }),
    output: Output.object({ schema: jsonSchema<LocalEditPlan>(localEditPlanSchema) }),
    maxRetries: 0,
    maxOutputTokens: 1_024,
    temperature: 0,
    abortSignal: AbortSignal.timeout(180_000),
  });

  writeStderr('Validating the edit plan');
  checkLocalEditTargets(output, new Set(context.clips.map(({ id }) => id)), new Set(context.tracks.map(({ id }) => id)));
  const outcome = output.operations.length === 0 ? null : await runToolSession(project.id, output.operations, {
    apply: flagBoolean(line, 'apply'),
    summary: output.summary,
    verifySnapshot: async () => {
      if (JSON.stringify(await readProjectDoc(project.id)) !== snapshot) {
        throw new CliError('The project changed while planning. Run the instruction again on the latest timeline.');
      }
      writeStderr('Executing the plan in a native edit draft');
    },
  });
  if (json) {
    printJson({ plan: output, outcome });
    return;
  }
  writeStdout(output.summary);
  if (outcome) writeStdout(outcome.applied ? 'Applied one timeline revision.' : 'The edit draft was discarded.');
}
