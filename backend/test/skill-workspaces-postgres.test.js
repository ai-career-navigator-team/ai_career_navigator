import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import pool from '../src/db/pool.js';
import { createAccessToken } from '../src/services/auth.js';
import { resetGeminiStateForTests, setAiProvidersForTests } from '../src/services/ai-service.js';
import { skillAiFixture } from './fixtures/skill-ai.js';

test('skill workspaces persist drafts, evidence and progress with account isolation', {
  skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1',
}, async (t) => {
  const originalLimit = process.env.AI_ACCOUNT_DAILY_LIMIT;
  process.env.AI_ACCOUNT_DAILY_LIMIT = '20';
  t.after(() => {
    if (originalLimit === undefined) delete process.env.AI_ACCOUNT_DAILY_LIMIT;
    else process.env.AI_ACCOUNT_DAILY_LIMIT = originalLimit;
  });
  const { rows: [owner, other] } = await pool.query(`
    INSERT INTO users (is_guest, preferred_language) VALUES (false, 'zh-CN'), (false, 'en') RETURNING id, is_guest
  `);
  const server = createApp(pool).listen(0, '127.0.0.1');
  t.after(async () => {
    server.close();
    resetGeminiStateForTests();
    await pool.query('DELETE FROM users WHERE id = ANY($1::int[])', [[owner.id, other.id]]);
    await pool.end();
  });
  await once(server, 'listening');
  const fixture = skillAiFixture();
  setAiProvidersForTests([fixture]);
  async function call(path, method = 'GET', body, account = owner) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/skills${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${createAccessToken(account)}` },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, data: response.status === 204 ? null : await response.json() };
  }

  const added = await call('', 'POST', { name: 'SQL', category: 'technical', self_assessed_level: 5 });
  assert.equal(added.status, 201);
  assert.equal(added.data.skill.category, 'technical');
  const path = '/' + added.data.skill.id;
  const config = { count: 3, type: 'mixed', difficulty: 'Intermediate', language: 'zh-CN' };
  assert.equal((await call(path + '/assessments', 'POST', config, other)).status, 404);
  const started = await call(path + '/assessments', 'POST', config);
  assert.equal(started.status, 201, JSON.stringify(started.data));
  assert.match(started.data.attempt.questions[0].prompt, /步骤/u);
  const attemptPath = '/assessments/' + started.data.attempt.id;
  assert.equal((await call(attemptPath, 'GET', undefined, other)).status, 404);
  assert.equal((await call(attemptPath, 'PATCH', { answers: ['', '', ''] }, other)).status, 404);
  assert.equal((await call(attemptPath + '/submit', 'POST', { answers: [''] })).status, 400);
  assert.equal((await call(attemptPath, 'PATCH', { answers: ['先验证结果', '', ''] })).status, 200);
  assert.equal((await call(attemptPath)).data.attempt.answers[0], '先验证结果');

  const answers = ['按部门查询与汇总', '检查分组结果', '核对空值与重复值'];
  const invalidEvaluator = { ...fixture, generate: async () => JSON.stringify({ ratings: answers.map(() => ({
    score: 4, feedback: '证据不足。', evidence: '这段文字不在答案内',
  })) }) };
  setAiProvidersForTests([invalidEvaluator]);
  assert.equal((await call(attemptPath + '/submit', 'POST', { answers })).status, 503);
  assert.equal((await call('')).data.skills[0].practical_assessment, null);

  setAiProvidersForTests([fixture]);
  const evaluated = await call(attemptPath + '/submit', 'POST', { answers });
  assert.equal(evaluated.status, 200, JSON.stringify(evaluated.data));
  assert.equal(evaluated.data.attempt.evaluation.percent, 75);
  const list = (await call('')).data.skills;
  assert.equal(list[0].self_assessment.level, 5);
  assert.equal(list[0].practical_assessment.level, 3);
  assert.equal((await call('/assessments')).data.attempts[0].percent, 75);
  assert.equal((await call(attemptPath + '/submit', 'POST', { answers })).status, 200);

  assert.equal((await call(path + '/development', 'POST', { language: 'zh-CN' })).status, 200);
  assert.equal((await call(path + '/development', 'PATCH', { language: 'zh-CN', step: 0, done: true }, other)).status, 404);
  assert.deepEqual((await call(path + '/development', 'PATCH', { language: 'zh-CN', step: 0, done: true })).data.plan.completed, [0]);
  assert.deepEqual((await call(path + '/development?language=zh-CN')).data.plan.completed, [0]);
  await pool.query(`UPDATE ai_usage_daily SET request_count = 19, request_limit = 50
    WHERE user_id = $1 AND usage_date = CURRENT_DATE`, [owner.id]);
  assert.deepEqual(await call(path + '/assessments', 'POST', config), {
    status: 429,
    data: { error: 'Skill AI quota exhausted', account_ai_quota: { daily_limit: 20, reserved_actions: 1 } },
  });
  assert.equal((await call(path + '/development', 'POST', { language: 'en' })).status, 200);
  const second = await call('', 'POST', { name: 'Python', category: 'technical', self_assessed_level: 3 });
  assert.equal(second.status, 201);
  assert.deepEqual(await call('/' + second.data.skill.id + '/development', 'POST', { language: 'en' }), {
    status: 429,
    data: { error: 'Skill AI quota exhausted', account_ai_quota: { daily_limit: 20, reserved_actions: 0 } },
  });
  const { rows: [usage] } = await pool.query(`SELECT request_count, request_limit FROM ai_usage_daily
    WHERE user_id = $1 AND usage_date = CURRENT_DATE`, [owner.id]);
  assert.deepEqual(usage, { request_count: 20, request_limit: 20 });
  assert.equal((await call(path, 'DELETE')).status, 204);
  assert.equal((await call(attemptPath)).status, 404);
});
