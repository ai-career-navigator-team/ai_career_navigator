import assert from 'node:assert/strict'
import test from 'node:test'
import { createExternalSearchPlan, validatePlatformDestination } from './opportunityExternalSearch.js'

function plan(id, criteria = {}) {
  return createExternalSearchPlan({ ...criteria, platforms: [id] }).plan.executions[0]
}

test('LinkedIn maps keywords and native location without claiming other filters', () => {
  const execution = plan('linkedin', {
    query: 'estágio C++ & 机器学习', categoryId: 'internships',
    filters: { city: 'São Paulo', country: 'Brasil', experience: 'Entry level', workType: 'Remote', duration: '1–3 months' }
  })
  const url = new URL(execution.destination)
  assert.equal(execution.method, 'structured-search')
  assert.equal(url.origin + url.pathname, 'https://www.linkedin.com/jobs/search/')
  assert.deepEqual([...url.searchParams], [['keywords', 'estágio C++ & 机器学习 internships'], ['location', 'São Paulo, Brasil']])
  assert.deepEqual(execution.compatible.parameters, { city: 'São Paulo', country: 'Brasil' })
  assert.deepEqual(execution.unsupported.map(({ key }) => key), ['experience', 'duration', 'workType'])
  assert.equal(new URL(plan('linkedin', { filters: { city: '上海' } }).destination).searchParams.get('location'), '上海')
})

test('Indeed exposes only its verified U.S. keyword parameter', () => {
  const execution = plan('indeed', {
    query: 'ingénieur &x=中文', categoryId: 'jobs', filters: { country: 'United States', city: 'Boston', datePosted: 'Past week' }
  })
  assert.equal(execution.method, 'keyword-search')
  assert.deepEqual([...new URL(execution.destination).searchParams], [['q', 'ingénieur &x=中文']])
  assert.deepEqual(execution.compatible.parameters, {})
  assert.ok(execution.unsupported.some(({ key }) => key === 'city'))
  assert.equal(execution.fallback.destination, 'https://www.indeed.com/worldwide')
})

test('missing terms, category mismatch and out-of-scope markets fall back to official destinations', () => {
  assert.equal(plan('linkedin').destination, 'https://www.linkedin.com/jobs/')
  assert.equal(plan('linkedin', { categoryId: 'scholarships', query: 'funding' }).method, 'website')
  assert.equal(plan('indeed').destination, 'https://www.indeed.com/worldwide')
  for (const filters of [{ country: 'China' }, { city: '上海' }, { worldwide: 'true' }]) {
    const execution = plan('indeed', { query: 'engineer', filters })
    assert.equal(execution.method, 'website')
    assert.match(execution.fallbackReason, /Choose a country/)
  }
  const fallback = plan('euraxess', { query: 'biology', categoryId: 'research' })
  assert.equal(fallback.destination, 'https://euraxess.ec.europa.eu/jobs')
  assert.deepEqual(fallback.unsupported.map(({ key }) => key), ['query', 'categoryId'])
})

test('provider validation rejects empty, duplicate, unverified and malformed parameters', () => {
  const linked = 'https://www.linkedin.com/jobs/search/'
  for (const query of ['', '?location=', '?keywords=A&keywords=B', '?location=Boston&f_WT=2', '?keywords=%FF']) {
    assert.equal(validatePlatformDestination('linkedin', 'structured-search', linked + query), null)
  }
  assert.equal(validatePlatformDestination('indeed', 'keyword-search', 'https://www.indeed.com/jobs?q=engineer&l=Boston'), null)
  assert.equal(validatePlatformDestination('indeed', 'keyword-search', 'https://uk.indeed.com/jobs?q=engineer'), null)
})
