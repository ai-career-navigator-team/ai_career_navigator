import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resetGeminiStateForTests, setAiProvidersForTests } from '../src/services/ai-service.js';
import { translateResumeExcerpt } from '../src/services/resume-translation.js';

test('résumé translation requires consent, validates numbers, and respects reserved quota', async () => {
  let calls = 0;
  let query = 0;
  let allowed = true;
  let translation = '为 2 家门店审核库存报告。';
  const database = { query: async (_, params) => {
    query += 1;
    assert.equal(params[2], 1);
    return { rows: allowed ? [{}] : [] };
  } };
  const input = { text: 'Reviewed inventory reports for 2 stores.', target_language: 'zh-CN', consent: true };
  const installProvider = () => {
    resetGeminiStateForTests();
    setAiProvidersForTests([{ id: 'translation-test', generate: async ({ contents }) => {
      calls += 1;
      assert.equal(JSON.parse(contents).source, input.text);
      return JSON.stringify({ translation });
    } }]);
  };
  try {
    installProvider();
    await assert.rejects(translateResumeExcerpt(database, 1, { ...input, consent: false }), { status: 400 });
    await assert.rejects(translateResumeExcerpt(database, 1, { ...input, target_language: 'xx' }), { status: 400 });
    await assert.rejects(translateResumeExcerpt(database, 1, { ...input, text: 'x'.repeat(2401) }), { status: 400 });
    assert.equal(query, 0);
    assert.deepEqual(await translateResumeExcerpt(database, 1, input), {
      status: 'ai', target_language: 'zh-CN', translation, provider: 'translation-test',
    });
    translation = '为 20 家门店审核库存报告。';
    installProvider();
    assert.deepEqual(await translateResumeExcerpt(database, 1, input), {
      status: 'unavailable', target_language: 'zh-CN', translation: null, reason: 'invalid_response',
    });
    allowed = false;
    installProvider();
    assert.equal((await translateResumeExcerpt(database, 1, input)).reason, 'daily_limit');
    assert.equal(calls, 2);
  } finally {
    resetGeminiStateForTests();
  }
});
