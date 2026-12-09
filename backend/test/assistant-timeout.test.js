import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import test from 'node:test';
import { generateAiJson, resetGeminiStateForTests, setAiProvidersForTests } from '../src/services/ai-service.js';

const assistantRequest = {
  contents: 'Synthetic Assistant request',
  systemInstruction: 'Reply with JSON.',
  schema: { type: 'object', properties: { reply: { type: 'string' } }, required: ['reply'] },
  maxOutputTokens: 900,
  maxAttempts: 2,
  cache: false,
  validate: (result) => result,
};

test('a slow RelayRouter usage write leaves time to dispatch Groq after invalid output', async (t) => {
  t.after(resetGeminiStateForTests);
  const backup = t.mock.fn(async () => '{"reply":"Make a small portfolio project."}');
  setAiProvidersForTests([{
    id: 'openai-compatible', paid: true, attemptLimit: 1,
    reserveSpend: () => ({ settle: () => new Promise(() => {}) }),
    generate: async () => ({ text: 'invalid JSON', usage: { prompt_tokens: 1 } }),
  }, { id: 'groq', generate: backup }]);

  const result = await generateAiJson({ ...assistantRequest, taskTimeoutMs: 900 });
  assert.equal(result.provider, 'groq');
  assert.equal(backup.mock.callCount(), 1);
});

test('the Assistant RelayRouter deadline does not raise the existing Groq deadline', async (t) => {
  t.after(resetGeminiStateForTests);
  const backup = t.mock.fn(async () => '{"reply":"Use Groq."}');
  setAiProvidersForTests([{
    id: 'openai-compatible', paid: true, attemptLimit: 1,
    async generate({ signal }) {
      await wait(100, undefined, { signal });
      return '{"reply":"Use DeepSeek."}';
    },
  }, { id: 'groq', generate: backup }]);

  const result = await generateAiJson({ ...assistantRequest, taskTimeoutMs: 900,
    defaultAttemptTimeoutMs: 35, relayAttemptTimeoutMs: 500 });
  assert.equal(result.provider, 'openai-compatible');
  assert.equal(backup.mock.callCount(), 0);

  resetGeminiStateForTests();
  setAiProvidersForTests([{
    id: 'openai-compatible', paid: true, attemptLimit: 1,
    async generate() { throw Object.assign(new Error('Synthetic upstream failure'), { status: 503 }); },
  }, { id: 'groq', generate: backup }]);
  const reused = await generateAiJson({ ...assistantRequest, taskTimeoutMs: 900,
    defaultAttemptTimeoutMs: 35, relayAttemptTimeoutMs: 500 });
  assert.equal(reused.provider, 'groq');
  assert.equal(backup.mock.calls[0].arguments[0].timeoutMs, 35);
});
