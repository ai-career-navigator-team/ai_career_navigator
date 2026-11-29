import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, test } from 'node:test';
import { createApp } from '../src/app.js';
import pool from '../src/db/pool.js';
import { adaptiveQuestions } from '../src/services/adaptive-assessment.js';
import { evaluateAnswers, loadActiveCareers } from '../src/services/assessment.js';
import { createAccessToken } from '../src/services/auth.js';
import { INTERVIEW_DIFFICULTIES, interviewRounds } from '../src/services/interview-bank.js';

after(() => pool.end());

test('expanded catalog supports bilingual discovery and every active profession across interview modes', {
  skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1',
}, async () => {
  const vacancyQueries = [];
  const vacancyProvider = {
    id: 'test-catalog-provider',
    search: async ({ keyword, language }) => {
      vacancyQueries.push({ keyword, language });
      return { items: [] };
    },
  };
  const server = createApp(pool, { vacancyProvider }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  async function careers(query = '') {
    const response = await fetch(origin + '/api/careers' + query);
    assert.equal(response.status, 200);
    return response.json();
  }
  try {
    const full = await careers();
    const compact = await careers('?view=picker');
    assert.ok(full.length >= 300 && full.length <= 350);
    assert.deepEqual(full.map(({ id }) => id), compact.map(({ id }) => id));
    assert.equal(new Set(full.map(({ slug }) => slug)).size, full.length);
    assert.equal(new Set(full.map(({ title }) => title.trim().toLowerCase())).size, full.length);
    const localizedTitle = ({ market_pulse }) => market_pulse.translations?.['zh-CN']?.title?.trim();
    const localizedTitles = full.map(localizedTitle);
    assert.ok(localizedTitles.every((title) => title && /\p{Script=Han}/u.test(title)));
    assert.equal(new Set(localizedTitles).size, full.length);
    const filtered = await careers('?' + new URLSearchParams({
      view: 'picker', category: 'Engineering & Architecture', q: '暖通',
    }));
    assert.ok(filtered.some(({ slug, title_zh }) => slug === 'hvac-technician' && title_zh === '暖通空调技术员'));
    assert.ok(filtered.every(({ category }) => category === 'Engineering & Architecture'));
    assert.deepEqual(await careers('?q=%25'), []);
    assert.equal((await fetch(origin + '/api/careers?q=a&q=b')).status, 400);

    const learning = await fetch(origin + '/api/learning/resources?profession_slug=precision-agriculture-specialist&language=zh-CN');
    assert.equal(learning.status, 200);
    const { resources } = await learning.json();
    assert.ok(resources.length > 0);
    assert.ok(resources.every((item) => item.careerFields.includes('Environment & Social Impact')));
    const jobs = await fetch(origin + '/api/jobs/search?profession_slug=freight-forwarder&language=zh-CN');
    assert.equal(jobs.status, 200);
    assert.deepEqual((await jobs.json()).vacancies, []);
    assert.deepEqual(vacancyQueries, [{ keyword: '国际货运代理', language: 'zh-CN' }]);
    assert.equal((await fetch(origin + '/api/jobs/search?profession_slug=freight-forwarder&q=anything')).status, 400);
    assert.equal((await fetch(origin + '/api/jobs/search?profession_slug=missing-role')).status, 404);

    const additions = full.filter(({ market_pulse }) => Array.isArray(market_pulse.career_characteristics));
    assert.equal(additions.length, 91);
    assert.equal(additions.filter(({ market_pulse }) => market_pulse.catalog_entry_scope === 'mainstream').length, 31);
    const software = full.find(({ slug }) => slug === 'software-engineer');
    assert.equal(software.title, 'Software Engineer');
    assert.ok(software.market_pulse.key_skills.includes('Automated testing'));
    const practice = await fetch(origin + '/api/challenges?profession_slug=software-engineer&language=zh-CN');
    assert.equal(practice.status, 200);
    assert.ok((await practice.json()).challenges.some(({ id, match_basis }) =>
      id === 'sc-ta-weather-units-function' && match_basis === 'shared_skill'));
    const related = await fetch(origin + '/api/challenges?profession_slug=judge&language=zh-CN');
    assert.equal(related.status, 200);
    const lawPractice = (await related.json()).challenges;
    assert.ok(lawPractice.length && lawPractice.every(({ career_field, match_basis }) =>
      career_field === 'Law & Legal' && match_basis === 'career_field'));
    assert.equal((await fetch(origin + '/api/challenges?profession_slug=not-a-profession')).status, 404);
    const scoringTags = new Set(adaptiveQuestions.flatMap(({ options }) =>
      options.flatMap(({ weights }) => Object.keys(weights ?? {}))));
    for (const role of additions) {
      if (role.market_pulse.catalog_entry_scope === 'mainstream') {
        assert.ok(role.tags.every((tag) => scoringTags.has(tag)), role.slug);
      }
      const metadata = role.market_pulse;
      const chinese = metadata.translations['zh-CN'];
      assert.equal(metadata.key_skills.length, chinese.key_skills.length);
      assert.ok(metadata.education_requirements && chinese.education_requirements);
      assert.ok(metadata.interests.length && role.tags.length);
      assert.equal(metadata.salary_tiers, null);
      assert.equal(metadata.demand, null);
    }
    for (const { slug, market_pulse: metadata } of full) {
      const profession = { slug, career_field: metadata.career_field };
      for (const language of ['en', 'zh-CN']) {
        const localized = language === 'en' ? metadata : metadata.translations['zh-CN'];
        for (const difficulty of INTERVIEW_DIFFICULTIES) {
          for (const mode of ['mixed', 'technical', 'behavioral']) {
            const rounds = interviewRounds(profession, difficulty, language, mode, localized.specializations?.[0]);
            assert.equal(rounds.length, 3, [slug, language, difficulty, mode].join('/'));
            assert.equal(new Set(rounds.map(({ question }) => question.id)).size, 3);
            if (language === 'zh-CN') assert.ok(rounds.every(({ question }) => /\p{Script=Han}/u.test(question.text)));
            if (metadata.career_characteristics) {
              assert.equal(rounds[0].question.relevance, 'profession');
              assert.ok(rounds[0].question.text.includes(localized.specializations[0]));
            }
          }
        }
      }
    }
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});


test('mainstream roles can rank for relevant signals and retain their database identity across related APIs', {
  skip: process.env.RUN_SKILLS_POSTGRES_TEST !== '1',
}, async () => {
  const database = await pool.connect();
  let server;
  try {
    await database.query('BEGIN');
    const roles = await loadActiveCareers(database);
    function assess(focus) {
      const selected = adaptiveQuestions.flatMap((question) => {
        const [best] = question.options.map((option) => ({
          question_id: question.id,
          option_id: option.id,
          score: focus.reduce((sum, tag) => sum + (option.weights?.[tag] ?? 0), 0),
        })).sort((left, right) => right.score - left.score);
        return best?.score >= 2 ? [best] : [];
      }).sort((left, right) => right.score - left.score).slice(0, 25)
        .map(({ question_id, option_id }) => ({ question_id, option_id }));
      return { selected, ...evaluateAnswers(selected, roles, 'en') };
    }

    const software = assess(['coding', 'technology', 'troubleshooting']);
    assert.ok(software.recommendations.professions.some(({ slug }) => slug === 'software-engineer'));
    assert.ok(assess(['people', 'empathy', 'public-service']).recommendations.professions
      .some(({ slug }) => slug === 'community-health-worker'));
    assert.ok(assess(['analytics', 'quality', 'research']).recommendations.professions
      .some(({ slug }) => ['physicist', 'mathematician'].includes(slug)));
    const { rows: [owner] } = await database.query(
      "INSERT INTO users (is_guest, preferred_language) VALUES (FALSE, 'en') RETURNING id, is_guest",
    );
    await database.query(`
      INSERT INTO quiz_sessions (user_id, answers, trait_scores, recommended_roles)
      VALUES ($1, $2::jsonb, $3::jsonb, $4::jsonb)
    `, [owner.id, JSON.stringify(software.selected), JSON.stringify(software.trait_scores),
      JSON.stringify(software.recommendations.professions)]);
    server = createApp(database).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const origin = 'http://127.0.0.1:' + server.address().port;
    async function request(path, status, body) {
      const response = await fetch(origin + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { Authorization: 'Bearer ' + createAccessToken(owner), 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      assert.equal(response.status, status, await response.clone().text());
      return response.json();
    }
    const match = await request('/api/career-match', 200);
    const role = match.professions.find(({ slug }) => slug === 'software-engineer');
    assert.ok(role);
    const comparison = await request('/api/skills/compare', 200, { career_ids: [role.id], include_ai: false, language: 'zh-CN' });
    assert.ok(comparison.careers[0].requirements.some(({ key, name }) => key === 'automated testing' && name === '自动化测试'));
    const interview = await request('/api/interviews', 201, { profession_slug: role.slug, difficulty: 'beginner', mode: 'technical', language: 'zh-CN' });
    assert.equal(interview.session.profession.id, role.id);
    assert.match(interview.session.current_question.text, /应用软件开发/u);
    const { roadmap } = await request('/api/roadmaps', 201, { profession_slug: role.slug, language: 'zh-CN' });
    assert.equal(roadmap.profession.id, role.id);
    assert.ok(roadmap.prioritized_skills.some(({ key }) => key === 'automated testing'));
  } finally {
    if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await database.query('ROLLBACK');
    database.release();
  }
});
