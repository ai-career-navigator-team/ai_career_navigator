import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createCareerMatchRequest,
  CareerMatchApiError,
  getCareerMatchErrorFromStatus
} from './careerMatchApiContract.js'

import {
  normalizeCareerMatchResponse,
  normalizeCompatibilityScore
} from './careerMatchDataModel.js'

import {
  createMatchHistorySnapshot
} from './careerMatchHistoryModel.js'

import {
  getCareerMatchStats,
  filterAndSortMatches
} from './careerMatchUtils.js'

function fixture() {
  return {
    schemaVersion: 1,
    source: 'connected',
    id: 'test-generation',
    generatedAt: '2026-12-07T10:00:00Z',
    profileComplete: true,
    careerTestCompleted: true,
    skillsAvailable: false,
    matches: [{
      id: 'ai-engineer',
      name: 'AI Engineer',
      category: 'Technology',
      description: 'Test fixture only',
      compatibilityPercent: 92,
      keywords: ['AI', 'Python'],
      icon: 'bot',
      matchBreakdown: {
        skills: 90,
        personality: 85,
        interests: 95,
        careerGoals: 98
      }
    }]
  }
}

test('list request uses versioned minimal contract', () => {
  assert.deepEqual(createCareerMatchRequest('list'), {
    schemaVersion: 1,
    operation: 'list'
  })
})

test('recalculation request is supported', () => {
  assert.equal(
    createCareerMatchRequest('recalculate').operation,
    'recalculate'
  )
})

test('unknown request operation is rejected', () => {
  assert.throws(
    () => createCareerMatchRequest('unknown'),
    { code: 'INVALID_REQUEST' }
  )
})

test('request excludes personal profile information', () => {
  const request = createCareerMatchRequest('list')
  assert.deepEqual(Object.keys(request).sort(), [
    'operation', 'schemaVersion'
  ])
})

test('connected response is normalized', () => {
  const result = normalizeCareerMatchResponse(fixture())
  assert.equal(result.source, 'connected')
  assert.equal(result.matches[0].compatibilityPercent, 92)
  assert.equal(result.matches[0].demoCompatibilityPercent, 92)
})

test('legacy frontend statistics remain compatible', () => {
  const result = normalizeCareerMatchResponse(fixture())
  const stats = getCareerMatchStats(result.matches, [])
  assert.equal(stats.averageCompatibility, 92)
  assert.equal(stats.strongMatches, 1)
})

test('existing search works with normalized careers', () => {
  const result = normalizeCareerMatchResponse(fixture())
  const matches = filterAndSortMatches(result.matches, {
    search: 'Python',
    category: 'all',
    matchLevel: 'all',
    sort: 'highest'
  })
  assert.equal(matches.length, 1)
})

test('connected response supports history snapshots', () => {
  const result = normalizeCareerMatchResponse(fixture())
  const snapshot = createMatchHistorySnapshot(result)
  assert.equal(snapshot.averageCompatibility, 92)
  assert.equal(snapshot.matches[0].matchBreakdown.skills, 90)
})

test('normalization does not mutate source data', () => {
  const input = fixture()
  const result = normalizeCareerMatchResponse(input)
  result.matches[0].keywords.push('New')
  assert.equal(input.matches[0].keywords.length, 2)
})

test('invalid scores remain unavailable', () => {
  for (const score of [
    -1, 101, NaN, Infinity, '90', undefined, null
  ]) {
    assert.equal(normalizeCompatibilityScore(score), null)
  }
})

test('valid boundary and decimal scores are preserved', () => {
  for (const score of [0, 49.5, 84.9, 100]) {
    assert.equal(normalizeCompatibilityScore(score), score)
  }
})

test('connected results cannot use legacy demo scores', () => {
  const input = fixture()
  delete input.matches[0].compatibilityPercent
  input.matches[0].demoCompatibilityPercent = 99

  const result = normalizeCareerMatchResponse(input)
  assert.equal(result.matches[0].compatibilityPercent, null)
})

test('demonstration data remains explicitly labeled', () => {
  const input = fixture()
  input.source = 'demonstration'
  input.matches[0].demoCompatibilityPercent = 75

  const result = normalizeCareerMatchResponse(input)

  assert.equal(result.source, 'demonstration')
  assert.equal(result.matches[0].compatibilityPercent, 75)
  assert.equal(result.matches[0].matchBreakdown.skills, null)
  assert.equal(result.id, undefined)
  assert.throws(() => createMatchHistorySnapshot(result))
})

test('unsupported contract versions are rejected', () => {
  assert.throws(
    () => normalizeCareerMatchResponse({
      ...fixture(), schemaVersion: 2
    }),
    { code: 'INVALID_RESPONSE' }
  )
})

test('unknown response sources are rejected', () => {
  assert.throws(
    () => normalizeCareerMatchResponse({
      ...fixture(), source: 'unknown'
    }),
    { code: 'INVALID_RESPONSE' }
  )
})

test('malformed responses are rejected', () => {
  for (const value of [null, [], {}, 'invalid']) {
    assert.throws(
      () => normalizeCareerMatchResponse(value),
      { code: 'INVALID_RESPONSE' }
    )
  }
})

test('duplicate career IDs are rejected', () => {
  const input = fixture()
  input.matches.push({ ...input.matches[0] })

  assert.throws(
    () => normalizeCareerMatchResponse(input),
    { code: 'INVALID_RESPONSE' }
  )
})

test('required career fields are validated', () => {
  for (const key of ['id', 'name', 'category']) {
    const input = fixture()
    input.matches[0][key] = ''

    assert.throws(
      () => normalizeCareerMatchResponse(input),
      { code: 'INVALID_RESPONSE' }
    )
  }
})

test('optional fields are safely normalized', () => {
  const input = fixture()
  input.matches[0].keywords = ['AI', ' AI ', null, 12, '']
  input.matches[0].description = null
  input.matches[0].icon = 'constructor'

  const career = normalizeCareerMatchResponse(input).matches[0]

  assert.deepEqual(career.keywords, ['AI'])
  assert.equal(career.description, '')
  assert.equal(career.icon, 'briefcase')
})

test('missing breakdown values remain unavailable', () => {
  const input = fixture()
  input.matches[0].matchBreakdown = { skills: 105 }

  const career = normalizeCareerMatchResponse(input).matches[0]

  assert.deepEqual(career.matchBreakdown, {
    skills: null,
    personality: null,
    interests: null,
    careerGoals: null
  })
})

test('connected generation requires valid metadata', () => {
  for (const changes of [
    { id: '' },
    { generatedAt: 'invalid' }
  ]) {
    assert.throws(
      () => normalizeCareerMatchResponse({
        ...fixture(), ...changes
      }),
      { code: 'INVALID_RESPONSE' }
    )
  }
})

test('generation date is normalized to ISO format', () => {
  const result = normalizeCareerMatchResponse(fixture())
  assert.equal(result.generatedAt, '2026-12-07T10:00:00.000Z')
})

test('empty connected results are supported', () => {
  const result = normalizeCareerMatchResponse({
    ...fixture(), matches: []
  })
  assert.deepEqual(result.matches, [])
})

test('unknown readiness is not invented', () => {
  const input = fixture()
  input.skillsAvailable = 'yes'

  const result = normalizeCareerMatchResponse(input)
  assert.equal(result.skillsAvailable, undefined)
})

test('HTTP errors map to safe messages and retry policies', () => {
  const cases = [
    [400, 'INVALID_REQUEST', false],
    [401, 'UNAUTHORIZED', false],
    [403, 'FORBIDDEN', false],
    [408, 'TIMEOUT', true],
    [429, 'RATE_LIMITED', true],
    [503, 'SERVER_ERROR', true]
  ]

  for (const [status, code, retryable] of cases) {
    const error = getCareerMatchErrorFromStatus(status)
    assert.equal(error.code, code)
    assert.equal(error.retryable, retryable)
  }
})

test('unknown errors do not expose arbitrary server messages', () => {
  const error = new CareerMatchApiError('constructor')
  assert.equal(error.code, 'UNKNOWN')
  assert.equal(error.retryable, false)
})
