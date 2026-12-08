import test from 'node:test'
import assert from 'node:assert/strict'
import { ORGANIZATION_CATEGORIES, selectOrganizationCategory, organizationCategoryUrl } from './opportunityOrganizations.js'
test('eight unique organization categories', () => {
  assert.equal(ORGANIZATION_CATEGORIES.length, 8)
  assert.equal(new Set(ORGANIZATION_CATEGORIES.map(item => item.id)).size, 8)
})
test('category selection and URL round trip', () => {
  for (const item of ORGANIZATION_CATEGORIES) {
    const url = new URL(organizationCategoryUrl(item.id), 'https://example.com')
    assert.equal(selectOrganizationCategory(url.searchParams.get('category')), item)
  }
})
test('unknown categories safely fall back to all', () => {
  for (const value of [null, '', '__proto__', 'unknown', 'https://example.com']) {
    assert.equal(selectOrganizationCategory(value), null)
    assert.equal(organizationCategoryUrl(value), '/job-finder/organizations')
  }
})

import { normalizeOrganizationSearch, readOrganizationSearch, organizationSearchUrl, prepareOrganizationSearch } from './opportunityOrganizations.js'
test('organization search criteria round trip', () => {
 const input = {category:'companies',query:' AI 研究 ',country:'China',city:'Wuhan',industry:'Technology'}
 const url = new URL(organizationSearchUrl(input),'https://example.com')
 assert.deepEqual(readOrganizationSearch(url.searchParams),normalizeOrganizationSearch(input))
})
test('external search uses one encoded keyword parameter', () => {
 const plan = prepareOrganizationSearch({query:'A&B?x=1#test',category:'universities',country:'China'})
 const url = new URL(plan.destination)
 assert.equal(url.origin,'https://www.google.com')
 assert.equal(url.pathname,'/search')
 assert.equal(url.searchParams.size,1)
 assert.equal(url.searchParams.get('q'),plan.query)
})
test('invalid search criteria fail closed', () => {
 for (const query of ['x'.repeat(161), 'a\nb', 42]) assert.equal(prepareOrganizationSearch({query}),null)
})
test('empty search and unknown categories remain safe', () => {
 assert.equal(organizationSearchUrl({category:'unknown'}),'/job-finder/organizations')
 assert.equal(prepareOrganizationSearch({}).query,'organizations official websites')
})
