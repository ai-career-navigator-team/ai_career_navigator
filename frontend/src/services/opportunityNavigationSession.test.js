import assert from 'node:assert/strict'
import test from 'node:test'
import { createExternalSearchPlan, searchPlanSignature } from './opportunityExternalSearch.js'
import { openValidatedPlatform } from './opportunityExternalNavigation.js'
import {
  cleanNavigationSessions, filterNavigationExecutions, navigationCounts,
  orderedSearchExecutions, updateNavigationSession
} from './opportunityNavigationSession.js'
import { emptySearchData, readSearchData, searchStorageKey } from './opportunitySearchStorage.js'

const { plan } = createExternalSearchPlan({
  query: 'development', categoryId: 'internships', filters: { country: 'China' },
  platforms: ['indeed', 'google', 'boss-zhipin']
})
const byId = id => plan.executions.find(execution => execution.platformId === id)

test('navigation keeps recommendation order and separates accepted openings from review marks', () => {
  const ordered = orderedSearchExecutions(plan)
  assert.equal(ordered[0].platformId, 'boss-zhipin')
  const status = { google: { openedAt: 123, reviewed: false }, indeed: { openedAt: null, reviewed: true } }
  assert.deepEqual(navigationCounts(ordered, status), { total: 3, opened: 1, reviewed: 1, pending: 1, handled: 2 })
  const ids = filter => filterNavigationExecutions(ordered, status, filter).map(item => item.platformId)
  assert.deepEqual(ids('pending'), ['boss-zhipin'])
  assert.deepEqual(ids('opened'), ['google'])
  assert.deepEqual(ids('reviewed'), ['indeed'])
  assert.deepEqual(ids('dynamic'), ['google'])
  assert.deepEqual(new Set(ids('website')), new Set(['boss-zhipin', 'indeed']))
})

test('persists only bounded valid status and isolates language and selection changes', () => {
  const signature = searchPlanSignature(plan.request)
  const status = { google: { openedAt: 123, reviewed: true } }
  const entries = updateNavigationSession([], signature, status)
  const other = searchPlanSignature({ ...plan.request, searchLanguage: 'pt' })
  const changedSelection = searchPlanSignature({ ...plan.request, platforms: ['google'] })
  assert.notEqual(other, signature)
  assert.notEqual(changedSelection, signature)
  assert.deepEqual(updateNavigationSession(entries, signature, {}), [])
  assert.deepEqual(updateNavigationSession(entries, other, {}), entries)
  const invalid = { signature: 'bad', status: { google: { openedAt: 'yesterday', reviewed: 'true' }, unknown: status.google } }
  assert.deepEqual(cleanNavigationSessions([invalid, ...entries, ...entries], ['google']), entries)
  const storage = { getItem: key => key === searchStorageKey() ? JSON.stringify({ ...emptySearchData(), navigation: entries }) : null }
  assert.deepEqual(readSearchData(storage).data.navigation, entries)
  assert.equal(readSearchData(storage, 'other-account').data.navigation, undefined)
})

test('only a validated destination opens a tab and the opener is removed before dispatch', () => {
  let calls = 0
  const link = { click() {
    assert.equal(tab.opener, null)
    assert.equal(this.rel, 'noreferrer noopener')
    assert.equal(this.target, '_self')
    assert.equal(this.href, byId('google').destination)
    calls += 1
  } }
  const tab = { opener: {}, document: { createElement: () => link, body: { append() {} } } }
  const accepted = openValidatedPlatform(byId('google'), () => tab)
  assert.equal(accepted.result, 'accepted')
  assert.ok(accepted.openedAt > 0)
  assert.equal(calls, 1)
  assert.equal(openValidatedPlatform(byId('google'), () => null).result, 'blocked')
  assert.equal(openValidatedPlatform(byId('google'), () => ({ closed: true })).result, 'blocked')
  assert.equal(openValidatedPlatform({ ...byId('google'), destination: 'https://unknown.invalid/' }, () => assert.fail('Opened unsafe URL')).result, 'invalid')
  assert.equal(calls, 1)
})

test('opening fails closed when the browser does not clear the opener or cannot close the blank tab', () => {
  let inspected = false
  const tab = {
    get opener() { return {} },
    set opener(value) {},
    get document() { inspected = true; return {} },
    close() { throw new Error('Access revoked') }
  }
  assert.deepEqual(openValidatedPlatform(byId('google'), () => tab), { result: 'blocked' })
  assert.equal(inspected, false)
})

test('drops malformed session signatures and statuses for platforms outside the session', () => {
  const signature = searchPlanSignature(plan.request)
  const status = { google: { openedAt: 123, reviewed: true }, linkedin: { openedAt: 123, reviewed: true } }
  assert.deepEqual(cleanNavigationSessions([
    { signature: 'malformed', status },
    { signature, status }
  ], ['google', 'linkedin']), [{ signature, status: { google: status.google } }])
})
