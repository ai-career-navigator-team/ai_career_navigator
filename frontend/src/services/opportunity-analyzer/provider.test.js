import test from 'node:test'
import assert from 'node:assert/strict'

import {
  ANALYSIS_ERROR,
  ANALYSIS_STATUS,
  SECTION_STATUS
} from './models.js'

import {
  createAnalyzerDraft
} from '../opportunityAnalyzerConfiguration.js'

import {
  buildAnalysisRequest
} from './request.js'

import {
  isAnalysisProvider,
  validateProviderCapabilities,
  getDefaultAnalysisProvider,
  getProviderCapabilities,
  checkProviderAvailability,
  getUnsupportedSections
} from './provider.js'

import {
  createTestAnalysisProvider
} from '../../../tests/fixtures/opportunity-analyzer/testProvider.js'

function makeRequest() {
  return buildAnalysisRequest({
    ...createAnalyzerDraft(),
    description:
      'We are looking for an AI intern with Python and machine learning experience.'
  }, {
    createId: () => 'provider-test-001',
    now: () => '2026-12-05T12:00:00.000Z'
  }).request
}

test('default provider satisfies the provider interface', () => {
  assert.equal(
    isAnalysisProvider(getDefaultAnalysisProvider()),
    true
  )
})

test('rejects invalid provider interfaces', () => {
  for (const provider of [null, {}, [], 'invalid']) {
    assert.equal(isAnalysisProvider(provider), false)
  }
})

test('production provider has no enabled capabilities', () => {
  const capabilities = getProviderCapabilities()

  assert.equal(capabilities.analysis, false)
  assert.equal(capabilities.urlExtraction, false)
  assert.equal(capabilities.personalization, false)
  assert.equal(capabilities.cancellation, false)
  assert.equal(capabilities.partialResults, false)
  assert.deepEqual(capabilities.supportedSections, [])
})

test('production provider reports unavailable', async () => {
  const result = await checkProviderAvailability()

  assert.equal(result.available, false)
})

test('production provider never returns synthetic analysis', async () => {
  const result = await getDefaultAnalysisProvider()
    .analyze(makeRequest())

  assert.equal(result.ok, false)
  assert.equal(result.result, null)

  assert.equal(
    result.error.code,
    ANALYSIS_ERROR.PROVIDER_UNAVAILABLE
  )
})

test('rejects invalid capability structures', () => {
  assert.equal(validateProviderCapabilities(null), false)
  assert.equal(validateProviderCapabilities({}), false)
})

test('rejects unknown supported sections', () => {
  const provider = createTestAnalysisProvider({
    supportedSections: ['unknown']
  })

  assert.equal(getProviderCapabilities(provider), null)
})

test('rejects duplicate supported sections', () => {
  const provider = createTestAnalysisProvider({
    supportedSections: ['overview', 'overview']
  })

  assert.equal(getProviderCapabilities(provider), null)
})

test('capability exceptions are handled safely', () => {
  const provider = {
    ...createTestAnalysisProvider(),
    getCapabilities() {
      throw new Error('Sensitive internal error')
    }
  }

  assert.equal(getProviderCapabilities(provider), null)
})

test('capability snapshots do not mutate provider state', () => {
  const provider = createTestAnalysisProvider()

  const first = getProviderCapabilities(provider)

  first.supportedSections.length = 0

  assert.equal(
    getProviderCapabilities(provider).supportedSections.length,
    8
  )
})

test('test provider is available when enabled', async () => {
  const provider = createTestAnalysisProvider()

  const result = await checkProviderAvailability(provider)

  assert.equal(result.available, true)
})

test('test provider can report unavailable', async () => {
  const provider = createTestAnalysisProvider({
    available: false
  })

  const result = await checkProviderAvailability(provider)

  assert.equal(result.available, false)
})

test('invalid availability responses are rejected', async () => {
  const provider = {
    ...createTestAnalysisProvider(),
    async checkAvailability() {
      return { available: 'yes' }
    }
  }

  const result = await checkProviderAvailability(provider)

  assert.equal(result.available, false)
})

test('availability errors do not expose internal details', async () => {
  const provider = {
    ...createTestAnalysisProvider(),
    async checkAvailability() {
      throw new Error('Private internal information')
    }
  }

  const result = await checkProviderAvailability(provider)

  assert.equal(result.available, false)
  assert.ok(!result.reason.includes('Private'))
})

test('identifies unsupported requested sections', () => {
  const provider = createTestAnalysisProvider({
    supportedSections: ['overview']
  })

  const unsupported = getUnsupportedSections(
    ['overview', 'requirements'],
    getProviderCapabilities(provider)
  )

  assert.deepEqual(unsupported, ['requirements'])
})

test('test provider returns a synthetic successful result', async () => {
  const provider = createTestAnalysisProvider()

  const result = await provider.analyze(makeRequest())

  assert.equal(result.ok, true)

  assert.equal(
    result.result.status,
    ANALYSIS_STATUS.COMPLETED
  )

  assert.equal(
    result.result.sections.overview.data.fields.summary[0].value,
    'Test fixture only.'
  )

  assert.equal(provider.getCallCount(), 1)
})

test('test provider supports partial results', async () => {
  const provider = createTestAnalysisProvider({
    scenario: 'partial'
  })

  const result = await provider.analyze(makeRequest())

  assert.equal(result.ok, true)

  assert.equal(
    result.result.status,
    ANALYSIS_STATUS.PARTIAL
  )

  assert.equal(
    result.result.sections.overview.status,
    SECTION_STATUS.AVAILABLE
  )

  assert.equal(
    result.result.sections.requirements.status,
    SECTION_STATUS.FAILED
  )
})

test('test provider supports failure scenarios', async () => {
  const provider = createTestAnalysisProvider({
    scenario: 'failure'
  })

  const result = await provider.analyze(makeRequest())

  assert.equal(result.ok, false)
  assert.equal(result.result, null)
  assert.equal(result.error.recoverable, true)
})

test('test provider supports malformed response scenarios', async () => {
  const provider = createTestAnalysisProvider({
    scenario: 'malformed'
  })

  const result = await provider.analyze(makeRequest())

  assert.equal(result.result.invalid, true)
})

test('test provider handles pre-cancelled requests', async () => {
  const provider = createTestAnalysisProvider()
  const controller = new AbortController()

  controller.abort()

  const result = await provider.analyze(makeRequest(), {
    signal: controller.signal
  })

  assert.equal(result.ok, false)

  assert.equal(
    result.error.code,
    ANALYSIS_ERROR.CANCELLED
  )
})

test('test provider supports controlled delayed cancellation', async () => {
  let release

  const gate = new Promise(resolve => {
    release = resolve
  })

  const provider = createTestAnalysisProvider({
    wait: () => gate
  })

  const controller = new AbortController()

  const pending = provider.analyze(makeRequest(), {
    signal: controller.signal
  })

  controller.abort()
  release()

  const result = await pending

  assert.equal(result.ok, false)

  assert.equal(
    result.error.code,
    ANALYSIS_ERROR.CANCELLED
  )
})

test('default provider remains unavailable after test execution', async () => {
  const testProvider = createTestAnalysisProvider()

  await testProvider.analyze(makeRequest())

  const provider = getDefaultAnalysisProvider()

  assert.equal(provider.id, 'unavailable')
  assert.equal(getProviderCapabilities(provider).analysis, false)
})
