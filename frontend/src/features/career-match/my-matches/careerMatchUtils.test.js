import assert from 'node:assert/strict'
import test from 'node:test'
import { DEMO_CAREERS } from './mockCareerData.js'
import {
  filterAndSortMatches,
  getCareerMatchStats,
  getMatchLevel,
  getMatchLevelLabel
} from './careerMatchUtils.js'
import {
  getSavedCareerStorageKey,
  savedCareerRepository
} from './savedCareerRepository.js'

test('demo careers have stable unique IDs and explicit unavailable scores', () => {
  const ids = DEMO_CAREERS.map(career => career.id)
  const unavailable = DEMO_CAREERS.find(
    career => career.demoCompatibilityPercent === null
  )

  assert.ok(DEMO_CAREERS.length >= 24)
  assert.equal(new Set(ids).size, ids.length)
  assert.ok(unavailable)
  assert.equal(getMatchLevel(unavailable.demoCompatibilityPercent), null)
  assert.equal(
    getMatchLevelLabel(unavailable.demoCompatibilityPercent),
    'Compatibility unavailable'
  )
})

test('match levels include all classification boundaries', () => {
  assert.equal(getMatchLevel(85)?.value, 'strong')
  assert.equal(getMatchLevel(100)?.value, 'strong')
  assert.equal(getMatchLevel(84)?.value, 'good')
  assert.equal(getMatchLevel(70)?.value, 'good')
  assert.equal(getMatchLevel(69)?.value, 'moderate')
  assert.equal(getMatchLevel(50)?.value, 'moderate')
  assert.equal(getMatchLevel(49)?.value, 'low')
  assert.equal(getMatchLevel(0)?.value, 'low')
  assert.equal(getMatchLevel(-1), null)
  assert.equal(getMatchLevel(101), null)
})

test('search covers career title, category, and keywords', () => {
  const find = search => filterAndSortMatches(DEMO_CAREERS, {
    search,
    category: 'all',
    matchLevel: 'all',
    sort: 'alphabetical'
  })

  assert.ok(find('AI Product Manager').some(career => career.id === 'ai-product-manager'))
  assert.ok(find('Design & Architecture').some(career => career.id === 'architect'))
  assert.ok(find('incident response').some(career => career.id === 'cybersecurity-analyst'))
})

test('combined category and match-level filters preserve unavailable scores', () => {
  const filtered = filterAndSortMatches(DEMO_CAREERS, {
    search: '',
    category: 'AI & Data',
    matchLevel: 'strong',
    sort: 'highest'
  })

  assert.ok(filtered.length > 0)
  assert.ok(filtered.every(career =>
    career.category === 'AI & Data' &&
    getMatchLevel(career.demoCompatibilityPercent)?.value === 'strong'
  ))

  const unavailable = filterAndSortMatches(DEMO_CAREERS, {
    search: '',
    category: 'all',
    matchLevel: 'unavailable',
    sort: 'highest'
  })

  assert.deepEqual(unavailable.map(career => career.id), ['environmental-engineer'])
})

test('sorting supports both score directions and alphabetical order', () => {
  const sort = sortBy => filterAndSortMatches(DEMO_CAREERS, {
    search: '',
    category: 'all',
    matchLevel: 'all',
    sort: sortBy
  })

  assert.equal(sort('highest')[0].demoCompatibilityPercent, 94)
  assert.equal(sort('lowest')[0].demoCompatibilityPercent, 43)
  assert.equal(sort('highest').at(-1).demoCompatibilityPercent, null)
  assert.equal(sort('lowest').at(-1).demoCompatibilityPercent, null)
  assert.equal(sort('alphabetical')[0].name, 'AI Engineer')
})

test('summary stats are derived from supplied matches and saved IDs', () => {
  const matches = DEMO_CAREERS.slice(0, 3)
  const stats = getCareerMatchStats(matches, ['ai-engineer', 'ai-engineer'])

  assert.deepEqual(stats, {
    careerMatches: 3,
    strongMatches: 3,
    savedCareers: 1
  })
})

test('saved careers persist uniquely and are isolated by profile identity', () => {
  const values = new Map()
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value)
    }
  })

  try {
    const firstProfile = { email: 'alex@example.com', username: 'alex' }
    const secondProfile = { email: 'sam@example.com', username: 'sam' }

    assert.notEqual(
      getSavedCareerStorageKey(firstProfile),
      getSavedCareerStorageKey(secondProfile)
    )
    assert.deepEqual(savedCareerRepository.list(firstProfile), [])
    assert.deepEqual(
      savedCareerRepository.save(firstProfile, 'ai-engineer'),
      ['ai-engineer']
    )
    assert.deepEqual(
      savedCareerRepository.save(firstProfile, 'ai-engineer'),
      ['ai-engineer']
    )
    assert.deepEqual(savedCareerRepository.list(firstProfile), ['ai-engineer'])
    assert.deepEqual(savedCareerRepository.list(secondProfile), [])
    assert.deepEqual(
      savedCareerRepository.remove(firstProfile, 'ai-engineer'),
      []
    )
  } finally {
    if (previousStorage) {
      Object.defineProperty(globalThis, 'localStorage', previousStorage)
    } else {
      delete globalThis.localStorage
    }
  }
})
