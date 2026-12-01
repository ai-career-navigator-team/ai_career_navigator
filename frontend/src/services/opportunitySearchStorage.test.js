import assert from 'node:assert/strict'
import test from 'node:test'
import {
  addRecentSearch, cleanSearchCriteria, cleanSearchPreferences, emptySearchData, readSearchData,
  searchStorageKey, withSearchDefaults, writeSearchData
} from './opportunitySearchStorage.js'
import { parseExploreCriteria } from './opportunityExploreCriteria.js'

function memoryStorage() {
  const items = new Map()
  return {
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, value)
  }
}

const criteria = cleanSearchCriteria({
  query: ' data   science ',
  categoryId: 'jobs',
  filters: { country: ' China ', city: 'Shanghai', workType: 'Remote', funding: 'Fully funded' },
  platforms: ['linkedin', 'indeed', 'unknown']
})

test('normalizes search records, while history is bounded, opt-in by setting, and deduplicated consecutively', () => {
  assert.deepEqual(criteria, {
    query: 'data science', categoryId: 'jobs',
    filters: { country: 'China', city: 'Shanghai', workType: 'Remote' },
    platforms: ['linkedin', 'indeed']
  })
  const empty = emptySearchData()
  const first = addRecentSearch(empty, criteria, 'first', 1)
  assert.equal(addRecentSearch(first, { ...criteria, platforms: ['indeed', 'linkedin'] }, 'same', 2), first)
  const paused = { ...first, recording: false }
  assert.equal(addRecentSearch(paused, { ...criteria, query: 'different' }, 'paused', 3), paused)
  let data = first
  for (let i = 2; i < 55; i += 1) data = addRecentSearch(data, { ...criteria, query: `search ${i}` }, String(i), i)
  assert.equal(data.history.length, 50)
  assert.equal(data.history[0].timestamp, 54)
  assert.equal(addRecentSearch(data, criteria, 'first-again', 55).history[0].id, 'first-again')
})

test('storage namespaces isolate users, preserve saved searches independently, and migrate only anonymous platform selections', () => {
  const storage = memoryStorage()
  storage.setItem('opportunity-hub.platform-selections', '["linkedin"]')
  assert.deepEqual(readSearchData(storage).data.platforms, ['linkedin'])
  assert.equal(readSearchData(storage, 'alice').data.platforms, null)
  const saved = [{ id: 'one', name: 'Remote jobs', criteria, timestamp: 42 }]
  const data = addRecentSearch({ ...emptySearchData(), saved }, criteria, 'recent', 43)
  assert.equal(writeSearchData(storage, 'alice', data), true)
  assert.deepEqual(readSearchData(storage, 'alice').data.saved, saved)
  assert.deepEqual(readSearchData(storage, 'bob').data.saved, [])
  assert.deepEqual(readSearchData(storage).data.history, [])
  writeSearchData(storage, 'alice', { ...data, history: [] })
  assert.deepEqual(readSearchData(storage, 'alice').data.saved, saved)
})

test('recovers from malformed records, invalid JSON, and unavailable browser storage', () => {
  const storage = memoryStorage()
  storage.setItem(searchStorageKey(), 'malformed')
  assert.deepEqual(readSearchData(storage).data, emptySearchData())
  storage.setItem(searchStorageKey(), JSON.stringify({
    history: [{ id: 'bad', timestamp: -1, criteria }, { id: 'bad-type', timestamp: 5, criteria: { query: 123 } }],
    saved: [{ id: 'bad-name', name: '\u0000', timestamp: 4, criteria }],
    preferences: { workTypes: ['Remote', 'invalid'], platforms: ['unlisted'] }
  }))
  const { data } = readSearchData(storage)
  assert.deepEqual(data.history, [])
  assert.deepEqual(data.saved, [])
  assert.deepEqual(data.preferences.workTypes, ['Remote'])
  assert.deepEqual(data.preferences.platforms, [])
  assert.equal(readSearchData(null).available, false)
  assert.equal(writeSearchData(null, '', data), false)
})

test('fresh visits use compatible defaults, and explicit search criteria or an explicit reset take precedence', () => {
  const preferences = cleanSearchPreferences({
    categories: ['jobs', 'invalid'], countries: [' China ', 'China', 'Japan'],
    cities: ['Shanghai'], workTypes: ['Remote'], fundingTypes: ['Fully funded']
  })
  assert.deepEqual(preferences.countries, ['China', 'Japan'])
  const defaults = parseExploreCriteria(withSearchDefaults(new URLSearchParams(), preferences))
  assert.equal(defaults.categoryId, 'jobs')
  assert.deepEqual(defaults.filters, { country: 'China', city: 'Shanghai', workType: 'Remote' })
  for (const raw of ['category=scholarships&country=Japan', 'q=design', 'defaults=off']) {
    const explicit = new URLSearchParams(raw)
    assert.equal(withSearchDefaults(explicit, preferences), explicit)
  }
})
