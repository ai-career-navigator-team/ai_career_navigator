import assert from 'node:assert/strict'
import test from 'node:test'
import { EXPLORE_CATEGORY_DISCOVERY } from './opportunityExploreCriteria.js'
import {
  findOpportunityPlatforms, getPlatformLink, OPPORTUNITY_PLATFORMS, parsePlatformSelections,
  PLATFORM_REGIONS, resolvePlatformRegion
} from './opportunityPlatforms.js'

test('every opportunity category has a dedicated official destination and valid directory metadata', () => {
  const ids = new Set()
  for (const platform of OPPORTUNITY_PLATFORMS) {
    assert.ok(!ids.has(platform.id))
    ids.add(platform.id)
    const url = new URL(platform.website)
    assert.equal(url.protocol, 'https:')
    assert.equal(url.username + url.password, '')
    assert.ok(!url.searchParams.has('q'))
    assert.ok(platform.icon && platform.languages.length && platform.capabilities.length)
    assert.ok(platform.regions.every(id => Object.hasOwn(PLATFORM_REGIONS, id)))
    assert.ok(platform.categories.every(id => Object.hasOwn(EXPLORE_CATEGORY_DISCOVERY, id)))
  }
  for (const category of Object.keys(EXPLORE_CATEGORY_DISCOVERY)) {
    assert.ok(findOpportunityPlatforms({ category }).some(platform => platform.navigation === 'website'))
  }
  assert.ok(findOpportunityPlatforms({ category: 'summer-winter-schools' }).some(({ id }) => id === 'vienna-schools'))
  assert.ok(findOpportunityPlatforms({ category: 'competitions-hackathons' }).some(({ id }) => id === 'devpost'))
})

test('recommendations rank country and regional providers ahead of global sites', () => {
  assert.equal(resolvePlatformRegion('中国'), 'CN')
  assert.equal(resolvePlatformRegion('', 'the Netherlands'), 'NL')
  assert.equal(resolvePlatformRegion('France'), 'FR')
  assert.equal(resolvePlatformRegion('United States'), 'US')
  const recommendations = location => findOpportunityPlatforms({ category: 'jobs', location, recommended: true })
  assert.equal(recommendations('CN')[0].id, 'boss-zhipin')
  assert.equal(recommendations('NL')[0].id, 'nationale-vacaturebank')
  assert.equal(recommendations('FR')[0].id, 'eures')
  assert.equal(recommendations('US')[0].id, 'handshake')
})

test('directory filters intersect name, category and region', () => {
  assert.deepEqual(
    findOpportunityPlatforms({ region: 'CN', category: 'internships', name: '实习' }).map(({ id }) => id),
    ['shixiseng']
  )
  assert.ok(findOpportunityPlatforms({ region: 'europe', name: 'STEPSTONE' }).some(({ id }) => id === 'stepstone'))
  assert.equal(findOpportunityPlatforms({ region: 'US', category: 'winter-schools' }).length, 0)
})

test('only keyword-search links forward text and stored selections are validated', () => {
  const google = OPPORTUNITY_PLATFORMS.find(({ id }) => id === 'google')
  const linkedin = OPPORTUNITY_PLATFORMS.find(({ id }) => id === 'linkedin')
  const searchUrl = new URL(getPlatformLink(google, 'jobs', 'R&D engineer &source=untrusted'))
  assert.equal(searchUrl.origin, google.website.slice(0, -1))
  assert.deepEqual([...searchUrl.searchParams], [['q', 'jobs R&D engineer &source=untrusted']])
  assert.equal(getPlatformLink(linkedin, 'jobs', 'R&D engineer'), linkedin.website)
  assert.deepEqual(parsePlatformSelections('["linkedin",null,"unknown","google","linkedin"]'), ['linkedin', 'google'])
  assert.deepEqual(parsePlatformSelections('malformed'), [])
})
