import {
  buildAnalyzerConfiguration
} from '../opportunityAnalyzerConfiguration.js'

import {
  ANALYSIS_REQUEST_VERSION,
  ANALYSIS_ERROR
} from './models.js'

import {
  getSectionDependencies
} from './sections.js'

function failure(code, message, fields = {}) {
  return {
    ok: false,
    request: null,
    error: {
      code,
      message,
      fields,
      recoverable: true
    }
  }
}

export function buildAnalysisRequest(
  draft,
  {
    createId = () => globalThis.crypto.randomUUID(),
    now = () => new Date().toISOString()
  } = {}
) {
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) {
    return failure(
      ANALYSIS_ERROR.INVALID_CONFIGURATION,
      'Provide a valid analysis configuration.'
    )
  }

  const result = buildAnalyzerConfiguration(draft)

  if (!result.isValid) {
    return failure(
      ANALYSIS_ERROR.INVALID_CONFIGURATION,
      'Review the opportunity configuration.',
      { ...result.errors }
    )
  }

  const configuration = result.configuration

  const requestedSections = [
    ...configuration.requestedSections
  ]

  const requestedSources = [
    ...configuration.requestedSources
  ]

  const sectionDependencies = Object.fromEntries(
    requestedSections.map(id => [
      id,
      getSectionDependencies(id, requestedSections)
    ])
  )

  const isUrlSource = configuration.sourceType === 'url'

  const request = {
    schemaVersion: ANALYSIS_REQUEST_VERSION,
    configurationVersion: configuration.version,
    requestId: createId(),
    createdAt: now(),

    source: {
      type: configuration.sourceType,
      originalDescription: configuration.originalDescription,
      normalizedDescription: configuration.normalizedDescription,
      originalUrl: isUrlSource
        ? configuration.originalUrl
        : null,
      validatedUrl: isUrlSource
        ? configuration.validatedUrl
        : null,
      provenance: 'user_provided'
    },

    metadata: {
      ...configuration.metadata
    },

    category: configuration.category,
    mode: configuration.mode,
    outputLanguage: configuration.outputLanguage,

    requestedSections,
    sectionDependencies,

    personalization: {
      requestedSources,
      availableSources: [],
      availabilityVerified: false
    }
  }

  return {
    ok: true,
    request,
    error: null
  }
}
