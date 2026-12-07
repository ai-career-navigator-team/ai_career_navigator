import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createMatchHistorySnapshot
} from './careerMatchHistoryModel.js'

import {
  careerMatchHistoryRepository,
  getMatchHistoryStorageKey
} from './careerMatchHistoryRepository.js'

function fixture(overrides = {}) {
  return {
    id: 'test-generation-1',
    generatedAt: '2026-12-07T10:00:00.000Z',
    source: 'connected',
    matches: [
      {
        id: 'ai-engineer',
        name: 'AI Engineer',
        category: 'Technology',
        description: 'Test career',
        keywords: ['AI', 'Python'],
        demoCompatibilityPercent: 92,
        matchBreakdown: {
          skills: 90,
          personality: 85,
          interests: 95,
          careerGoals: 98
        }
      },
      {
        id: 'designer',
        name: 'Product Designer',
        demoCompatibilityPercent: 80
      }
    ],
    ...overrides
  }
}

function withStorage(run) {
  const previous = Object.getOwnPropertyDescriptor(
    globalThis, 'localStorage'
  )
  const data = new Map()

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, String(value)),
      removeItem: key => data.delete(key)
    }
  })

  try {
    run()
  } finally {
    if (previous) {
      Object.defineProperty(globalThis, 'localStorage', previous)
    } else {
      delete globalThis.localStorage
    }
  }
}

const profileA = { email: 'test-a@example.com' }
const profileB = { email: 'test-b@example.com' }

test('history snapshot calculates accurate statistics', () => {
  const snapshot = createMatchHistorySnapshot(fixture())

  assert.equal(snapshot.totalMatches, 2)
  assert.equal(snapshot.strongMatches, 1)
  assert.equal(snapshot.averageCompatibility, 86)
  assert.equal(snapshot.bestMatch.name, 'AI Engineer')
  assert.equal(snapshot.bestMatch.compatibilityPercent, 92)
})

test('historical results are independent of original data', () => {
  const result = fixture()
  const snapshot = createMatchHistorySnapshot(result)

  result.matches[0].name = 'Changed'
  result.matches[0].demoCompatibilityPercent = 10
  result.matches[0].keywords.push('Changed')
  result.matches[0].matchBreakdown.skills = 0

  assert.equal(snapshot.matches[0].name, 'AI Engineer')
  assert.equal(snapshot.matches[0].demoCompatibilityPercent, 92)
  assert.deepEqual(snapshot.matches[0].keywords, ['AI', 'Python'])
  assert.equal(snapshot.matches[0].matchBreakdown.skills, 90)
})

test('demonstration results cannot become personal history', () => {
  assert.throws(() => createMatchHistorySnapshot(
    fixture({ source: 'demonstration' })
  ))
})

test('invalid identifiers and dates are rejected', () => {
  assert.throws(() => createMatchHistorySnapshot(
    fixture({ id: '' })
  ))
  assert.throws(() => createMatchHistorySnapshot(
    fixture({ generatedAt: 'invalid' })
  ))
})

test('duplicate career identifiers are rejected', () => {
  const result = fixture()
  result.matches.push(result.matches[0])

  assert.throws(() => createMatchHistorySnapshot(result))
})

test('invalid scores remain unavailable', () => {
  const result = fixture()
  result.matches[0].demoCompatibilityPercent = 101
  result.matches[1].demoCompatibilityPercent = -1
  result.matches[0].matchBreakdown.skills = 200

  const snapshot = createMatchHistorySnapshot(result)

  assert.equal(snapshot.bestMatch, null)
  assert.equal(snapshot.averageCompatibility, null)
  assert.equal(snapshot.matches[0].matchBreakdown.skills, null)
})

test('empty generations are handled correctly', () => {
  const snapshot = createMatchHistorySnapshot(
    fixture({ matches: [] })
  )

  assert.equal(snapshot.totalMatches, 0)
  assert.equal(snapshot.bestMatch, null)
  assert.equal(snapshot.averageCompatibility, null)
})

test('history persists and is isolated by profile', () => {
  withStorage(() => {
    careerMatchHistoryRepository.save(profileA, fixture())

    assert.equal(careerMatchHistoryRepository.list(profileA).length, 1)
    assert.deepEqual(careerMatchHistoryRepository.list(profileB), [])
  })
})

test('anonymous profiles cannot persist history', () => {
  withStorage(() => {
    assert.throws(() => careerMatchHistoryRepository.save({}, fixture()))
  })
})

test('history is ordered newest first', () => {
  withStorage(() => {
    careerMatchHistoryRepository.save(profileA, fixture())
    careerMatchHistoryRepository.save(profileA, fixture({
      id: 'test-generation-2',
      generatedAt: '2026-12-08T10:00:00.000Z'
    }))

    assert.equal(
      careerMatchHistoryRepository.list(profileA)[0].id,
      'test-generation-2'
    )
  })
})

test('repeated saves do not duplicate history', () => {
  withStorage(() => {
    careerMatchHistoryRepository.save(profileA, fixture())
    careerMatchHistoryRepository.save(profileA, fixture())

    assert.equal(careerMatchHistoryRepository.list(profileA).length, 1)
  })
})

test('conflicting generation identifiers cannot overwrite history', () => {
  withStorage(() => {
    careerMatchHistoryRepository.save(profileA, fixture())

    assert.throws(() => careerMatchHistoryRepository.save(
      profileA, fixture({ matches: [] })
    ))

    assert.equal(
      careerMatchHistoryRepository.list(profileA)[0].totalMatches,
      2
    )
  })
})

test('corrupted history is rejected without silent replacement', () => {
  withStorage(() => {
    const key = getMatchHistoryStorageKey(profileA)
    globalThis.localStorage.setItem(key, 'invalid-json')

    assert.throws(() => careerMatchHistoryRepository.list(profileA))
    assert.throws(() => careerMatchHistoryRepository.save(profileA, fixture()))
    assert.equal(globalThis.localStorage.getItem(key), 'invalid-json')
  })
})
