import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pool from '../src/db/pool.js';
import { generateAiJson, setAiProvidersForTests } from '../src/services/ai-service.js';
import { OPENROUTER_DEFAULT_MODEL, OPENROUTER_FALLBACK_MODEL, openRouterPricing } from '../src/services/ai-config.js';
import { openRouterProvider } from '../src/services/openai-compatible.js';

async function main() {
  if (process.env.RUN_OPENROUTER_LIVE_TEST !== '1') {
    console.log('Set RUN_OPENROUTER_LIVE_TEST=1 to run the live OpenRouter smoke test.');
    return;
  }
  assert.ok(process.env.OPENROUTER_API_KEY?.trim(), 'OPENROUTER_API_KEY is absent from backend/.env and the process environment.');
  const mode = process.env.OPENROUTER_SMOKE_MODE || 'primary';
  assert.ok(['primary', 'backup', 'fallback'].includes(mode), 'Select primary, backup or fallback for OPENROUTER_SMOKE_MODE.');
  const model = mode === 'primary' ? process.env.OPENROUTER_MODEL?.trim() || OPENROUTER_DEFAULT_MODEL
    : process.env.OPENROUTER_FALLBACK_MODEL?.trim() || OPENROUTER_FALLBACK_MODEL;
  const pricing = openRouterPricing(model);
  assert.ok(pricing, 'The selected model is disabled, invalid or missing paid-model opt-in and spending limits.');
  const paid = !model.endsWith(':free');
  assert.ok(!paid || process.env.RUN_OPENROUTER_PAID_LIVE_TEST === '1',
    'Set RUN_OPENROUTER_PAID_LIVE_TEST=1 explicitly to allow a paid smoke request.');
  const provider = openRouterProvider(model);
  const providers = mode === 'fallback' ? [{
    id: 'simulated-primary',
    attemptLimit: 1,
    async generate() { throw Object.assign(new Error('Simulated primary HTTP 503'), { status: 503 }); },
  }, provider] : [provider];
  setAiProvidersForTests(providers);
  const originalFetch = globalThis.fetch;
  const httpStatuses = [];
  globalThis.fetch = async (...args) => {
    const response = await originalFetch(...args);
    httpStatuses.push(response.status);
    return response;
  };
  try {
    const { rows: [{ started_at: startedAt }] } = await pool.query('SELECT clock_timestamp() AS started_at');
    const result = await generateAiJson({
      contents: 'Return exactly {"en":"Hello","zh":"你好"}.',
      systemInstruction: 'Return the requested JSON object.',
      schema: {
        type: 'object', additionalProperties: false, required: ['en', 'zh'],
        properties: { en: { type: 'string' }, zh: { type: 'string' } },
      },
      userId: randomUUID(), maxOutputTokens: 64, maxAttempts: providers.length, cache: false,
      includeModel: true,
      validate: (value) => value.en === 'Hello' && value.zh === '你好' ? value : undefined,
    });
    console.log(JSON.stringify({ mode, model, httpStatuses, status: result.status,
      ...(result.reason && { reason: result.reason }) }));
    assert.equal(result.model, model, 'OpenRouter did not return valid bilingual JSON through the selected model.');
    const { rows: [usage] } = await pool.query(
      `SELECT prompt_tokens, completion_tokens, actual_cost_micros FROM openrouter_ai_attempts
       WHERE model = $1 AND created_at >= $2 AND prompt_tokens > 0 AND completion_tokens > 0
       ORDER BY created_at DESC LIMIT 1`,
      [model, startedAt],
    );
    assert.ok(usage, 'Expected persisted OpenRouter token usage.');
    if (paid) assert.ok(usage.actual_cost_micros !== null, 'Expected reported OpenRouter cost.');
    else assert.equal(usage.actual_cost_micros, '0', 'Expected a zero-cost OpenRouter response.');
    console.log(JSON.stringify({ bilingualJson: true, ...usage }));
  } finally {
    globalThis.fetch = originalFetch;
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof assert.AssertionError ? error.message : 'Check database connectivity and migrations.');
  process.exitCode = 1;
} finally {
  await pool.end();
}
