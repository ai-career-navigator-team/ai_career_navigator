import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createExternalSearchPlan, getPlatformCapabilities, planPlatformSearch,
  validatePlatformDestination, validateSearchRequest
} from './opportunityExternalSearch.js'
import { OPPORTUNITY_PLATFORMS } from './opportunityPlatforms.js'

test('request normalization uses existing filter compatibility and respects explicit platform selections', () => {
  const { request } = validateSearchRequest({
    query: ' R&D  engineer ', categoryId: 'jobs',
    filters: { country: ' China ', city: 'Shanghai', experience: 'Entry level', employment: 'Full-time',
      workType: 'Remote', datePosted: 'Past week', funding: 'Fully funded', profile: 'private' },
    platforms: [], email: 'private@example.invalid'
  }, { platforms: ['google'] })

  assert.deepEqual(request, {
    query: 'R&D engineer', categoryId: 'jobs', platforms: [],
    filters: { country: 'China', city: 'Shanghai', experience: 'Entry level', employment: 'Full-time',
      workType: 'Remote', datePosted: 'Past week' }
  })
  assert.deepEqual(validateSearchRequest({}, { platforms: ['google', 'unknown'] }).request.platforms, ['google'])
  for (const input of [null, [], { query: 'x'.repeat(201) }, { categoryId: 'unknown' }, { filters: [] }, { platforms: 'google' }]) {
    assert.equal(createExternalSearchPlan(input).plan, null)
  }
})

test('plans distinguish text transfer and direct navigation and keep recommendations separate', () => {
  const { plan, error } = createExternalSearchPlan({
    query: 'data &next=https://example.invalid', categoryId: 'jobs',
    filters: { country: 'China', workType: 'Remote' }, platforms: ['google', 'linkedin']
  })
  assert.equal(error, null)
  assert.equal(plan.recommendedPlatforms[0], 'boss-zhipin')
  assert.deepEqual(plan.selectedPlatforms, ['google', 'linkedin'])
  const [google, linkedin] = plan.executions
  assert.equal(google.method, 'keyword-search')
  assert.deepEqual(google.compatible, {
    parameters: {}, text: {
      query: 'data &next=https://example.invalid', categoryId: 'jobs', country: 'China', workType: 'Remote'
    }
  })
  assert.deepEqual([...new URL(google.destination).searchParams], [['q', 'data &next=https://example.invalid jobs China Remote']])
  assert.deepEqual(google.unsupported.map(item => item.key), [])
  assert.deepEqual(google.fallback, { method: 'website', destination: 'https://www.google.com/' })
  assert.equal(linkedin.method, 'structured-search')
  assert.equal(linkedin.fallback.destination, 'https://www.linkedin.com/jobs/')
  assert.deepEqual(linkedin.unsupported.map(item => item.key), ['categoryId', 'workType'])
  assert.deepEqual(linkedin.compatible.parameters, { country: 'China' })
  assert.equal(planPlatformSearch(plan.request, 'unknown'), null)
})

test('capabilities reflect the verified adapter and every directory destination is approved', () => {
  for (const platform of OPPORTUNITY_PLATFORMS) {
    assert.equal(validatePlatformDestination(platform.id, 'website', platform.website), platform.website)
    const capabilities = getPlatformCapabilities(platform.id)
    const isLinkedIn = platform.id === 'linkedin'
    const dynamic = ['google', 'linkedin', 'indeed'].includes(platform.id)
    assert.deepEqual(capabilities, {
      keywords: dynamic, locationParameters: isLinkedIn ? ['country', 'city', 'location'] : [],
      categoryParameter: false, languageParameter: false, additionalFilters: [],
      directSearchUrl: dynamic, websiteOnly: !dynamic
    })
  }
  assert.equal(getPlatformCapabilities('unknown'), null)
})

test('destination validation rejects unsafe schemes, origins, paths, credentials, fragments and parameters', () => {
  for (const url of [
    'javascript:alert(1)', 'http://www.google.com/search?q=test', 'https://google.com/search?q=test',
    'https://www.google.com.evil.example/search?q=test', 'https://www.google.com:444/search?q=test',
    'https://a@www.google.com/search?q=test', 'https://www.google.com/other?q=test',
    'https://www.google.com/search?q=test#fragment', 'https://www.google.com/search?q=test&q=again',
    'https://www.google.com/search?q=test&redirect=example.invalid', 'https://www.google.com/search'
  ]) {
    assert.equal(validatePlatformDestination('google', 'keyword-search', url), null, url)
  }
  assert.equal(validatePlatformDestination('linkedin', 'website', 'https://www.linkedin.com/jobs/?keywords=test'), null)
  assert.equal(validatePlatformDestination('linkedin', undefined, 'https://www.linkedin.com/jobs/'), null)
})
