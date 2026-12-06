import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTestAnalysisProvider } from '../../../tests/fixtures/opportunity-analyzer/testProvider.js'
import { buildAnalyzerConfiguration, createAnalyzerDraft } from '../opportunityAnalyzerConfiguration.js'
import { ANALYSIS_STATUS } from './models.js'
import { checkProviderAvailability, getDefaultAnalysisProvider } from './provider.js'
import { getAnalysisReadiness } from './readiness.js'

const validConfiguration = overrides => buildAnalyzerConfiguration({
  ...createAnalyzerDraft(),
  description: 'A research internship focused on data analysis and independent projects.',
  ...overrides
})

const confirmedAvailability = { available: true }

test('empty configuration cannot start analysis', () => {
  const readiness = getAnalysisReadiness(buildAnalyzerConfiguration(createAnalyzerDraft()))
  assert.equal(readiness.status, ANALYSIS_STATUS.IDLE)
  assert.equal(readiness.reason, 'invalid_configuration')
  assert.equal(readiness.canAnalyze, false)
  assert.equal(readiness.message, 'Complete the required opportunity information before starting an analysis.')
})

test('valid configuration remains unavailable in production', () => {
  const readiness = getAnalysisReadiness(validConfiguration())
  assert.equal(readiness.configurationValid, true)
  assert.equal(readiness.engineConfigured, false)
  assert.equal(readiness.status, ANALYSIS_STATUS.UNAVAILABLE)
  assert.equal(readiness.reason, 'backend_required')
  assert.equal(readiness.canAnalyze, false)
  assert.equal(readiness.message, 'Your configuration is ready. AI-powered analysis requires backend integration.')
})

test('valid URL configuration does not enable production analysis', () => {
  const readiness = getAnalysisReadiness(validConfiguration({
    sourceType: 'url', url: 'https://example.com/opportunity'
  }))
  assert.equal(readiness.configurationValid, true)
  assert.equal(readiness.reason, 'backend_required')
  assert.equal(readiness.canAnalyze, false)
})

test('unsafe URL configuration is rejected even with an available provider', () => {
  const configuration = validConfiguration({ sourceType: 'url', url: 'http://127.1/opening' })
  const readiness = getAnalysisReadiness(configuration, {
    provider: createTestAnalysisProvider(), availability: confirmedAvailability
  })
  assert.ok(configuration.errors.url)
  assert.equal(readiness.reason, 'invalid_configuration')
  assert.equal(readiness.canAnalyze, false)
})

test('empty Custom Analysis selection prevents readiness', () => {
  const configuration = validConfiguration({ mode: 'custom' })
  const readiness = getAnalysisReadiness(configuration)
  assert.ok(configuration.errors.sections)
  assert.equal(readiness.reason, 'invalid_configuration')
  assert.equal(readiness.canAnalyze, false)
})

test('provider availability must be explicitly confirmed with a boolean true', () => {
  const provider = createTestAnalysisProvider()
  for (const availability of [undefined, null, {}, { available: 'true' }]) {
    const readiness = getAnalysisReadiness(validConfiguration(), { provider, availability })
    assert.equal(readiness.engineConfigured, true)
    assert.equal(readiness.engineAvailable, false)
    assert.equal(readiness.reason, 'provider_unavailable')
    assert.equal(readiness.canAnalyze, false)
  }
})

test('unavailable providers prevent analysis', async () => {
  const provider = createTestAnalysisProvider({ available: false })
  const availability = await checkProviderAvailability(provider)
  const readiness = getAnalysisReadiness(validConfiguration(), { provider, availability })
  assert.equal(readiness.status, ANALYSIS_STATUS.UNAVAILABLE)
  assert.equal(readiness.reason, 'provider_unavailable')
  assert.equal(readiness.canAnalyze, false)
})

test('a compatible test provider can report readiness', async () => {
  const provider = createTestAnalysisProvider()
  const availability = await checkProviderAvailability(provider)
  const readiness = getAnalysisReadiness(validConfiguration(), { provider, availability })
  assert.equal(readiness.status, ANALYSIS_STATUS.READY)
  assert.equal(readiness.engineAvailable, true)
  assert.equal(readiness.reason, null)
  assert.equal(readiness.canAnalyze, true)
})

test('unsupported requested sections prevent readiness', () => {
  const provider = createTestAnalysisProvider({ supportedSections: ['overview'] })
  const readiness = getAnalysisReadiness(validConfiguration(), {
    provider, availability: confirmedAvailability
  })
  assert.equal(readiness.status, ANALYSIS_STATUS.UNAVAILABLE)
  assert.equal(readiness.reason, 'unsupported_sections')
  assert.deepEqual(readiness.unsupportedSections, ['requirements'])
  assert.equal(readiness.canAnalyze, false)
})

test('readiness evaluation never executes the provider', () => {
  const provider = createTestAnalysisProvider()
  const readiness = getAnalysisReadiness(validConfiguration(), {
    provider, availability: confirmedAvailability
  })
  assert.equal(readiness.canAnalyze, true)
  assert.equal(provider.getCallCount(), 0)
})

test('readiness evaluation never checks provider availability itself', t => {
  const provider = createTestAnalysisProvider()
  const checkAvailability = t.mock.method(provider, 'checkAvailability')
  getAnalysisReadiness(validConfiguration(), { provider })
  getAnalysisReadiness(validConfiguration(), { provider, availability: confirmedAvailability })
  assert.equal(checkAvailability.mock.callCount(), 0)
})

test('requesting personalization does not enable production analysis', () => {
  const configuration = validConfiguration({ sources: ['skills', 'profile'] })
  assert.deepEqual(configuration.configuration.requestedSources, ['profile', 'skills'])
  const readiness = getAnalysisReadiness(configuration)
  assert.equal(readiness.reason, 'backend_required')
  assert.equal(readiness.canAnalyze, false)
})

test('an availability flag alone cannot enable the default production provider', () => {
  const readiness = getAnalysisReadiness(validConfiguration(), { availability: confirmedAvailability })
  assert.equal(readiness.engineAvailable, false)
  assert.equal(readiness.reason, 'backend_required')
  assert.equal(readiness.canAnalyze, false)
})

test('missing configuration is handled safely', () => {
  for (const missing of [null, undefined, {}]) {
    const readiness = getAnalysisReadiness(missing)
    assert.equal(readiness.status, ANALYSIS_STATUS.IDLE)
    assert.equal(readiness.configurationValid, false)
    assert.equal(readiness.canAnalyze, false)
  }
})

test('test providers never replace the default production provider', () => {
  const production = getDefaultAnalysisProvider()
  const configuration = validConfiguration()
  const readiness = getAnalysisReadiness(configuration, {
    provider: createTestAnalysisProvider(), availability: confirmedAvailability
  })
  assert.equal(readiness.canAnalyze, true)
  assert.equal(getDefaultAnalysisProvider(), production)
  assert.equal(getAnalysisReadiness(configuration).canAnalyze, false)
})
