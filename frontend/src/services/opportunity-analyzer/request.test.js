import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createAnalyzerDraft,
  ANALYZER_SECTIONS,
  ANALYZER_LANGUAGES,
  ANALYZER_SOURCES
} from '../opportunityAnalyzerConfiguration.js'

import {
  EXPLORE_CATEGORY_DISCOVERY
} from '../opportunityExploreCriteria.js'

import {
  ANALYSIS_REQUEST_VERSION,
  ANALYSIS_ERROR
} from './models.js'

import { buildAnalysisRequest } from './request.js'

const description =
  'We are looking for an artificial intelligence intern with Python and machine learning skills.'

const options = {
  createId: () => 'test-request-001',
  now: () => '2026-12-05T12:00:00.000Z'
}

function validDraft(overrides = {}) {
  return {
    ...createAnalyzerDraft(),
    description,
    ...overrides
  }
}

test('builds a versioned analysis request', () => {
  const result = buildAnalysisRequest(validDraft(), options)

  assert.equal(result.ok, true)
  assert.equal(result.error, null)

  assert.equal(
    result.request.schemaVersion,
    ANALYSIS_REQUEST_VERSION
  )

  assert.equal(result.request.configurationVersion, 1)
  assert.equal(result.request.requestId, 'test-request-001')
  assert.equal(result.request.createdAt, options.now())
})

test('rejects invalid draft objects', () => {
  for (const draft of [null, undefined, [], 'invalid']) {
    const result = buildAnalysisRequest(draft, options)

    assert.equal(result.ok, false)
    assert.equal(result.request, null)

    assert.equal(
      result.error.code,
      ANALYSIS_ERROR.INVALID_CONFIGURATION
    )
  }
})

test('rejects an empty opportunity description', () => {
  const result = buildAnalysisRequest(
    createAnalyzerDraft(),
    options
  )

  assert.equal(result.ok, false)
  assert.ok(result.error.fields.description)
})

test('preserves original and normalized descriptions', () => {
  const original = `  ${description}  `

  const { request } = buildAnalysisRequest(
    validDraft({ description: original }),
    options
  )

  assert.equal(request.source.originalDescription, original)
  assert.equal(request.source.normalizedDescription, description)
  assert.equal(request.source.provenance, 'user_provided')
})

test('quick analysis requests only two sections', () => {
  const { request } = buildAnalysisRequest(
    validDraft({ mode: 'quick' }),
    options
  )

  assert.deepEqual(
    request.requestedSections,
    ['overview', 'requirements']
  )
})

test('complete analysis requests all eight sections', () => {
  const { request } = buildAnalysisRequest(
    validDraft({ mode: 'complete' }),
    options
  )

  assert.deepEqual(
    request.requestedSections,
    Object.keys(ANALYZER_SECTIONS)
  )
})

test('custom analysis preserves explicitly requested sections', () => {
  const { request } = buildAnalysisRequest(
    validDraft({
      mode: 'custom',
      customSections: ['compatibility', 'risk']
    }),
    options
  )

  assert.deepEqual(
    request.requestedSections,
    ['compatibility', 'risk']
  )

  assert.deepEqual(
    request.sectionDependencies.compatibility.missing,
    ['requirements']
  )

  assert.ok(
    !request.requestedSections.includes('requirements')
  )
})

test('rejects empty custom section selection', () => {
  const result = buildAnalysisRequest(
    validDraft({
      mode: 'custom',
      customSections: []
    }),
    options
  )

  assert.equal(result.ok, false)
  assert.ok(result.error.fields.sections)
})

test('supports all existing opportunity categories', () => {
  for (const category of Object.keys(EXPLORE_CATEGORY_DISCOVERY)) {
    const result = buildAnalysisRequest(
      validDraft({ category }),
      options
    )

    assert.equal(result.ok, true)
    assert.equal(result.request.category, category)
  }
})

test('supports all configured output languages', () => {
  for (const language of Object.keys(ANALYZER_LANGUAGES)) {
    const result = buildAnalysisRequest(
      validDraft({ language }),
      options
    )

    assert.equal(result.ok, true)
    assert.equal(result.request.outputLanguage, language)
  }
})

test('personalization is disabled by default', () => {
  const { request } = buildAnalysisRequest(
    validDraft(),
    options
  )

  assert.deepEqual(
    request.personalization.requestedSources,
    []
  )

  assert.deepEqual(
    request.personalization.availableSources,
    []
  )

  assert.equal(
    request.personalization.availabilityVerified,
    false
  )
})

test('personalization records requests without accessing data', () => {
  const sources = Object.keys(ANALYZER_SOURCES)

  const { request } = buildAnalysisRequest(
    validDraft({ sources }),
    options
  )

  assert.deepEqual(
    request.personalization.requestedSources,
    sources
  )

  assert.deepEqual(
    request.personalization.availableSources,
    []
  )
})

test('URL mode preserves the validated source URL', () => {
  const url = 'https://example.com/internship'

  const { request } = buildAnalysisRequest(
    validDraft({
      sourceType: 'url',
      url
    }),
    options
  )

  assert.equal(request.source.type, 'url')
  assert.equal(request.source.originalUrl, url)
  assert.equal(request.source.validatedUrl, url)
})

test('URL mode rejects unsafe URLs', () => {
  for (const url of [
    'javascript:alert(1)',
    'file:///etc/passwd',
    'http://localhost:5192',
    'http://127.0.0.1',
    'http://192.168.1.1'
  ]) {
    const result = buildAnalysisRequest(
      validDraft({
        sourceType: 'url',
        url
      }),
      options
    )

    assert.equal(result.ok, false)
    assert.ok(result.error.fields.url)
  }
})

test('description mode excludes inactive URL information', () => {
  const { request } = buildAnalysisRequest(
    validDraft({
      sourceType: 'description',
      url: 'https://example.com/private-draft'
    }),
    options
  )

  assert.equal(request.source.originalUrl, null)
  assert.equal(request.source.validatedUrl, null)
})

test('URL mode requires a manually provided description', () => {
  const result = buildAnalysisRequest(
    validDraft({
      sourceType: 'url',
      url: 'https://example.com/internship',
      description: ''
    }),
    options
  )

  assert.equal(result.ok, false)
  assert.ok(result.error.fields.description)
})

test('preserves normalized optional metadata', () => {
  const { request } = buildAnalysisRequest(
    validDraft({
      metadata: {
        title: '  AI Intern  ',
        organization: 'Example Company',
        country: 'China',
        city: 'Shanghai'
      }
    }),
    options
  )

  assert.equal(request.metadata.title, 'AI Intern')
  assert.equal(request.metadata.organization, 'Example Company')
  assert.equal(request.metadata.country, 'China')
  assert.equal(request.metadata.city, 'Shanghai')
  assert.equal(request.metadata.deadline, null)
})

test('request creation does not mutate the original draft', () => {
  const draft = validDraft({
    mode: 'custom',
    customSections: ['overview', 'risk'],
    sources: ['skills']
  })

  const original = structuredClone(draft)

  const { request } = buildAnalysisRequest(draft, options)

  request.requestedSections.push('requirements')
  request.personalization.requestedSources.push('cv')

  assert.deepEqual(draft, original)
})

test('request generation is deterministic with injected identity', () => {
  const draft = validDraft()

  const first = buildAnalysisRequest(draft, options)
  const second = buildAnalysisRequest(draft, options)

  assert.deepEqual(first, second)
})

test('default request identifiers are unique', () => {
  const first = buildAnalysisRequest(validDraft())
  const second = buildAnalysisRequest(validDraft())

  assert.notEqual(
    first.request.requestId,
    second.request.requestId
  )
})
