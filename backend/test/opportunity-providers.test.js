import assert from 'node:assert/strict';
import { test } from 'node:test';
import { searchVacancies } from '../src/services/job-search.js';
import { configuredOrganizationProvider, configuredVacancyProvider, searchOrganizations } from '../src/services/opportunity-providers.js';
import { skillMention } from '../src/services/opportunity-analysis.js';

test('Adzuna uses its official search endpoint and preserves provider attribution and paging', async () => {
  const provider = configuredVacancyProvider({
    VACANCY_PROVIDER: 'adzuna', ADZUNA_APP_ID: 'test-id', ADZUNA_APP_KEY: 'test-key', ADZUNA_COUNTRY: 'gb',
  }, async (url, options) => {
    assert.equal(url.origin, 'https://api.adzuna.com');
    assert.equal(url.pathname, '/v1/api/jobs/gb/search/1');
    assert.equal(url.searchParams.get('what_and'), 'internship');
    assert.equal(url.searchParams.get('where'), 'London');
    assert.equal(options.redirect, 'error');
    return Response.json({ count: 21, results: [
      { id: 123, title: 'Software Engineering Intern', redirect_url: 'https://example.test/123', company: { display_name: 'Example organization' } },
    ] });
  });
  const page = await searchVacancies({ q: 'Software Engineer', kind: 'internship', location: 'London' }, provider);
  assert.equal(page.vacancies[0].kind, 'internship');
  assert.equal(page.vacancies[0].provider, 'adzuna');
  assert.equal(page.next_cursor, '2');
  assert.equal((await searchVacancies({}, configuredVacancyProvider({}))).availability, 'not_configured');
});

test('ROR returns supplied organization records and fails closed on provider errors', async () => {
  const provider = configuredOrganizationProvider({ ORGANIZATION_PROVIDER: 'ror' }, async (url) => {
    assert.equal(url.origin, 'https://api.ror.org');
    assert.equal(url.searchParams.get('query'), '清华大学');
    return Response.json({ items: [{ id: 'https://ror.org/test', types: ['education'], names: [
      { value: 'Example University', types: ['ror_display'], lang: 'en' },
      { value: '示例大学', types: ['label'], lang: 'zh' },
    ] }] });
  });
  const result = await searchOrganizations({ q: '清华大学', language: 'zh-CN' }, provider);
  assert.equal(result.organizations[0].name, '示例大学');
  assert.equal(result.organizations[0].provider, 'ror');
  assert.equal((await searchOrganizations({ q: '大学' }, null)).availability, 'not_configured');
  await assert.rejects(searchOrganizations({ q: '大学' }, { search: async () => { throw Error('unavailable'); } }), { status: 503 });
});

test('opportunity evidence distinguishes language names and supports English and Simplified Chinese', () => {
  assert.equal(skillMention('Use JavaScript', 'Java'), false);
  assert.equal(skillMention('Use Java.', 'Java'), true);
  assert.equal(skillMention('了解数据分析方法', '数据分析'), true);
  assert.equal(skillMention('Working on machine learning projects', 'machine learning'), true);
});
