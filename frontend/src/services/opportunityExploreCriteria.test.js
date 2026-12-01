import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildExploreCriteriaUrl, EXPLORE_CATEGORY_DISCOVERY, getExploreFilterKeys, normalizeExploreFilters, parseExploreCriteria,
  updateExploreFilter, validateExploreQuery
} from './opportunityExploreCriteria.js'

const categoryIds = [
  'jobs', 'internships', 'scholarships', 'academic-programs', 'summer-schools', 'winter-schools',
  'volunteering', 'events-conferences', 'competitions', 'research', 'exchange-programs', 'hackathons'
]

test('each category has an explicit set of relevant advanced filters', () => {
  for (const id of categoryIds) {
    assert.ok(getExploreFilterKeys(id).length > 0)
    assert.ok(getExploreFilterKeys(id).length < getExploreFilterKeys('').length)
  }
  assert.deepEqual(getExploreFilterKeys('jobs'), ['experience', 'employment', 'workType', 'datePosted'])
  assert.deepEqual(getExploreFilterKeys('scholarships'), ['funding', 'duration', 'language'])
  assert.deepEqual(getExploreFilterKeys('summer-winter-schools'), getExploreFilterKeys('summer-schools'))
  assert.deepEqual(getExploreFilterKeys('competitions-hackathons'), getExploreFilterKeys('hackathons'))
})

test('search normalizes whitespace and Unicode, validates length and supports an empty search', () => {
  assert.equal(validateExploreQuery('  cafe\u0301   data\t science  ').value, 'café data science')
  assert.equal(validateExploreQuery('   ').isValid, true)
  assert.equal(validateExploreQuery('x'.repeat(201)).isValid, false)
  assert.equal(validateExploreQuery('x\u0000y').isValid, false)
})

test('applied criteria round trip with only compatible, valid filter values', () => {
  const url = buildExploreCriteriaUrl('public health', 'scholarships', {
    country: ' South   Korea ', city: ' Seoul ', duration: '1–3 months',
    funding: 'Fully funded', language: ' Korean ', workType: 'Remote', datePosted: 'Past week'
  })
  const criteria = parseExploreCriteria(new URL(url, 'https://example.test').searchParams)
  assert.equal(criteria.error, null)
  assert.equal(criteria.query, 'public health')
  assert.equal(criteria.categoryId, 'scholarships')
  assert.deepEqual(criteria.filters, {
    country: 'South Korea', city: 'Seoul', duration: '1–3 months', funding: 'Fully funded', language: 'Korean'
  })
})

test('worldwide supersedes other locations and invalid or duplicate parameters are dropped', () => {
  assert.deepEqual(normalizeExploreFilters('jobs', {
    worldwide: 'true', country: 'Japan', city: 'Tokyo', location: 'Tokyo', workType: 'unknown'
  }), { worldwide: 'true' })
  const { filters } = parseExploreCriteria(new URLSearchParams(
    'category=jobs&country=Japan&country=Italy&workType=Remote&city=Tokyo&funding=Fully+funded'
  ))
  assert.deepEqual(filters, { city: 'Tokyo', workType: 'Remote' })
  assert.deepEqual(parseExploreCriteria(new URLSearchParams('location=Shanghai')).filters, { location: 'Shanghai' })
})

test('each discovery category provides valid suggestions and compatible quick filters', () => {
  assert.deepEqual(Object.keys(EXPLORE_CATEGORY_DISCOVERY).sort(), [...categoryIds].sort())
  for (const [id, discovery] of Object.entries(EXPLORE_CATEGORY_DISCOVERY)) {
    assert.ok(discovery.name && discovery.description && discovery.empty)
    assert.ok(discovery.keywords.length > 0 && discovery.preferences.length > 0)
    for (const keyword of discovery.keywords) {
      assert.deepEqual(validateExploreQuery(keyword), { value: keyword, isValid: true, error: null })
    }
    for (const [key, value] of discovery.preferences) {
      const params = new URL(buildExploreCriteriaUrl('', id, { [key]: value }), 'https://example.test').searchParams
      assert.deepEqual(parseExploreCriteria(params).filters, { [key]: value })
    }
  }
})

test('changing location controls removes incompatible location values without mutating the draft', () => {
  const draft = { country: 'China', city: 'Shanghai', location: 'legacy value', workType: 'Remote' }
  assert.deepEqual(updateExploreFilter(draft, 'worldwide', 'true'), { worldwide: 'true', workType: 'Remote' })
  assert.deepEqual(updateExploreFilter(draft, 'city', 'Beijing'), { country: 'China', city: 'Beijing', workType: 'Remote' })
  assert.equal(draft.city, 'Shanghai')
})
