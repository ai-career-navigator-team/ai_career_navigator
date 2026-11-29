import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, test } from 'node:test';
import { createApp } from '../src/app.js';
import pool from '../src/db/pool.js';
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
    assert.equal(additions.length, 60);
    for (const role of additions) {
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
