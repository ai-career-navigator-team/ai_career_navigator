import assert from 'node:assert/strict';
import test from 'node:test';
import { relayRouterSettings } from '../src/services/ai-config.js';
import { reserveRelayRouterSpend } from '../src/services/ai-usage.js';

test('RelayRouter accepts an omitted spend budget and records usage without enforcing a cap', async () => {
  const env = {
    AI_OPENAI_COMPATIBLE_BASE_URL: 'https://relay.example.test/v1',
    AI_OPENAI_COMPATIBLE_MODEL: 'deepseek-v4.1-flash',
    AI_OPENAI_COMPATIBLE_API_KEY: 'synthetic-relay',
  };
  const settings = relayRouterSettings(env);
  assert.deepEqual(settings.pricing, {
    inputRate: null, outputRate: null, limit: null, unlimited: true,
  });

  const queries = [];
  const database = {
    async query(sql, values) {
      queries.push({ sql, values });
      return { rowCount: 1 };
    },
  };
  const reservation = await reserveRelayRouterSpend(settings.model, {
    messages: [{ role: 'user', content: 'Suggest one career project.' }], maxOutputTokens: 100,
  }, settings.pricing, database);

  assert.equal(queries[0].values[1], 0n);
  assert.equal(queries[0].values[2], null);
  assert.equal(await reservation.settle({ prompt_tokens: 20, completion_tokens: 10, cost: 0.00003 }), true);
  assert.equal(queries[1].values[3], 30);
  assert.match(queries[0].sql, /WHERE \$3::bigint IS NULL/);
});

test('RelayRouter rejects partially configured spend budgets', () => {
  assert.throws(() => relayRouterSettings({
    AI_OPENAI_COMPATIBLE_BASE_URL: 'https://relay.example.test/v1',
    AI_OPENAI_COMPATIBLE_MODEL: 'deepseek-v4.1-flash',
    AI_OPENAI_COMPATIBLE_API_KEY: 'synthetic-relay',
    AI_OPENAI_COMPATIBLE_MAX_INPUT_COST_MICROS_PER_MILLION: '100000',
  }), /budget settings must either all be omitted/);
});
