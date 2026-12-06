import { readFile } from 'node:fs/promises';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { parseEnvText } from '../server/env-text.ts';
import { resolveLlmProviderConfig } from '../server/llm-config.ts';
import { runtimeProfile } from '../server/runtime-profile.ts';

export async function localInference(structuredOutput = false) {
  const settings = await readFile(runtimeProfile().keystorePath, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return '';
    throw error;
  });
  const saved = parseEnvText(settings);
  const config = resolveLlmProviderConfig('llama-cpp', (key) => process.env[key] ?? saved[key] ?? '');
  const provider = createOpenAICompatible({
    name: config.provider,
    baseURL: config.baseUrl,
    ...(config.apiKey ? { apiKey: config.apiKey } : {}),
    supportsStructuredOutputs: structuredOutput,
    fetch: (input, init) => fetch(input, { ...init, redirect: 'error' }),
  });
  return { id: config.model, model: provider(config.model) };
}
