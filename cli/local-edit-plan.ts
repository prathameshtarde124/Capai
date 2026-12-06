import Ajv from 'ajv';
import type { JSONSchema7 } from 'ai';
import { canonicalServerRunToolCatalog, assertCanonicalToolInvocation } from '../server/agent-runs/tool-policy.ts';
import type { ToolInvocation } from './session.ts';

const allowedToolNames = new Set(['move_item', 'remove_item', 'set_item_timing', 'split_item']);
const editingTools = canonicalServerRunToolCatalog(false).filter(({ name }) => allowedToolNames.has(name));

export interface LocalEditPlan {
  summary: string;
  operations: ToolInvocation[];
}

export const localEditPlanSchema: JSONSchema7 = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', 'operations'],
  properties: {
    summary: { type: 'string', minLength: 1, maxLength: 500 },
    operations: {
      type: 'array',
      maxItems: 12,
      items: {
        anyOf: editingTools.map((tool): JSONSchema7 => ({
          type: 'object',
          additionalProperties: false,
          required: ['tool', 'args'],
          properties: {
            tool: { type: 'string', enum: [tool.name] },
            args: { ...tool.input_schema as JSONSchema7, additionalProperties: false },
          },
        })),
      },
    },
  },
};

const validatePlan = new Ajv().compile<LocalEditPlan>(localEditPlanSchema);

export function checkLocalEditTargets(
  plan: unknown,
  itemIds: ReadonlySet<string>,
  trackIds: ReadonlySet<string>,
): asserts plan is LocalEditPlan {
  if (!validatePlan(plan)) throw new Error('The model returned an invalid local edit plan.');
  for (const { tool, args } of plan.operations) {
    const schema = editingTools.find(({ name }) => name === tool);
    if (!schema) throw new Error(`Tool is unavailable for local editing: ${tool}`);
    assertCanonicalToolInvocation(schema, args, editingTools);
    if (typeof args.itemId !== 'string' || !itemIds.has(args.itemId)) {
      throw new Error('The edit plan references a clip outside the inspected timeline.');
    }
    if (args.track !== undefined && (typeof args.track !== 'string' || !trackIds.has(args.track))) {
      throw new Error('The edit plan references a track outside the inspected timeline.');
    }
    for (const field of ['atFrame', 'startFrame', 'durationInFrames'] as const) {
      const value = args[field];
      if (value !== undefined && (!Number.isSafeInteger(value) || (value as number) < 0)) {
        throw new Error(`Invalid timeline frame count in ${field}.`);
      }
    }
  }
}
