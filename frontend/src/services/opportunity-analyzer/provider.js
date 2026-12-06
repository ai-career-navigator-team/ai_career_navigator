import {
  ANALYSIS_ERROR
} from './models.js'

import {
  ANALYSIS_SECTION_REGISTRY
} from './sections.js'

export function createProviderError(
  code,
  message,
  recoverable = false
) {
  return Object.freeze({
    code,
    message,
    recoverable
  })
}

export function createProviderFailure(
  code,
  message,
  recoverable = false
) {
  return {
    ok: false,
    result: null,
    error: createProviderError(
      code,
      message,
      recoverable
    )
  }
}

export function isAnalysisProvider(provider) {
  return Boolean(
    provider &&
    typeof provider === 'object' &&
    typeof provider.id === 'string' &&
    provider.id.trim().length > 0 &&
    typeof provider.getCapabilities === 'function' &&
    typeof provider.checkAvailability === 'function' &&
    typeof provider.analyze === 'function' &&
    (
      provider.cancel === undefined ||
      typeof provider.cancel === 'function'
    )
  )
}

export function validateProviderCapabilities(capabilities) {
  if (
    !capabilities ||
    typeof capabilities !== 'object' ||
    typeof capabilities.analysis !== 'boolean' ||
    typeof capabilities.urlExtraction !== 'boolean' ||
    typeof capabilities.personalization !== 'boolean' ||
    typeof capabilities.cancellation !== 'boolean' ||
    typeof capabilities.partialResults !== 'boolean' ||
    !Array.isArray(capabilities.supportedSections)
  ) {
    return false
  }

  const sections = capabilities.supportedSections

  return (
    new Set(sections).size === sections.length &&
    sections.every(id =>
      Object.hasOwn(ANALYSIS_SECTION_REGISTRY, id)
    )
  )
}

export const unavailableAnalysisProvider = Object.freeze({
  id: 'unavailable',

  getCapabilities() {
    return {
      analysis: false,
      urlExtraction: false,
      personalization: false,
      cancellation: false,
      partialResults: false,
      supportedSections: []
    }
  },

  async checkAvailability() {
    return {
      available: false,
      reason: 'Analysis engine requires backend integration.'
    }
  },

  async analyze() {
    return createProviderFailure(
      ANALYSIS_ERROR.PROVIDER_UNAVAILABLE,
      'AI-powered analysis is not available yet.'
    )
  }
})

export function getDefaultAnalysisProvider() {
  return unavailableAnalysisProvider
}

export function getProviderCapabilities(
  provider = getDefaultAnalysisProvider()
) {
  if (!isAnalysisProvider(provider)) {
    return null
  }

  try {
    const capabilities = provider.getCapabilities()

    if (!validateProviderCapabilities(capabilities)) {
      return null
    }

    return {
      analysis: capabilities.analysis,
      urlExtraction: capabilities.urlExtraction,
      personalization: capabilities.personalization,
      cancellation: capabilities.cancellation,
      partialResults: capabilities.partialResults,
      supportedSections: [
        ...capabilities.supportedSections
      ]
    }
  } catch {
    return null
  }
}

export async function checkProviderAvailability(
  provider = getDefaultAnalysisProvider()
) {
  const capabilities = getProviderCapabilities(provider)

  if (!capabilities || !capabilities.analysis) {
    return {
      available: false,
      reason: 'Analysis provider is unavailable.'
    }
  }

  try {
    const availability = await provider.checkAvailability()

    if (
      !availability ||
      typeof availability.available !== 'boolean'
    ) {
      return {
        available: false,
        reason: 'Invalid provider availability response.'
      }
    }

    return {
      available: availability.available,
      reason: availability.available
        ? null
        : 'Analysis provider is unavailable.'
    }
  } catch {
    return {
      available: false,
      reason: 'Unable to check provider availability.'
    }
  }
}

export function getUnsupportedSections(
  requestedSections,
  capabilities
) {
  if (!validateProviderCapabilities(capabilities)) {
    return [...requestedSections]
  }

  return requestedSections.filter(
    id => !capabilities.supportedSections.includes(id)
  )
}
