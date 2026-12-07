import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createCareerMatchMockProvider
} from './careerMatchMockProvider.js'

import {
  createCareerMatchService,
  careerMatchService
} from './careerMatchService.js'

import {
  createMatchHistorySnapshot
} from './careerMatchHistoryModel.js'

import {
  CareerMatchApiError
} from './careerMatchApiContract.js'

import { DEMO_CAREERS } from './mockCareerData.js'

function mock(options = {}) {
  return createCareerMatchService(
    createCareerMatchMockProvider(options)
  )
}

function fixture() {
  return {
    schemaVersion: 1,
    source: 'connected',
    id: 'test-generation',
    generatedAt: '2026-12-07T10:00:00Z',
    matches: [{
      id: 'ai-engineer',
      name: 'AI Engineer',
      category: 'Technology',
      compatibilityPercent: 92,
      keywords: ['AI'],
      matchBreakdown: { skills: 90 }
    }]
  }
}

test('default service preserves demo catalog', async () => {
  const result = await careerMatchService.listMatches()
  assert.equal(result.source, 'demonstration')
  assert.equal(result.schemaVersion, 1)
  assert.deepEqual(
    result.matches.map(career => career.id),
    DEMO_CAREERS.map(career => career.id)
  )
})

test('default service preserves demo scores', async () => {
  const result = await careerMatchService.listMatches()
  assert.deepEqual(
    result.matches.map(career => career.demoCompatibilityPercent),
    DEMO_CAREERS.map(career => career.demoCompatibilityPercent ?? null)
  )
})

test('profile readiness uses local information', async () => {
  const result = await mock().listMatches({
    profile: {
      currentStatus: 'Student',
      careerGoal: 'AI Engineer'
    }
  })
  assert.equal(result.profileComplete, true)
  assert.equal(result.skillsAvailable, false)
  assert.equal(result.careerTestCompleted, false)
})

test('incomplete profile remains incomplete', async () => {
  const result = await mock().listMatches({
    profile: { currentStatus: 'Student' }
  })
  assert.equal(result.profileComplete, false)
})

test('demo recalculation cannot generate personal results', async () => {
  await assert.rejects(
    () => mock().recalculateMatches(),
    { code: 'UNAVAILABLE' }
  )
})

test('mock results cannot enter personal history', async () => {
  const result = await mock().listMatches()
  assert.throws(() => createMatchHistorySnapshot(result))
})

test('empty scenario returns valid empty results', async () => {
  const result = await mock({ scenario: 'empty' }).listMatches()
  assert.deepEqual(result.matches, [])
  assert.equal(result.source, 'demonstration')
})

test('slow scenario simulates controlled delay', async () => {
  const delays = []
  await mock({
    scenario: 'slow',
    wait: async value => { delays.push(value) }
  }).listMatches()
  assert.deepEqual(delays, [1500])
})

test('custom delay is supported', async () => {
  const delays = []
  await mock({
    delayMs: 200,
    wait: async value => { delays.push(value) }
  }).listMatches()
  assert.deepEqual(delays, [200])
})

for (const [scenario, code] of [
  ['network-error', 'NETWORK_ERROR'],
  ['server-error', 'SERVER_ERROR'],
  ['timeout', 'TIMEOUT'],
  ['unauthorized', 'UNAUTHORIZED'],
  ['invalid-response', 'INVALID_RESPONSE']
]) {
  test(`${scenario} returns a safe error`, async () => {
    await assert.rejects(
      () => mock({ scenario }).listMatches(),
      { code }
    )
  })
}

test('invalid mock configuration is rejected', () => {
  assert.throws(
    () => mock({ scenario: 'unknown' }),
    { code: 'INVALID_REQUEST' }
  )
  assert.throws(
    () => mock({ delayMs: -1 }),
    { code: 'INVALID_REQUEST' }
  )
})

test('mock results are independent between requests', async () => {
  const service = mock()
  const first = await service.listMatches()
  first.matches[0].name = 'Modified'
  const second = await service.listMatches()
  assert.equal(second.matches[0].name, DEMO_CAREERS[0].name)
})

test('mock provider cannot return connected results', async () => {
  const service = createCareerMatchService({
    mode: 'mock',
    execute: async () => fixture()
  })
  await assert.rejects(
    () => service.listMatches(),
    { code: 'INVALID_RESPONSE' }
  )
})

test('remote provider supports normalized results', async () => {
  const service = createCareerMatchService({
    mode: 'remote',
    execute: async () => fixture()
  })
  const result = await service.listMatches()
  assert.equal(result.source, 'connected')
  assert.equal(result.matches[0].compatibilityPercent, 92)
  assert.equal(result.matches[0].demoCompatibilityPercent, 92)
})

test('remote recalculation supports generation metadata', async () => {
  const service = createCareerMatchService({
    mode: 'remote',
    execute: async request => {
      assert.equal(request.operation, 'recalculate')
      return fixture()
    }
  })
  const result = await service.recalculateMatches()
  assert.equal(result.id, 'test-generation')
  assert.equal(result.generatedAt, '2026-12-07T10:00:00.000Z')
})

test('remote provider cannot silently fall back to demo', async () => {
  const service = createCareerMatchService({
    mode: 'remote',
    execute: async () => ({
      schemaVersion: 1,
      source: 'demonstration',
      matches: []
    })
  })
  await assert.rejects(
    () => service.listMatches(),
    { code: 'INVALID_RESPONSE' }
  )
})

test('remote request excludes personal information', async () => {
  const service = createCareerMatchService({
    mode: 'remote',
    execute: async (...args) => {
      assert.equal(args.length, 1)
      assert.deepEqual(args[0], {
        schemaVersion: 1,
        operation: 'list'
      })
      return fixture()
    }
  })
  await service.listMatches({
    profile: {
      email: 'private@example.test',
      username: 'private-user'
    }
  })
})

test('unexpected errors hide internal details', async () => {
  const service = createCareerMatchService({
    mode: 'remote',
    execute: async () => {
      throw new Error('Private server details')
    }
  })
  await assert.rejects(
    () => service.listMatches(),
    {
      code: 'UNKNOWN',
      message: 'An unexpected Career Match error occurred.'
    }
  )
})

test('known API errors retain safe codes', async () => {
  const service = createCareerMatchService({
    mode: 'remote',
    execute: async () => {
      throw new CareerMatchApiError('TIMEOUT')
    }
  })
  await assert.rejects(
    () => service.listMatches(),
    { code: 'TIMEOUT', retryable: true }
  )
})

test('invalid providers are rejected', () => {
  for (const provider of [
    null,
    {},
    { mode: 'unknown', execute() {} },
    { mode: 'remote' }
  ]) {
    assert.throws(
      () => createCareerMatchService(provider),
      { code: 'INVALID_REQUEST' }
    )
  }
})
