import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../src/app.js';
import pool from '../src/db/pool.js';
import { resetGeminiStateForTests, setAiProvidersForTests } from '../src/services/assessment-ai.js';
import { createAccessToken } from '../src/services/auth.js';

test('My Roadmap saves bilingual plans and owner-only milestone progress in PostgreSQL',
  { skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1', timeout: 20_000 }, async () => {
    const database = await pool.connect();
    let server;
    try {
      await database.query('BEGIN');
      const { rows: [owner, other, guest] } = await database.query(`
        INSERT INTO users (is_guest) VALUES (false), (false), (true) RETURNING id, is_guest
      `);
      const tokens = new Map([owner, other, guest].map((user) => [user, createAccessToken(user)]));
      const { rows: [analyst] } = await database.query(`
        SELECT id, slug, title, market_pulse FROM career_roles WHERE slug = 'data-analyst' AND is_active
      `);
      const { rows: [assessment] } = await database.query(`
        INSERT INTO quiz_sessions (user_id, answers, trait_scores, recommended_roles)
        VALUES ($1, '[]', '{}', $2::jsonb) RETURNING id
      `, [owner.id, JSON.stringify([{ ...analyst, reason: 'You enjoy finding patterns in data.' }])]);
      await database.query(`
        INSERT INTO practical_challenge_submissions
          (id, user_id, challenge_id, language, artifact, skill_keys, rubric_snapshot, status, evaluation)
        VALUES (gen_random_uuid(), $1, 'sc-ta-query-library', 'en', 'private practice artifact',
          ARRAY['sql'], '{}', 'evaluated', '{"points":3}')
      `, [owner.id]);
      server = createApp(database).listen(0, '127.0.0.1');
      await once(server, 'listening');
      const origin = `http://127.0.0.1:${server.address().port}`;
      const path = '/api/roadmaps';
      async function request(url, method = 'GET', body, identity = owner) {
        const token = tokens.get(identity);
        const response = await fetch(origin + url, {
          method,
          headers: {
            ...(token && { authorization: `Bearer ${token}` }),
            ...(body !== undefined && { 'content-type': 'application/json' }),
          },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        return { status: response.status, data: await response.json() };
      }

      const spec = await request('/api-docs/openapi.json');
      assert.deepEqual(spec.data.paths[path].post.security, [{ bearerAuth: [] }]);
      assert.ok(spec.data.paths[`${path}/{id}/milestones/{milestoneId}`].patch);
      assert.equal((await request(path, 'POST', {}, null)).status, 401);
      assert.equal((await request(path, 'POST', {}, guest)).status, 401);
      assert.equal((await request(path, 'POST', {}, other)).status, 404);
      assert.equal((await request(path, 'POST', { language: 'fr' })).status, 400);
      assert.equal((await request(path, 'POST', { weekly_study_minutes: 1 })).status, 400);
      assert.equal((await request(path, 'POST', { profession_slug: 'software-engineer' })).status, 404);
      assert.equal((await request(`${path}?offset=-1`)).status, 400);
      assert.deepEqual((await request(path)).data, { roadmaps: [], next_offset: null });

      assert.equal((await request('/api/profile', 'PATCH', {
        preferred_language: 'zh-CN', career_goals: '分析公交准点率', interests: ['公共交通'],
      })).status, 200);
      assert.equal((await request('/api/skills', 'POST', { name: 'SQL', self_assessed_level: 2 })).status, 201);

      let calls = 0;
      let input;
      setAiProvidersForTests([{
        id: 'openrouter', model: 'roadmap-fixture',
        async generate({ contents }) {
          calls += 1;
          input = JSON.parse(contents.split('\n').at(-1));
          return JSON.stringify({
            milestones: Array.from({ length: 7 }, (_, i) => ({
              title: `公交练习第 ${i + 1} 阶段`,
              objective: `掌握公交数据分析第 ${i + 1} 个方法。`,
              action: `用模拟公交数据完成第 ${i + 1} 个查询。`,
              outcome: `一条可重跑的查询及第 ${i + 1} 项检查结果。`,
              estimated_minutes: 30 + i * 5, skill_keys: [input.prioritized_skills[0].key],
              resource_ids: i === 0 ? [input.resources[0].id] : [],
              challenge_ids: i === 1 ? [input.challenges.find(({ id }) => id === 'sc-ta-query-library').id] : [],
            })),
          });
        },
      }]);
      assert.equal((await request(path, 'POST', { career_source: 'bad' })).status, 400);
      assert.equal((await request(path, 'POST', { career_source: 'catalog' })).status, 400);
      assert.equal((await request(path, 'POST', { career_source: 'match' })).status, 400);
      assert.equal((await request(path, 'POST', { career_source: 'top_match', profession_slug: 'data-analyst' })).status, 400);
      assert.equal((await request(path, 'POST', { career_source: 'match', profession_slug: 'software-engineer' })).status, 404);
      assert.equal((await request(path, 'POST', { career_source: 'catalog', profession_slug: 'career-does-not-exist' }, other)).status, 404);

      const created = await request(path, 'POST', { weekly_study_minutes: 60 });
      assert.equal(created.status, 201);
      const { roadmap } = created.data;
      assert.equal(roadmap.assessment_session_id, assessment.id);
      assert.equal(roadmap.language, 'zh-CN');
      assert.match(roadmap.profession.title, /\p{Script=Han}/u);
      assert.deepEqual(roadmap.personalization, { status: 'ai', provider: 'openrouter', cached: false });
      assert.equal(roadmap.milestones.length, 7);
      assert.match(roadmap.milestones[0].action, /公交/);
      assert.match(roadmap.milestones[0].objective, /公交/);
      assert.equal(roadmap.milestones[6].position, 7);
      assert.equal(roadmap.milestones[6].estimated_minutes, 60);
      assert.equal(input.weekly_study_minutes, 60);
      assert.equal(input.assessment.reason, 'You enjoy finding patterns in data.');
      assert.equal(input.resume_excerpts, undefined);
      assert.ok(roadmap.milestones.some(({ resources }) => resources.length));
      const [practice] = roadmap.milestones[1].challenges;
      assert.equal(practice.id, 'sc-ta-query-library');
      assert.equal(practice.prior_submissions, 1);
      assert.equal(practice.prior_evaluations, 1);
      assert.equal(roadmap.study_plan.estimated_weeks, Math.ceil(roadmap.study_plan.estimated_minutes / 60));
      assert.equal(input.profile.career_goals, '分析公交准点率');
      assert.equal(input.prior_practice[0].evaluated_count, 1);
      assert.equal(input.prior_practice[0].points, undefined);
      assert.equal(input.prior_practice[0].artifact, undefined);
      assert.equal(input.recorded_skills[0].self_reported_level, 2);
      assert.ok(roadmap.prioritized_skills.some(({ key, evidence }) => key === 'sql' && evidence === 'self_reported'));

      const detail = `${path}/${roadmap.id}`;
      const milestone = `${detail}/milestones/${roadmap.milestones[0].id}`;
      assert.equal((await request(detail, 'GET', undefined, other)).status, 404);
      assert.equal((await request(milestone, 'PATCH', { completed: true }, other)).status, 404);
      assert.equal((await request(milestone, 'PATCH', { completed: 'true' })).status, 400);
      assert.equal((await request(milestone, 'PATCH', {})).status, 400);
      assert.equal((await request(milestone, 'PATCH', { completed_at: null })).status, 400);
      const updated = await request(milestone, 'PATCH', {
        title: '公交查询练习', notes: '使用模拟数据', estimated_minutes: 40, completed: true,
      });
      assert.equal(updated.status, 200);
      assert.equal(updated.data.roadmap.milestones[0].title, '公交查询练习');
      assert.equal(updated.data.roadmap.milestones[0].notes, '使用模拟数据');
      assert.ok(updated.data.roadmap.milestones[0].completed_at);
      assert.deepEqual(updated.data.roadmap.progress, {
        completed_milestones: 1, total_milestones: 7, completed_estimated_minutes: 40,
      });
      const repeatedCompletion = await request(milestone, 'PATCH', { completed: true });
      assert.equal(repeatedCompletion.data.roadmap.milestones[0].completed_at, updated.data.roadmap.milestones[0].completed_at);
      assert.deepEqual((await request(detail)).data, repeatedCompletion.data);

      const cached = await request(path, 'POST', {
        career_source: 'match', profession_slug: 'data-analyst', weekly_study_minutes: 60,
      });
      assert.equal(cached.status, 201);
      assert.notEqual(cached.data.roadmap.id, roadmap.id);
      assert.equal(cached.data.roadmap.personalization.cached, true);
      assert.equal(cached.data.roadmap.progress.completed_milestones, 0);
      assert.equal(calls, 1);

      const reopened = await request(milestone, 'PATCH', { completed: false, notes: null });
      assert.equal(reopened.data.roadmap.milestones[0].completed_at, null);
      assert.equal(reopened.data.roadmap.milestones[0].notes, null);
      assert.equal(reopened.data.roadmap.progress.completed_milestones, 0);
      await database.query('UPDATE career_roles SET is_active = false WHERE id = $1', [analyst.id]);
      assert.equal((await request(path, 'POST', {})).status, 404);
      assert.equal((await request(path, 'POST', { career_source: 'catalog', profession_slug: 'data-analyst' }, other)).status, 404);
      assert.equal((await request(detail)).status, 200);
      assert.equal(calls, 1);
      await database.query('UPDATE career_roles SET is_active = true WHERE id = $1', [analyst.id]);
      const usage = await database.query('SELECT request_count FROM ai_usage_daily WHERE user_id = $1', [owner.id]);
      assert.equal(usage.rows[0].request_count, 1);
      await database.query('UPDATE ai_usage_daily SET request_count = request_limit WHERE user_id = $1', [owner.id]);
      resetGeminiStateForTests();
      setAiProvidersForTests([{ id: 'openrouter', model: 'roadmap-fixture', async generate() { calls += 1; } }]);
      const fallback = await request(path, 'POST', { profession_slug: 'data-analyst', language: 'en' });
      assert.equal(fallback.status, 201);
      assert.equal(fallback.data.roadmap.language, 'en');
      assert.deepEqual(fallback.data.roadmap.personalization, { status: 'fallback', reason: 'daily_limit' });
      assert.equal(fallback.data.roadmap.milestones.length, 5);
      assert.equal(fallback.data.roadmap.milestones[0].title, 'Build foundations');
      assert.match(fallback.data.roadmap.milestones[1].action, /^Revisit /);
      assert.equal(calls, 1);
      assert.deepEqual((await request(path)).data.roadmaps.map(({ id }) => id), [
        fallback.data.roadmap.id, cached.data.roadmap.id, roadmap.id,
      ]);
      assert.deepEqual((await request(path, 'GET', undefined, other)).data.roadmaps, []);

      await database.query('UPDATE ai_usage_daily SET request_count = 0 WHERE user_id = $1', [owner.id]);
      resetGeminiStateForTests();
      const createdResume = await request('/api/resumes', 'POST', {
        title: 'Planning résumé', language: 'en',
        contact: { full_name: 'Test Private Name', email: 'private-owner@example.test' },
        sections: { projects: [{ name: 'Transit timetable audit', details: 'Used SQL to review sample results. Wrote pytest unit tests. Test Private Name private-owner@example.test' }] },
      });
      assert.equal(createdResume.status, 201);
      const resume_context = { resume_id: createdResume.data.resume.id, consent: true };
      setAiProvidersForTests([{
        id: 'openrouter', model: 'consented-roadmap-fixture',
        async generate({ contents }) {
          input = JSON.parse(contents.split('\n').at(-1));
          return JSON.stringify({ milestones: Array.from({ length: 12 }, (_, i) => ({
            title: `${input.prioritized_skills[i % input.prioritized_skills.length].name} transit study stage ${i + 1}`, objective: `Learn data analysis technique ${i + 1}.`,
            action: `Try technique ${i + 1} on a fictional timetable.`,
            outcome: `Record an example and the expected result for check ${i + 1}.`,
            estimated_minutes: 45, skill_keys: [input.prioritized_skills[i % input.prioritized_skills.length].key],
            resource_ids: [], challenge_ids: [],
          })) });
        },
      }]);
      const consented = await request(path, 'POST', { resume_context, language: 'en' });
      assert.equal(consented.status, 201);
      const longPlan = consented.data.roadmap;
      assert.equal(longPlan.personalization.status, 'ai');
      assert.equal(longPlan.milestones.length, 12);
      assert.ok(input.resume_context.required_focus_keys.length);
      assert.equal(input.resume_excerpts, undefined);
      assert.doesNotMatch(JSON.stringify(input), /Transit timetable audit|Test Private Name|private-owner@example.test/u);
      assert.equal(longPlan.resume_guidance.status, 'fallback');
      const longDetail = path + '/' + longPlan.id;
      const last = longDetail + '/milestones/' + longPlan.milestones.at(-1).id;
      assert.equal((await request(last, 'PATCH', { completed: true })).data.roadmap.progress.total_milestones, 12);
      assert.equal((await request(longDetail)).data.roadmap.resume_guidance, undefined);
      assert.ok((await request(longDetail, 'PATCH', { archived: true })).data.roadmap.archived_at);
      assert.equal((await request(longDetail, 'PATCH', { archived: false })).data.roadmap.archived_at, null);

      resetGeminiStateForTests();
      await database.query('UPDATE ai_usage_daily SET request_count = 0 WHERE user_id = $1', [owner.id]);
      setAiProvidersForTests([{
        id: 'openrouter', model: 'invalid-catalog-fixture',
        async generate() {
          return JSON.stringify({ milestones: Array.from({ length: 5 }, (_, i) => ({
            title: `Stage ${i}`, objective: 'Learn to analyze data.', action: `Analyze sample ${i}.`,
            outcome: `Produce artifact ${i}.`, estimated_minutes: 45,
            skill_keys: ['sql'], resource_ids: ['invented-resource'], challenge_ids: [],
          })) });
        },
      }]);
      const rejected = await request(path, 'POST', { language: 'en' });
      assert.equal(rejected.status, 201);
      assert.deepEqual(rejected.data.roadmap.personalization, { status: 'fallback', reason: 'invalid_response' });
      assert.equal(rejected.data.roadmap.milestones.length, 5);
      assert.ok(rejected.data.roadmap.milestones.every(({ resources }) => resources.every(({ id }) => id !== 'invented-resource')));

      resetGeminiStateForTests();
      await database.query('UPDATE ai_usage_daily SET request_count = 0 WHERE user_id = $1', [owner.id]);
      assert.equal((await request('/api/skills', 'POST', { name: 'JavaScript', self_assessed_level: 4 }, other)).status, 201);
      assert.equal((await request('/api/profile', 'PATCH', { career_goals: '建立网页作品集', preferred_language: 'zh-CN' }, other)).status, 200);
      setAiProvidersForTests([{
        id: 'openrouter', model: 'independent-roadmap-fixture',
        async generate({ contents }) {
          input = JSON.parse(contents.split('\n').at(-1));
          return JSON.stringify({ milestones: Array.from({ length: 5 }, (_, i) => {
            const skill = input.prioritized_skills[i % input.prioritized_skills.length];
            return {
              title: `${skill.name}实践阶段 ${i + 1}`, objective: `学习软件设计技巧 ${i + 1}。`,
              action: `在模拟项目中练习技巧 ${i + 1}。`, outcome: `记录第 ${i + 1} 个自动化测试结果。`,
              estimated_minutes: 60, skill_keys: [skill.key], resource_ids: [], challenge_ids: [],
            };
          }) });
        },
      }]);
      const pick = { career_source: 'catalog', profession_slug: 'software-engineer' };
      const withoutTest = await request(path, 'POST', pick, other);
      assert.equal(withoutTest.status, 201);
      const independent = withoutTest.data.roadmap;
      assert.equal(independent.profession.slug, 'software-engineer');
      assert.equal(independent.assessment_session_id, null);
      assert.equal(independent.language, 'zh-CN');
      assert.equal(independent.personalization.status, 'ai');
      assert.equal(input.assessment, undefined);
      assert.equal(input.profession.slug, 'software-engineer');
      assert.equal(input.profile.career_goals, '建立网页作品集');
      assert.equal(input.recorded_skills[0].self_reported_level, 4);
      assert.equal((await request(path + '/' + independent.id, 'GET', undefined, other)).data.roadmap.profession.slug, 'software-engineer');
      assert.equal((await request(path + '/' + independent.id)).status, 404);

      const withTest = await request(path, 'POST', { ...pick, language: 'zh-CN', resume_context });
      assert.equal(withTest.status, 201);
      assert.equal(withTest.data.roadmap.profession.slug, 'software-engineer');
      assert.equal(withTest.data.roadmap.assessment_session_id, assessment.id);
      assert.equal(input.assessment.reason, undefined);
      assert.deepEqual(input.assessment.trait_scores, {});
      assert.equal(withTest.data.roadmap.personalization.status, 'ai');
      assert.ok(input.resume_context.required_focus_keys.length);
      assert.ok(input.prioritized_skills.some(({ key, resume_evidence }) =>
        key === 'automated testing' && resume_evidence === 'described_use'));
      assert.equal(input.resume_excerpts, undefined);
      assert.doesNotMatch(JSON.stringify(input), /Transit timetable audit|Wrote pytest unit tests|private-owner@example.test/u);

    } finally {
      resetGeminiStateForTests();
      if (server) await new Promise((resolve) => server.close(resolve));
      await database.query('ROLLBACK');
      database.release();
      await pool.end();
    }
  });
