import assert from 'node:assert/strict'
import test from 'node:test'
import { EXPLORE_CATEGORY_DISCOVERY } from './opportunityExploreCriteria.js'
import { createExternalSearchPlan } from './opportunityExternalSearch.js'
import { resolvePlatformRegion } from './opportunityPlatforms.js'
import { localizedCategoryTerms, normalizeSearchLanguage, parseSearchAdaptation, SEARCH_LANGUAGES } from './opportunitySearchLocale.js'
import { cleanSearchCriteria, cleanSearchPreferences, readSearchData, searchStorageKey, withSearchDefaults } from './opportunitySearchStorage.js'

function plan(criteria, preferences) {
  return createExternalSearchPlan({ platforms: ['google', 'linkedin', 'indeed'], ...criteria }, preferences).plan
}

test('all explicit languages cover all 12 categories and preserve user keywords in the encoded URL', () => {
  const original = 'C++ & 机器学习 em São Paulo'
  for (const searchLanguage of Object.keys(SEARCH_LANGUAGES)) {
    for (const categoryId of Object.keys(EXPLORE_CATEGORY_DISCOVERY)) {
      const execution = plan({ categoryId, searchLanguage, query: original }).executions[0]
      assert.equal(execution.searchLanguage, SEARCH_LANGUAGES[searchLanguage])
      assert.equal(execution.originalKeywords, original)
      assert.ok(new URL(execution.destination).searchParams.get('q').startsWith(original))
      if (searchLanguage !== 'original') {
        assert.ok(localizedCategoryTerms(searchLanguage, categoryId), `${searchLanguage}: ${categoryId}`)
        assert.equal(execution.categoryTerms, localizedCategoryTerms(searchLanguage, categoryId))
      }
    }
  }
  assert.equal(plan({ searchLanguage: 'zh' }).executions[0].query, '机会')
  assert.equal(plan({ searchLanguage: 'zh', categoryId: 'internships', query: '机器学习实习' }).executions[0].query, '机器学习实习')
})

test('manual terms replace category vocabulary without replacing keywords or native location', () => {
  const [google, linkedin, indeed] = plan({
    categoryId: 'internships', query: 'software', searchLanguage: 'pt', localizedTerms: 'Programa de estágio',
    filters: { country: 'Portugal', city: 'Lisboa', workType: 'Remote' }
  }).executions
  assert.equal(google.query, 'software Programa de estágio Lisboa Portugal Remoto')
  assert.equal(google.termSource, 'Manually edited')
  assert.equal(google.categoryTerms, 'Programa de estágio')
  assert.equal(new URL(linkedin.destination).searchParams.get('location'), 'Lisboa, Portugal')
  assert.equal(new URL(linkedin.destination).searchParams.get('keywords'), 'software Programa de estágio')
  assert.equal(indeed.destination, 'https://www.indeed.com/worldwide')
})

test('recognizes priority regions, respects explicit countries and ranks city and language matches', () => {
  const regions = {
    '中国': 'CN', Netherlands: 'NL', Portugal: 'PT', Deutschland: 'DE', USA: 'US',
    UK: 'GB', France: 'FR', España: 'ES', '日本': 'JP', '대한민국': 'KR'
  }
  for (const [name, id] of Object.entries(regions)) assert.equal(resolvePlatformRegion(name), id)
  assert.equal(resolvePlatformRegion('Canada', '', 'Shanghai'), '')
  assert.equal(resolvePlatformRegion('', '', '東京'), 'JP')
  const fromCity = plan({ categoryId: 'jobs', filters: { city: '上海' }, searchLanguage: 'zh' })
  assert.equal(fromCity.recommendedPlatforms[0], 'boss-zhipin')
  assert.equal(fromCity.executions[0].targetCountry, 'China (inferred)')
  const worldwide = plan({ categoryId: 'jobs', query: 'engineer', filters: { worldwide: 'true' } })
  assert.equal(worldwide.executions[0].targetCountry, 'Worldwide')
  assert.equal(worldwide.executions[2].method, 'website')
  assert.equal(plan({ categoryId: 'jobs', filters: { country: 'France' } }).recommendedPlatforms[0], 'eures')
  assert.notEqual(plan({ categoryId: 'jobs', filters: { country: 'UK' } }).recommendedPlatforms[0], 'eures')
  assert.equal(plan({ categoryId: 'jobs', platforms: [] }, { platforms: ['glassdoor'] }).recommendedPlatforms[0], 'glassdoor')
})

test('older saved records remain readable, malformed values are dropped and explicit URL criteria win', () => {
  const oldCriteria = { query: 'old', categoryId: 'jobs', filters: {}, platforms: [] }
  const storage = { getItem: key => key === searchStorageKey() ? JSON.stringify({
    saved: [{ id: 'old', timestamp: 1, name: 'Old', criteria: oldCriteria }, {
      id: 'new', timestamp: 2, name: 'New', criteria: { ...oldCriteria, searchLanguage: 'ja', localizedTerms: '  求人  ' }
    }]
  }) : null }
  const { saved } = readSearchData(storage).data
  assert.deepEqual(saved[1].criteria, oldCriteria)
  assert.equal(saved[0].criteria.localizedTerms, '求人')
  assert.equal(saved[0].criteria.searchLanguage, 'ja')
  assert.deepEqual(cleanSearchCriteria({ ...oldCriteria, searchLanguage: ['zh'], localizedTerms: '\u0000' }), oldCriteria)
  assert.equal(normalizeSearchLanguage('__proto__'), 'original')
  const preferences = cleanSearchPreferences({ searchLanguage: 'pt' })
  assert.equal(withSearchDefaults(new URLSearchParams(), preferences).get('searchLanguage'), 'pt')
  const explicit = new URLSearchParams('q=vacancies&searchLanguage=original')
  assert.equal(withSearchDefaults(explicit, preferences), explicit)
  assert.deepEqual(parseSearchAdaptation(new URLSearchParams('searchLanguage=ja&searchLanguage=ko')), {
    searchLanguage: 'original', localizedTerms: ''
  })
})
