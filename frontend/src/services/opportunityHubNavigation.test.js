import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildMyOpportunitiesUrl,
  buildOpportunityExploreUrl,
  MY_OPPORTUNITY_SECTIONS,
  OPPORTUNITY_CATEGORIES,
  parseMyOpportunitySection,
  parseOpportunityExploreParams,
  validateOpportunityQuery
} from './opportunityHubNavigation.js'

test('search validation trims input and rejects empty or overlong queries', () => {
  assert.deepEqual(validateOpportunityQuery('  data science  '), {
    isValid: true,
    value: 'data science',
    error: null
  })
  assert.equal(validateOpportunityQuery('   ').isValid, false)
  assert.equal(validateOpportunityQuery('x'.repeat(201)).isValid, false)
})

test('Explore URLs preserve validated query text and stable category IDs', () => {
  assert.equal(
    buildOpportunityExploreUrl({ query: '  data science ' }),
    '/job-finder/explore?q=data+science'
  )
  assert.equal(
    buildOpportunityExploreUrl({ category: 'summer-winter-schools' }),
    '/job-finder/explore?category=summer-winter-schools'
  )
  assert.equal(
    buildOpportunityExploreUrl({ query: 'robotics', category: 'scholarships' }),
    '/job-finder/explore?q=robotics&category=scholarships'
  )
  assert.equal(new Set(OPPORTUNITY_CATEGORIES.map(item => item.id)).size, OPPORTUNITY_CATEGORIES.length)
  assert.throws(() => buildOpportunityExploreUrl({ category: 'unknown' }), /valid opportunity category/)
})

test('invalid Explore URL parameters are surfaced', () => {
  assert.equal(
    parseOpportunityExploreParams(new URLSearchParams('q=%20%20')).error,
    'Enter a search term before continuing.'
  )
  assert.match(
    parseOpportunityExploreParams(new URLSearchParams('category=unknown')).error,
    /valid opportunity category/
  )
  assert.match(
    parseOpportunityExploreParams(new URLSearchParams('q=one&q=two')).error,
    /duplicate parameters/
  )
})

test('My Opportunities section links and query parameters are validated', () => {
  for (const section of MY_OPPORTUNITY_SECTIONS) {
    const url = buildMyOpportunitiesUrl(section.id)
    const params = new URLSearchParams(url.split('?')[1])
    assert.equal(parseMyOpportunitySection(params).section.id, section.id)
  }
  assert.match(
    parseMyOpportunitySection(new URLSearchParams('section=unknown')).error,
    /valid My Opportunities section/
  )
})

test('Explore accepts split category links and existing Hub category links', () => {
  const categoryIds = [
    'summer-schools', 'winter-schools', 'competitions', 'hackathons',
    'summer-winter-schools', 'competitions-hackathons'
  ]

  for (const category of categoryIds) {
    const url = buildOpportunityExploreUrl({ query: 'robotics', category })
    const parsed = parseOpportunityExploreParams(new URLSearchParams(url.split('?')[1]))
    assert.equal(parsed.error, null)
    assert.equal(parsed.query, 'robotics')
    assert.equal(parsed.category.id, category)
  }
})


test('navigation configuration preserves all seven immutable sections', () => {
  assert.deepEqual(MY_OPPORTUNITY_SECTIONS.map(x => x.id), ['saved', 'applied', 'interviews', 'contacts', 'organizations', 'messages', 'analyses'])
  for (const collection of [OPPORTUNITY_CATEGORIES, MY_OPPORTUNITY_SECTIONS]) {
    assert.ok(Object.isFrozen(collection))
    assert.ok(collection.every(Object.isFrozen))
    assert.throws(() => collection.push({id: 'invalid'}), TypeError)
  }
  for (const id of ['summer-schools', 'winter-schools', 'competitions', 'hackathons']) {
    assert.ok(Object.isFrozen(parseOpportunityExploreParams(new URLSearchParams({category: id})).category))
  }
  assert.ok(parseMyOpportunitySection(new URLSearchParams('section=saved&section=applied')).error)
})
