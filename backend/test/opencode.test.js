import assert from 'node:assert/strict';
import { test } from 'node:test';
import { configuredAiProviders } from '../src/services/ai-providers.js';
import { generateAiJson, resetGeminiStateForTests, setAiProvidersForTests } from '../src/services/ai-service.js';
import { opencodeProvider } from '../src/services/openai-compatible.js';
import { reserveOpenCodeSpend } from '../src/services/ai-usage.js';

const responseSchema = {
  type: 'object',
  properties: { language: { type: 'string' }, summary: { type: 'string' } },
  required: ['language', 'summary'],
};

function withEnv(t, values) {
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  Object.assign(process.env, values);
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}

function request(overrides = {}) {
  return {
    contents: 'Synthetic profile only.',
    systemInstruction: 'Return JSON.',
    schema: responseSchema,
    maxOutputTokens: 128,
    maxAttempts: 2,
    cache: false,
    validate: (value) => value,
    ...overrides,
  };
}

test('OpenCode configuration creates DeepSeek primary with Groq-only fallback', (t) => {
  withEnv(t, {
    NODE_ENV: 'development',
    AI_PRIMARY_PROVIDER: 'opencode',
    AI_SECONDARY_PROVIDER: 'gemini',
    OPENCODE_API_KEY: 'synthetic-opencode-key',
    OPENCODE_MODEL: 'deepseek-v4.1-flash',
    OPENCODE_ALLOW_PAID_MODELS: 'true',
    OPENCODE_MAX_INPUT_COST_MICROS_PER_MILLION: '150000',
    OPENCODE_MAX_OUTPUT_COST_MICROS_PER_MILLION: '600000',
    OPENCODE_DAILY_SPEND_LIMIT_MICROS: '100000',
    GROQ_API_KEY: 'synthetic-groq-key',
  });
  assert.deepEqual(configuredAiProviders().map(({ id }) => id), ['opencode', 'groq']);
  assert.equal(configuredAiProviders()[0].model, 'deepseek-v4.1-flash');
});

test('free OpenCode configuration uses the standard endpoint without paid caps', async (t) => {
  withEnv(t, {
    NODE_ENV: 'development',
    AI_PRIMARY_PROVIDER: 'opencode',
    AI_SECONDARY_PROVIDER: 'gemini',
    OPENCODE_API_KEY: 'synthetic-opencode-key',
    OPENCODE_BASE_URL: 'https://opencode.ai/inference/openai/v1',
    OPENCODE_MODEL: 'deepseek-v4.1-flash-free',
    OPENCODE_ALLOW_FREE_MODELS: 'true',
    OPENCODE_ALLOW_PAID_MODELS: 'false',
    OPENCODE_DAILY_REQUEST_LIMIT: '2',
    OPENCODE_DAILY_SPEND_LIMIT_MICROS: '',
    GROQ_API_KEY: 'synthetic-groq-key',
  });
  const [provider, fallback] = configuredAiProviders();
  assert.equal(provider.id, 'opencode');
  assert.equal(provider.model, 'deepseek-v4.1-flash-free');
  assert.equal(provider.paid, false);
  assert.equal(fallback.id, 'groq');
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.href, 'https://opencode.ai/inference/openai/v1/chat/completions');
    const body = JSON.parse(options.body);
    assert.equal(body.model, 'deepseek-v4.1-flash-free');
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content: '{"language":"zh-CN","summary":"合成结果"}' } }],
      usage: { prompt_tokens: 12, completion_tokens: 6, total_tokens: 18, cost: 0 } });
  });
  assert.deepEqual(await provider.generate(request()), {
    text: '{"language":"zh-CN","summary":"合成结果"}',
    usage: { prompt_tokens: 12, completion_tokens: 6, total_tokens: 18, cost: 0 },
  });
  assert.equal(fetchMock.mock.callCount(), 1);
  const queries = [];
  const database = { async query(sql, values) { queries.push({ sql, values }); return { rowCount: 1 }; } };
  const reservation = await reserveOpenCodeSpend('deepseek-v4.1-flash-free', request(), database);
  assert.equal(typeof reservation.cancel, 'function');
  assert.match(queries[0].sql, /INSERT INTO opencode_ai_daily_usage/);
});

test('free OpenCode output carrying a charge is rejected', async (t) => {
  withEnv(t, {
    NODE_ENV: 'development', OPENCODE_API_KEY: 'synthetic-opencode-key',
    OPENCODE_BASE_URL: 'https://opencode.ai/inference/openai/v1',
    OPENCODE_MODEL: 'deepseek-v4.1-flash-free', OPENCODE_ALLOW_FREE_MODELS: 'true',
  });
  const provider = opencodeProvider();
  t.mock.method(globalThis, 'fetch', async () => Response.json({
    choices: [{ finish_reason: 'stop', message: { content: '{"language":"en","summary":"charged"}' } }],
    usage: { prompt_tokens: 10, completion_tokens: 4, cost: 0.000001 },
  }));
  await assert.rejects(provider.generate(request()), /free request reported a charge/);
});

test('OpenCode sends strict JSON over the paid OpenCode Go endpoint', async (t) => {
  withEnv(t, {
    NODE_ENV: 'development',
    OPENCODE_API_KEY: 'synthetic-opencode-key',
    OPENCODE_BASE_URL: 'https://opencode.ai/inference/go/openai/v1',
    OPENCODE_MODEL: 'deepseek-v4.1-flash',
    OPENCODE_ALLOW_PAID_MODELS: 'true',
    OPENCODE_MAX_INPUT_COST_MICROS_PER_MILLION: '150000',
    OPENCODE_MAX_OUTPUT_COST_MICROS_PER_MILLION: '600000',
    OPENCODE_DAILY_SPEND_LIMIT_MICROS: '100000',
  });
  const provider = opencodeProvider();
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.href, 'https://opencode.ai/inference/go/openai/v1/chat/completions');
    assert.equal(options.headers.authorization, 'Bearer synthetic-opencode-key');
    assert.equal(options.headers['user-agent'], 'ai-career-navigator-backend/1');
    assert.equal(options.headers['x-opencode-session'], 'synthetic-session');
    assert.equal(options.redirect, 'error');
    const body = JSON.parse(options.body);
    assert.equal(body.model, 'deepseek-v4.1-flash');
    assert.equal(body.max_tokens, 128);
    assert.deepEqual(body.reasoning, { enabled: false });
    assert.deepEqual(body.thinking, { type: 'disabled' });
    assert.equal(body.response_format.type, 'json_schema');
    assert.equal(body.response_format.json_schema.strict, true);
    return Response.json({
      choices: [{ finish_reason: 'stop', message: { content: '{"language":"en","summary":"Synthetic result"}' } }],
      usage: { prompt_tokens: 21, completion_tokens: 9, total_tokens: 30, cost: 0.000008 },
    });
  });
  assert.deepEqual(await provider.generate(request({ opencodeSession: 'synthetic-session' })), {
    text: '{"language":"en","summary":"Synthetic result"}',
    usage: { prompt_tokens: 21, completion_tokens: 9, total_tokens: 30, cost: 0.000008 },
  });
  assert.equal(fetchMock.mock.callCount(), 1);
  process.env.OPENCODE_BASE_URL = 'https://example.invalid/inference/v1';
  assert.equal(opencodeProvider(), undefined);
});

test('OpenCode career ranking requests allow 8192 output tokens', async (t) => {
  t.after(resetGeminiStateForTests);
  withEnv(t, { AI_MIN_REQUEST_INTERVAL_MS: '0' });
  let outputTokens;
  setAiProvidersForTests([{
    id: 'opencode', model: 'deepseek-v4.1-flash', paid: true,
    async reserveSpend(request) { outputTokens = request.maxOutputTokens; return {}; },
    async generate(request) { outputTokens = request.maxOutputTokens; return { text: '{"language":"en","summary":"Ranking"}' }; },
  }]);
  const result = await generateAiJson(request({ careerRanking: true, maxOutputTokens: 3800 }));
  assert.equal(result.status, 'ai');
  assert.equal(outputTokens, 8192);
});

test('OpenCode 503 fails over sequentially to Groq', async (t) => {
  t.after(resetGeminiStateForTests);
  withEnv(t, { AI_MIN_REQUEST_INTERVAL_MS: '0' });
  const order = [];
  const primary = {
    id: 'opencode', model: 'deepseek-v4.1-flash', paid: true,
    async reserveSpend() { return {}; },
    async generate() { order.push('opencode-start'); await new Promise(resolve => setTimeout(resolve, 5));
      order.push('opencode-end'); throw Object.assign(new Error('capacity'), { status: 503 }); },
  };
  const backup = {
    id: 'groq', model: 'openai/gpt-oss-20b',
    async reserveSpend() { return {}; },
    async generate() { order.push('groq'); return { text: '{"language":"en","summary":"Fallback"}' }; },
  };
  setAiProvidersForTests([primary, backup]);
  const result = await generateAiJson(request());
  assert.equal(result.provider, 'groq');
  assert.deepEqual(order, ['opencode-start', 'opencode-end', 'groq']);
});

test('OpenCode access, quota, and malformed-output failures use Groq sequentially', async (t) => {
  t.after(resetGeminiStateForTests);
  withEnv(t, { AI_MIN_REQUEST_INTERVAL_MS: '0' });
  const cases = [
    { name: 'authentication', error: { status: 401 } },
    { name: 'billing', error: { status: 402 } },
    { name: 'permission', error: { status: 403, providerAccessDenied: true } },
    { name: 'quota', error: { status: 429, retryAfter: '1' } },
    { name: 'service', error: { status: 503 } },
    { name: 'invalid json', response: { text: 'not-json' } },
    { name: 'truncated', response: { text: undefined, completionIssue: 'length' } },
  ];
  for (const item of cases) {
    await t.test(item.name, async (caseTest) => {
      resetGeminiStateForTests();
      let primaryCalls = 0;
      let backupCalls = 0;
      const primary = {
        id: 'opencode', model: 'deepseek-v4.1-flash', paid: true,
        async reserveSpend() { return {}; },
        async generate() {
          primaryCalls += 1;
          if (item.error) throw Object.assign(new Error(item.name), item.error);
          return item.response;
        },
      };
      const backup = {
        id: 'groq', model: 'openai/gpt-oss-20b',
        async reserveSpend() { return {}; },
        async generate() { backupCalls += 1; return { text: '{"language":"en","summary":"Fallback"}' }; },
      };
      setAiProvidersForTests([primary, backup]);
      const result = await generateAiJson(request({ contents: item.name }));
      assert.equal(result.provider, 'groq');
      assert.equal(primaryCalls, 1);
      assert.equal(backupCalls, 1);
      caseTest.after(resetGeminiStateForTests);
    });
  }
});

test('OpenCode circuit cooldown skips a failing primary on the next task', async (t) => {
  t.after(resetGeminiStateForTests);
  withEnv(t, { AI_MIN_REQUEST_INTERVAL_MS: '0' });
  let primaryCalls = 0;
  let backupCalls = 0;
  const primary = {
    id: 'opencode', model: 'deepseek-v4.1-flash', paid: true,
    async reserveSpend() { return {}; },
    async generate() { primaryCalls += 1; throw Object.assign(new Error('capacity'), { status: 503 }); },
  };
  const backup = {
    id: 'groq', model: 'openai/gpt-oss-20b',
    async reserveSpend() { return {}; },
    async generate() { backupCalls += 1; return { text: '{"language":"en","summary":"Fallback"}' }; },
  };
  setAiProvidersForTests([primary, backup]);
  assert.equal((await generateAiJson(request({ contents: 'first' }))).provider, 'groq');
  assert.equal((await generateAiJson(request({ contents: 'second' }))).provider, 'groq');
  assert.equal(primaryCalls, 1);
  assert.equal(backupCalls, 2);
});

test('OpenCode paid timeout does not launch a second billable request', async (t) => {
  t.after(resetGeminiStateForTests);
  withEnv(t, { AI_MIN_REQUEST_INTERVAL_MS: '0', AI_ATTEMPT_TIMEOUT_MS: '5', AI_TASK_TIMEOUT_MS: '50' });
  let backupCalls = 0;
  setAiProvidersForTests([
    { id: 'opencode', model: 'deepseek-v4.1-flash', paid: true, async reserveSpend() { return {}; },
      async generate() { return new Promise(() => {}); } },
    { id: 'groq', model: 'openai/gpt-oss-20b', async generate() { backupCalls += 1; return { text: '{}' }; } },
  ]);
  assert.deepEqual(await generateAiJson(request()), { status: 'fallback', reason: 'timeout' });
  assert.equal(backupCalls, 0);
});

test('OpenCode spending reservations require explicit caps and settle reported usage', async (t) => {
  withEnv(t, {
    NODE_ENV: 'production',
    OPENCODE_ALLOW_PAID_MODELS: 'true',
    OPENCODE_MAX_INPUT_COST_MICROS_PER_MILLION: '150000',
    OPENCODE_MAX_OUTPUT_COST_MICROS_PER_MILLION: '600000',
    OPENCODE_DAILY_SPEND_LIMIT_MICROS: '100000',
    OPENCODE_DAILY_REQUEST_LIMIT: '4',
  });
  const queries = [];
  const database = { async query(sql, values) { queries.push({ sql, values }); return { rowCount: 1 }; } };
  const reservation = await reserveOpenCodeSpend('deepseek-v4.1-flash', request(), database);
  assert.equal(typeof reservation.settle, 'function');
  assert.match(queries[0].sql, /INSERT INTO opencode_ai_daily_usage/);
  await reservation.settle({ prompt_tokens: 20, completion_tokens: 8, cost: 0.00001 });
  assert.match(queries[1].sql, /UPDATE opencode_ai_attempts/);
  withEnv(t, { OPENCODE_DAILY_SPEND_LIMIT_MICROS: '' });
  assert.deepEqual(await reserveOpenCodeSpend('deepseek-v4.1-flash', request(), database), { reason: 'spending_limit' });
});

test('OpenCode PostgreSQL ledger enforces request caps and releases canceled reservations', {
  skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1',
}, async (t) => {
  withEnv(t, {
    NODE_ENV: 'production',
    OPENCODE_ALLOW_PAID_MODELS: 'true',
    OPENCODE_MAX_INPUT_COST_MICROS_PER_MILLION: '150000',
    OPENCODE_MAX_OUTPUT_COST_MICROS_PER_MILLION: '600000',
    OPENCODE_DAILY_SPEND_LIMIT_MICROS: '100000',
    OPENCODE_DAILY_REQUEST_LIMIT: '1',
  });
  const { default: pool } = await import('../src/db/pool.js');
  const database = await pool.connect();
  t.after(async () => {
    database.release(true);
    await pool.end();
  });
  await database.query('BEGIN');
  await database.query('CREATE TEMP TABLE opencode_ai_daily_usage (LIKE public.opencode_ai_daily_usage INCLUDING ALL)');
  await database.query('CREATE TEMP TABLE opencode_ai_attempts (LIKE public.opencode_ai_attempts INCLUDING ALL)');
  const reservation = await reserveOpenCodeSpend('deepseek-v4.1-flash', request(), database);
  assert.equal(typeof reservation.cancel, 'function');
  assert.deepEqual(await reserveOpenCodeSpend('deepseek-v4.1-flash', request(), database), { reason: 'provider_daily_limit' });
  await reservation.cancel();
  const retry = await reserveOpenCodeSpend('deepseek-v4.1-flash', request(), database);
  assert.equal(typeof retry.settle, 'function');
  await retry.settle({ prompt_tokens: 20, completion_tokens: 8, cost: 0.00001 });
  const { rows: [usage] } = await database.query(
    'SELECT request_count, accounted_cost_micros FROM opencode_ai_daily_usage',
  );
  assert.deepEqual(usage, { request_count: 1, accounted_cost_micros: '10' });
  await database.query('ROLLBACK');
});
