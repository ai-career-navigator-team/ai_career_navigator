import test from 'node:test'
import assert from 'node:assert/strict'

import {
  ANALYSIS_ERROR as E,
  ANALYSIS_STATUS as S,
  SECTION_STATUS as SS
} from './models.js'

import {
  createAnalyzerDraft
} from '../opportunityAnalyzerConfiguration.js'

import { buildAnalysisRequest } from './request.js'
import { validateAnalysisResponse } from './response.js'
import { normalizeAnalysisError } from './errors.js'

import {
  createAnalysisEngine
} from './engine.js'

import {
  createTestAnalysisProvider
} from '../../../tests/fixtures/opportunity-analyzer/testProvider.js'

async function fixture(options = {}) {
  const provider = createTestAnalysisProvider(options)

  const { request } = buildAnalysisRequest({
    ...createAnalyzerDraft(),
    description:
      'We are looking for an AI intern with Python and machine learning experience.'
  }, {
    createId: () => 'validation-test-001',
    now: () => '2026-12-05T12:00:00.000Z'
  })

  const response = await provider.analyze(request)
  const capabilities = provider.getCapabilities()

  return {
    request,
    response,
    provider,
    capabilities
  }
}

function validate(f) {
  return validateAnalysisResponse(
    f.response,
    f.request,
    f.provider,
    f.capabilities
  )
}

test('accepts a valid completed response', async () => {
  const f = await fixture()

  assert.equal(validate(f).ok, true)
})

test('accepts valid partial responses', async () => {
  const f = await fixture({ scenario: 'partial' })

  assert.equal(validate(f).ok, true)
})

test('rejects unsupported response versions', async () => {
  const f = await fixture()

  f.response.result.schemaVersion = 999

  assert.equal(
    validate(f).error.code,
    E.UNSUPPORTED_VERSION
  )
})

const invalidCases = [
  ['wrong request identity', result => {
    result.requestId = 'another-request'
  }],

  ['wrong provider identity', result => {
    result.providerId = 'another-provider'
  }],

  ['missing analysis identity', result => {
    result.analysisId = ''
  }],

  ['wrong output language', result => {
    result.outputLanguage = 'unknown'
  }],

  ['wrong category', result => {
    result.category = 'unknown'
  }],

  ['missing requested section', result => {
    delete result.sections.requirements
  }],

  ['unexpected section', result => {
    result.sections.unknown = {}
  }],

  ['duplicate requested sections', result => {
    result.requestedSections = ['overview', 'overview']
  }],

  ['invalid section status', result => {
    result.sections.overview.status = 'unknown'
  }],

  ['unfinished section', result => {
    result.sections.overview.status = SS.PENDING
  }],

  ['incorrect section identity', result => {
    result.sections.overview.sectionId = 'risk'
  }],

  ['missing available data', result => {
    result.sections.overview.data = null
  }],

  ['empty available data', result => {
    result.sections.overview.data = {}
  }],

  ['unrequested section data', result => {
    result.sections.risk.data = { score: 100 }
  }],

  ['inconsistent overall status', result => {
    result.status = S.PARTIAL
  }],

  ['invalid completion timestamp', result => {
    result.completedAt = 'invalid-date'
  }],

  ['completion before creation', result => {
    result.completedAt = '2020-01-01T00:00:00.000Z'
  }],

  ['invalid warnings', result => {
    result.warnings = [123]
  }],

  ['non-finite numeric data', result => {
    result.sections.overview.data.score = Infinity
  }],

  ['fabricated description evidence', result => {
    result.evidence.push({
      type: 'description',
      certainty: 'explicit',
      text: 'Guaranteed employment and salary.'
    })
  }],

  ['unauthorized profile evidence', result => {
    result.evidence.push({
      type: 'authorized_profile',
      certainty: 'explicit',
      sourceId: 'profile',
      text: 'Personal profile information'
    })
  }]
]

for (const [name, mutate] of invalidCases) {
  test(`rejects ${name}`, async () => {
    const f = await fixture()

    mutate(f.response.result)

    const result = validate(f)

    assert.equal(result.ok, false)
    assert.equal(result.result, null)
    assert.equal(result.error.code, E.INVALID_RESPONSE)
  })
}

test('accepts evidence present in the original description', async () => {
  const f = await fixture()

  f.response.result.evidence.push({
    type: 'description',
    certainty: 'explicit',
    text: 'Python and machine learning experience'
  })

  assert.equal(validate(f).ok, true)
})

test('unsupported sections must remain unavailable', async () => {
  const f = await fixture({
    supportedSections: ['overview']
  })

  assert.equal(validate(f).ok, true)

  f.response.result.sections.requirements.status = SS.AVAILABLE
  f.response.result.sections.requirements.data = { schemaVersion: 1, items: [] }
  f.response.result.status = S.COMPLETED

  assert.equal(validate(f).ok, false)
})

test('rejects partial results when provider lacks support', async () => {
  const f = await fixture({ scenario: 'partial' })

  f.capabilities.partialResults = false

  assert.equal(validate(f).ok, false)
})

test('validated results are independent copies', async () => {
  const f = await fixture()

  const validated = validate(f)

  validated.result.sections.overview.data.fields.summary[0].value = 'Changed snapshot'

  assert.equal(
    f.response.result.sections.overview.data.fields.summary[0].value,
    'Test fixture only.'
  )
})

test('normalizes all known analysis errors', () => {
  for (const code of Object.values(E)) {
    const error = normalizeAnalysisError({ code })

    assert.equal(error.code, code)
    assert.equal(typeof error.message, 'string')
    assert.equal(typeof error.recoverable, 'boolean')
  }
})

test('unknown errors use a safe fallback', () => {
  const error = normalizeAnalysisError({
    code: 'unknown',
    message: 'Private internal information'
  })

  assert.equal(error.code, E.UNEXPECTED)
  assert.ok(!error.message.includes('Private'))
})

test('known errors never expose provider messages', () => {
  const error = normalizeAnalysisError({
    code: E.TIMEOUT,
    message: 'Secret internal information'
  })

  assert.equal(error.code, E.TIMEOUT)
  assert.ok(!error.message.includes('Secret'))
})

test('unsupported versions require compatibility changes', () => {
  const error = normalizeAnalysisError({
    code: E.UNSUPPORTED_VERSION
  })

  assert.equal(error.recoverable, false)
})

test('engine rejects invalid section data before publishing results', async () => {
  const base = createTestAnalysisProvider()

  const provider = {
    ...base,

    async analyze(...args) {
      const response = await base.analyze(...args)

      response.result.sections.overview.data = null

      return response
    }
  }

  const engine = createAnalysisEngine({ provider })

  const outcome = await engine.start({
    ...createAnalyzerDraft(),
    description:
      'We are looking for an AI intern with Python and machine learning experience.'
  })

  assert.equal(outcome.state.status, S.FAILED)
  assert.equal(outcome.state.result, null)
  assert.equal(outcome.state.error.code, E.INVALID_RESPONSE)

  engine.dispose()
})

test('rejects deep section data', async () => {
  const f = await fixture()
  let nested = 'leaf'
  for (let i = 0; i < 21; i++) nested = { nested }
  f.response.result.sections.overview.data = nested
  assert.equal(validate(f).error.code, E.INVALID_RESPONSE)
})

test('rejects payloads exceeding the aggregate node budget', async () => {
  const f = await fixture()
  f.response.result.sections.overview.data = {
    groups: Array.from({ length: 25 }, () => Array(1000).fill(null))
  }
  assert.equal(validate(f).error.code, E.INVALID_RESPONSE)
})

test('rejects payloads exceeding the aggregate text budget', async () => {
  const f = await fixture()
  f.response.result.warnings = Array(11).fill('a'.repeat(100_000))
  assert.equal(validate(f).error.code, E.INVALID_RESPONSE)
})

test('rejects sparse arrays and nested accessors without invoking getters', async () => {
  const f = await fixture()
  const data = { values: Array(2) }
  f.response.result.sections.overview.data = data
  assert.equal(validate(f).error.code, E.INVALID_RESPONSE)

  let getterCalls = 0
  delete data.values
  Object.defineProperty(data, 'value', {
    enumerable: true,
    get() { getterCalls++; return true }
  })
  assert.equal(validate(f).error.code, E.INVALID_RESPONSE)
  assert.equal(getterCalls, 0)
})
