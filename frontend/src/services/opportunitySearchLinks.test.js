import assert from 'node:assert/strict'
import test from 'node:test'
import { EXPLORE_CATEGORY_DISCOVERY } from './opportunityExploreCriteria.js'
import { createExternalSearchPlan, validatePlatformDestination } from './opportunityExternalSearch.js'
import { buildExternalSearchUrl } from './opportunitySearchLinks.js'

function google(criteria = {}) {
  return createExternalSearchPlan({ ...criteria, platforms: ['google'] }).plan.executions[0]
}

test('empty and incomplete criteria generate a usable Google query', () => {
  assert.equal(google().query, 'opportunities')
  assert.equal(google({ query: 'music' }).query, 'music')
  assert.equal(google({ filters: { city: '上海' } }).query, '上海')
  assert.equal(google({ categoryId: 'jobs' }).query, 'jobs')
})

test('all 12 category terms produce valid Google links', () => {
  for (const categoryId of Object.keys(EXPLORE_CATEGORY_DISCOVERY)) {
    const execution = google({ categoryId })
    assert.notEqual(execution.query, 'opportunities')
    assert.equal(execution.compatible.text.categoryId, categoryId)
    assert.equal(new URL(execution.destination).searchParams.get('q'), execution.query)
  }
})

test('Unicode, symbols and parameter-like text round trip as one q value', () => {
  const input = '机器学习 & estágio em São Paulo + C++ ? # Dados'
  const execution = google({ query: input, categoryId: 'internships', filters: { country: '中国', city: '北京' } })
  assert.equal(execution.query, `${input} internships 北京 中国`)
  assert.deepEqual([...new URL(execution.destination).searchParams], [['q', execution.query]])
  assert.equal(new URL(execution.destination).hash, '')
  assert.equal(validatePlatformDestination('google', 'keyword-search', 'https://www.google.com/search?q=%ZZ'), null)
  assert.equal(validatePlatformDestination('google', 'keyword-search', 'https://www.google.com/search?q=%C0%AF'), null)
  assert.equal(validatePlatformDestination('google', 'keyword-search', ' https://www.google.com/search?q=good'), null)
  assert.equal(google({ query: '\uD800' }).method, 'website')
})

test('uses compatible criteria, avoids duplicate phrases and omits conflicting or unsupported settings', () => {
  const execution = google({
    query: 'Remote job Lisboa', categoryId: 'jobs',
    filters: { city: 'Lisboa', country: 'Portugal', workType: 'Hybrid', experience: 'Mid level', employment: 'Full-time', datePosted: 'Past week' }
  })
  assert.equal(execution.query, 'Remote job Lisboa Portugal Mid level Full-time')
  assert.deepEqual(execution.compatible.parameters, {})
  assert.deepEqual(execution.unsupported.map(({ key }) => key), ['workType', 'datePosted'])
  assert.ok(execution.unsupported.find(({ key }) => key === 'workType').reason)
  const scholarship = google({
    categoryId: 'scholarships', filters: { funding: 'Fully funded', duration: '1–3 months', language: 'Português', worldwide: 'true' }
  })
  assert.equal(scholarship.query, 'scholarships Fully funded 1–3 months Português')
  assert.deepEqual(scholarship.unsupported.map(({ key }) => key), ['worldwide'])
  assert.equal(google({ categoryId: 'volunteering', filters: { participation: 'Online' } }).query, 'volunteer opportunities online')
})

test('generic URL utility supports declared required and optional structured parameters', () => {
  const endpoint = 'https://example.invalid/search'
  const allowed = { title: { required: true }, city: { required: false } }
  assert.deepEqual([...new URL(buildExternalSearchUrl(endpoint, allowed, { title: 'A & B', city: '北京' })).searchParams],
    [['title', 'A & B'], ['city', '北京']])
  assert.equal(new URL(buildExternalSearchUrl(endpoint, allowed, { title: 'A', city: '' })).searchParams.size, 1)
  assert.throws(() => buildExternalSearchUrl(endpoint, allowed, { city: '北京' }), /required/)
  assert.throws(() => buildExternalSearchUrl(endpoint, allowed, { title: 'A', next: 'https://example.invalid' }), /Unknown/)
  assert.throws(() => buildExternalSearchUrl('http://example.invalid/search', allowed, { title: 'A' }), /HTTPS/)
})
