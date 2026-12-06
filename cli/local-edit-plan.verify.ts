import assert from 'node:assert/strict';
import { resolveLlmBaseUrl } from '../server/llm-config.ts';
import { isLocalLlmProvider } from '../shared/llm-providers.ts';
import { checkLocalEditTargets } from './local-edit-plan.ts';

assert.equal(isLocalLlmProvider('llama-cpp'), true);
assert.equal(resolveLlmBaseUrl('llama-cpp', ''), 'http://127.0.0.1:8089/v1');
assert.equal(resolveLlmBaseUrl('llama-cpp', 'http://localhost:8090'), 'http://127.0.0.1:8090/v1');
for (const url of [
  'https://example.com/v1', 'http://user:password@localhost/v1',
  'http://localhost.example.com/v1', 'http://127.0.0.1/admin',
  'http://127.0.0.1/v1?redirect=1',
]) assert.throws(() => resolveLlmBaseUrl('llama-cpp', url), /loopback/);

const items = new Set(['clip-1']);
const tracks = new Set(['video-1']);
const split = { tool: 'split_item', args: { itemId: 'clip-1', atFrame: 15 } };
function check(operations: unknown[]) {
  checkLocalEditTargets({ summary: 'Split the clip.', operations }, items, tracks);
}
assert.doesNotThrow(() => check([split]));
assert.doesNotThrow(() => check([]));
assert.throws(() => check([{ ...split, tool: 'run_code' }]), /invalid local edit plan/);
assert.throws(() => check([{ ...split, args: { ...split.args, path: '/tmp/file' } }]), /invalid local edit plan/);
assert.throws(() => check([{ ...split, args: { ...split.args, itemId: 'unknown' } }]), /outside the inspected timeline/);
assert.throws(() => check([{ ...split, args: { ...split.args, atFrame: 1.5 } }]), /Invalid timeline frame/);
assert.throws(() => check(Array(13).fill(split)), /invalid local edit plan/);
assert.throws(() => check([{ tool: 'move_item', args: { itemId: 'clip-1', track: 'unknown' } }]), /outside the inspected timeline/);
console.log('Local edit plan and loopback provider verified.');
