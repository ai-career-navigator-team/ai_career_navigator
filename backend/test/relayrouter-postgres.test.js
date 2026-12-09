import assert from 'node:assert/strict';
import test from 'node:test';
import { generateAiJson, resetGeminiStateForTests } from '../src/services/ai-service.js';
import { isolateAiQuotaTables } from './fixtures/ai-quota-tables.js';

const request = {
  contents: 'Suggest one career project.', systemInstruction: 'Reply as a coach.', maxOutputTokens: 100,
  schema: { type: 'object', properties: { reply: { type: 'string' } }, required: ['reply'], additionalProperties: false },
  validate: (value) => value, maxAttempts: 2, cache: false,
};

const completion = (reply, usage) => Response.json({
  choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ reply }) } }], usage,
});

test('production RelayRouter reserves spend before dispatch and fails over to Groq within the task budget', {
  skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1',
}, async (t) => {
  const config = {
    NODE_ENV: 'production', AI_PRIMARY_PROVIDER: 'openai-compatible', AI_SECONDARY_PROVIDER: 'groq',
    AI_OPENAI_COMPATIBLE_BASE_URL: 'https://relay.example.test/v1', AI_OPENAI_COMPATIBLE_MODEL: 'deepseek-v4.1-flash',
    AI_OPENAI_COMPATIBLE_API_KEY: 'synthetic-relay', GROQ_API_KEY: 'synthetic-groq',
    AI_OPENAI_COMPATIBLE_MAX_INPUT_COST_MICROS_PER_MILLION: '1000000',
    AI_OPENAI_COMPATIBLE_MAX_OUTPUT_COST_MICROS_PER_MILLION: '1000000',
    AI_OPENAI_COMPATIBLE_DAILY_SPEND_LIMIT_MICROS: '1000', AI_MIN_REQUEST_INTERVAL_MS: '0',
  };
  const previous = Object.fromEntries(Object.keys(config).map((name) => [name, process.env[name]]));
  Object.assign(process.env, config);
  t.after(() => {
    for (const [name, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    resetGeminiStateForTests();
  });

  const database = await isolateAiQuotaTables(t, { includeAccountBudget: true });
  await database.query('CREATE TEMP TABLE relayrouter_ai_daily_usage (LIKE public.relayrouter_ai_daily_usage INCLUDING ALL)');
  await database.query('CREATE TEMP TABLE relayrouter_ai_attempts (LIKE public.relayrouter_ai_attempts INCLUDING ALL)');

  const calls = [];
  let relayResponse;
  const readBudget = async () => (await database.query(`
    SELECT reserved_cost_micros::int AS reserved, actual_cost_micros::int AS actual,
      accounted_cost_micros::int AS accounted
    FROM relayrouter_ai_attempts JOIN relayrouter_ai_daily_usage USING (usage_date)`)).rows;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(url.hostname);
    if (url.hostname === 'relay.example.test') {
      assert.deepEqual((await readBudget()).map(({ actual }) => actual), [null]);
      assert.equal(url.href, 'https://relay.example.test/v1/chat/completions');
      assert.equal(options.headers.authorization, 'Bearer synthetic-relay');
      assert.equal(options.redirect, 'error');
      const { model, messages, max_tokens, response_format } = JSON.parse(options.body);
      assert.equal(model, 'deepseek-v4.1-flash');
      assert.equal(max_tokens, request.maxOutputTokens);
      assert.deepEqual(response_format, { type: 'json_object' });
      assert.match(messages[0].content, /Return one JSON object matching this schema/);
      return relayResponse(options.signal);
    }
    assert.equal(url.href, 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(options.headers.authorization, 'Bearer synthetic-groq');
    return completion('From Groq');
  });

  async function reset() {
    resetGeminiStateForTests();
    await database.query('TRUNCATE relayrouter_ai_attempts, relayrouter_ai_daily_usage');
    calls.length = 0;
  }

  relayResponse = () => completion('先做一个数据分析项目。', { prompt_tokens: 20, completion_tokens: 10, cost: 0.00003 });
  const primary = await generateAiJson(request);
  assert.equal(primary.provider, 'openai-compatible');
  assert.equal(primary.reply, '先做一个数据分析项目。');
  const [charge] = await readBudget();
  assert.equal(charge.actual, 30);
  assert.equal(charge.accounted, charge.reserved);
  assert.ok(charge.reserved > charge.actual);

  for (const name of [
    'AI_OPENAI_COMPATIBLE_MAX_INPUT_COST_MICROS_PER_MILLION',
    'AI_OPENAI_COMPATIBLE_MAX_OUTPUT_COST_MICROS_PER_MILLION',
    'AI_OPENAI_COMPATIBLE_DAILY_SPEND_LIMIT_MICROS',
  ]) delete process.env[name];
  await reset();
  const unlimited = await generateAiJson(request);
  assert.equal(unlimited.provider, 'openai-compatible');
  assert.equal(unlimited.reply, '先做一个数据分析项目。');
  const [unlimitedCharge] = await readBudget();
  assert.equal(unlimitedCharge.reserved, 0);
  assert.equal(unlimitedCharge.actual, 30);
  assert.equal(unlimitedCharge.accounted, 30);

  process.env.AI_OPENAI_COMPATIBLE_MAX_INPUT_COST_MICROS_PER_MILLION = config.AI_OPENAI_COMPATIBLE_MAX_INPUT_COST_MICROS_PER_MILLION;
  process.env.AI_OPENAI_COMPATIBLE_MAX_OUTPUT_COST_MICROS_PER_MILLION = config.AI_OPENAI_COMPATIBLE_MAX_OUTPUT_COST_MICROS_PER_MILLION;
  process.env.AI_OPENAI_COMPATIBLE_DAILY_SPEND_LIMIT_MICROS = String(unlimitedCharge.accounted);
  assert.equal((await generateAiJson(request)).provider, 'groq');
  assert.deepEqual(calls, ['relay.example.test', 'api.groq.com']);
  assert.deepEqual(await readBudget(), [unlimitedCharge]);
  process.env.AI_OPENAI_COMPATIBLE_DAILY_SPEND_LIMIT_MICROS = config.AI_OPENAI_COMPATIBLE_DAILY_SPEND_LIMIT_MICROS;

  for (const [status, code] of [[401, 'unauthorized'], [402, 'insufficient_balance'],
    [403, 'model_permission_blocked'], [429, 'rate_limit'], [503, 'unavailable']]) {
    await reset();
    relayResponse = () => Response.json({ error: { code } }, { status });
    assert.equal((await generateAiJson(request)).provider, 'groq', `RelayRouter HTTP ${status}`);
    assert.deepEqual(calls, ['relay.example.test', 'api.groq.com']);
    const [attempt] = await readBudget();
    assert.equal(attempt.actual, null);
    assert.equal(attempt.accounted, attempt.reserved);
  }

  await reset();
  relayResponse = () => completion(42);
  assert.equal((await generateAiJson(request)).provider, 'groq');
  assert.deepEqual(calls, ['relay.example.test', 'api.groq.com']);

  await reset();
  relayResponse = () => completion('Unexpected charge', { cost: 0.002 });
  assert.equal((await generateAiJson(request)).provider, 'groq');
  assert.deepEqual(calls, ['relay.example.test', 'api.groq.com']);
  assert.equal((await readBudget())[0].accounted, 2000);

  await reset();
  relayResponse = (signal) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
  });
  assert.equal((await generateAiJson({ ...request, defaultAttemptTimeoutMs: 150 })).provider, 'groq');
  assert.equal((await generateAiJson(request)).provider, 'groq');
  assert.deepEqual(calls, ['relay.example.test', 'api.groq.com', 'api.groq.com']);

  await reset();
  relayResponse = () => Response.json({ error: { code: 'content_policy_violation' } }, { status: 400 });
  assert.deepEqual(await generateAiJson(request), { status: 'fallback', reason: 'unavailable' });
  assert.deepEqual(calls, ['relay.example.test']);
});
