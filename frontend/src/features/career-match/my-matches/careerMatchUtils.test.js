import assert from 'node:assert/strict'
import test from 'node:test'
import { DEMO_CAREERS } from './mockCareerData.js'
import {
  filterAndSortMatches,
  getCareerMatchStats,
  getMatchLevel,
  getMatchLevelLabel,
  getProfileReadiness,
  getMatchScoreBreakdown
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

test('summary stats include the complete dataset and valid compatibility scores', () => {
  const matches = DEMO_CAREERS.slice(0, 3)
  const stats = getCareerMatchStats(matches, ['ai-engineer', 'ai-engineer'])

  assert.deepEqual(stats, {
    totalMatches: 3,
    strongMatches: 3,
    bestMatch: {
      id: 'ai-product-manager',
      name: 'AI Product Manager',
      compatibilityPercent: 92
    },
    averageCompatibility: 89,
    ratedMatches: 3,
    savedCareers: 1
  })
})

test('summary stats safely handle empty and invalid-score datasets', () => {
  assert.deepEqual(getCareerMatchStats([], []), {
    totalMatches: 0,
    strongMatches: 0,
    bestMatch: null,
    averageCompatibility: null,
    ratedMatches: 0,
    savedCareers: 0
  })

  const matches = [
    { id: 'valid-low', name: 'Valid Low', demoCompatibilityPercent: 84 },
    { id: 'valid-best', name: 'Valid Best', demoCompatibilityPercent: 94 },
    { id: 'unavailable', name: 'Unavailable', demoCompatibilityPercent: null },
    { id: 'too-high', name: 'Too High', demoCompatibilityPercent: 101 },
    { id: 'negative', name: 'Negative', demoCompatibilityPercent: -1 },
    { id: 'not-finite', name: 'Not Finite', demoCompatibilityPercent: NaN }
  ]

  assert.deepEqual(getCareerMatchStats(matches, ['valid-best']), {
    totalMatches: 6,
    strongMatches: 1,
    bestMatch: {
      id: 'valid-best',
      name: 'Valid Best',
      compatibilityPercent: 94
    },
    averageCompatibility: 89,
    ratedMatches: 2,
    savedCareers: 1
  })
})

test('profile readiness only reports supported fields and distinguishes unavailable integrations', () => {
  assert.deepEqual(getProfileReadiness(null), [])
  assert.deepEqual(getProfileReadiness({ profileComplete: null }), [])

  const demoReadiness = getProfileReadiness({
    source: 'demonstration',
    profileComplete: false,
    careerTestCompleted: false,
    skillsAvailable: false
  })

  assert.deepEqual(
    demoReadiness.map(({ key, status }) => [key, status]),
    [
      ['personal-profile', 'incomplete'],
      ['career-test', 'unavailable'],
      ['skills-profile', 'unavailable']
    ]
  )

  const connectedReadiness = getProfileReadiness({
    source: 'connected',
    careerTestCompleted: false,
    skillsAvailable: false
  })

  assert.deepEqual(
    connectedReadiness.map(({ key, status }) => [key, status]),
    [
      ['career-test', 'incomplete'],
      ['skills-profile', 'unavailable']
    ]
  )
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


test('decimal compatibility scores have valid match levels', () => {
  assert.equal(getMatchLevel(84.5)?.value, 'good')
  assert.equal(getMatchLevel(69.5)?.value, 'moderate')
  assert.equal(getMatchLevel(49.5)?.value, 'low')
  assert.equal(getMatchLevel(85.5)?.value, 'strong')
})

test('match breakdown does not invent demonstration scores', () => {
  const result = getMatchScoreBreakdown(DEMO_CAREERS[0], 'demonstration')

  assert.equal(result.length, 4)
  assert.ok(result.every(item => item.score === null))
})

test('match breakdown validates connected dimension scores', () => {
  const career = {
    matchBreakdown: {
      skills: 85.5,
      personality: 101,
      interests: -1,
      careerGoals: 0
    }
  }

  const result = getMatchScoreBreakdown(career, 'connected')

  assert.deepEqual(
    result.map(item => item.score),
    [85.5, null, null, 0]
  )

  assert.ok(
    getMatchScoreBreakdown(career, 'demonstration')
      .every(item => item.score === null)
  )
})

test('invalid compatibility scores sort after valid scores', () => {
  const careers = [101, -1, null, 85, 0].map((score, index) => ({
    id: String(index),
    name: String(index),
    category: 'Test',
    keywords: [],
    demoCompatibilityPercent: score
  }))

  for (const sort of ['highest', 'lowest']) {
    const result = filterAndSortMatches(careers, {
      search: '',
      category: 'all',
      matchLevel: 'all',
      sort
    })

    assert.ok(result.slice(0, 2).every(
      career => getMatchLevel(career.demoCompatibilityPercent)
    ))

    assert.ok(result.slice(2).every(
      career => getMatchLevel(career.demoCompatibilityPercent) === null
    ))
  }
})
