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
