import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createExternalSearchPlan, formatSearchPlanLinks, resolveAdapterAttempt, validatePlatformDestination
} from './opportunityExternalSearch.js'
import { copyPreparedSearchText, searchIssue } from './opportunitySearchErrors.js'
import { emptySearchData, readSearchData, searchStorageKey, writeSearchData } from './opportunitySearchStorage.js'

test('classifies request, preparation and connectivity failures without exposing internal details', () => {
  assert.match(createExternalSearchPlan({ categoryId: 'invalid' }).error, /Review/)
  const input = { get query() { throw new Error('private implementation detail') } }
  const failure = createExternalSearchPlan(input)
  assert.equal(failure.issue.code, 'unexpected')
  assert.equal(failure.issue.severity, 'blocking')
  assert.doesNotMatch(failure.error, /private/)
  for (const code of ['offline', 'empty-selection', 'navigation-blocked', 'clipboard-failed', 'storage-unavailable']) {
    assert.equal(searchIssue(code).severity, 'warning')
  }
  assert.equal(searchIssue('stale-plan').severity, 'blocking')
})

test('adapter attempts distinguish failure, empty inputs, region ineligibility and unsafe destinations', () => {
  const base = {
    id: 'google', method: 'keyword-search', endpoint: 'https://www.google.com/search', parameters: { q: { required: true } }
  }
  const attempt = build => resolveAdapterAttempt({ ...base, build }, {}, {}, validatePlatformDestination)
  assert.equal(attempt(() => { throw new Error('private') }).issue.code, 'adapter-failed')
  assert.equal(attempt(() => ({ values: {} })).issue.code, 'missing-criteria')
  assert.equal(attempt(() => ({ fallbackReason: 'Region', fallbackCode: 'unsupported-region' })).issue.code, 'unsupported-region')
  assert.equal(attempt(() => ({ values: { next: 'https://evil.invalid' } })).issue.code, 'invalid-destination')
  assert.equal(attempt(() => ({ values: { q: 'C++' } })).destination, 'https://www.google.com/search?q=C%2B%2B')
})

test('malformed adapter input retains verified official fallbacks and isolates independent preparations', () => {
  const { plan } = createExternalSearchPlan({
    query: '\uD800', categoryId: 'jobs', platforms: ['google', 'linkedin', 'indeed', 'eures']
  })
  assert.equal(plan.executions.length, 4)
  assert.equal(plan.executions[0].issue.code, 'invalid-destination')
  assert.equal(plan.executions[0].destination, 'https://www.google.com/')
  assert.equal(plan.executions[3].destination, 'https://eures.europa.eu/index_en')
  const altered = { ...plan, executions: [{ ...plan.executions[0], destination: 'https://evil.invalid' }, plan.executions[3]] }
  assert.doesNotMatch(formatSearchPlanLinks(altered), /evil|Google/)
  assert.match(formatSearchPlanLinks(altered), /EURES/)
})

test('clipboard recovery is only offered for validated text', async () => {
  let copied = ''
  assert.equal(await copyPreparedSearchText(() => 'https://www.google.com/', text => { copied = text }), 'copied')
  assert.equal(copied, 'https://www.google.com/')
  assert.equal(await copyPreparedSearchText(() => 'https://www.google.com/', () => { throw new Error('permission') }), 'manual')
  assert.equal(await copyPreparedSearchText(() => '', () => assert.fail('attempted unsafe copy')), 'invalid')
})

test('storage preserves valid records, future versions and in-memory recovery on quota errors', () => {
  let raw = 'bad JSON'
  const key = searchStorageKey()
  const storage = {
    getItem: name => name === key ? raw : null,
    setItem: (name, value) => { if (name === key) raw = value }
  }
  assert.equal(readSearchData(storage).issue.code, 'storage-corrupted')
  const valid = { id: 'valid', name: 'Scala', timestamp: 1, criteria: { query: 'Scala', categoryId: '', filters: {}, platforms: [] } }
  raw = JSON.stringify({ saved: [valid, { name: 'broken' }], navigation: [{ signature: 'broken', status: { invalid: {} } }] })
  const restored = readSearchData(storage)
  assert.equal(restored.issue.code, 'storage-corrupted')
  assert.deepEqual(restored.data.saved, [valid])
  assert.equal(writeSearchData(storage, '', restored.data), true)
  assert.equal(readSearchData(storage).issue, undefined)
  const future = JSON.stringify({ version: 2, saved: [valid] })
  raw = future
  assert.equal(readSearchData(storage).issue.code, 'storage-version')
  assert.equal(writeSearchData(storage, '', emptySearchData()), false)
  assert.equal(raw, future)
  const quota = { ...storage, getItem: () => null, setItem: () => { throw new DOMException('quota', 'QuotaExceededError') } }
  assert.equal(writeSearchData(quota, '', restored.data), false)
  assert.deepEqual(restored.data.saved, [valid])
  assert.equal(readSearchData(null).issue.code, 'storage-unavailable')
})

test('approved HTTPS URLs reject alternate paths, host spellings, and empty fragments', () => {
  for (const href of [
    'https://www.google.com/search?q=jobs#',
    'https://www.google.com/other/../search?q=jobs',
    'https://www.google.com/%2e/search?q=jobs',
    'https://www.GOOGLE.com/search?q=jobs',
    'https://www.google.com:443/search?q=jobs'
  ]) assert.equal(validatePlatformDestination('google', 'keyword-search', href), null, href)

  assert.equal(validatePlatformDestination('linkedin', 'website', 'https://www.linkedin.com/extra/../jobs/'), null)
  assert.equal(validatePlatformDestination('google', 'keyword-search', 'https://www.google.com/search?q=C%2B%2B%23'),
    'https://www.google.com/search?q=C%2B%2B%23')
})
