import {
  ANALYSIS_STATUS as S
} from './models.js'

import {
  getDefaultAnalysisProvider,
  getProviderCapabilities,
  getUnsupportedSections
} from './provider.js'

export function getAnalysisReadiness(
  configurationResult,
  {
    provider = getDefaultAnalysisProvider(),
    availability = null
  } = {}
) {
  const configurationValid =
    configurationResult?.isValid === true

  const capabilities = getProviderCapabilities(provider)

  const engineConfigured =
    capabilities?.analysis === true

  const engineAvailable =
    engineConfigured &&
    availability?.available === true

  const requestedSections =
    configurationResult?.configuration?.requestedSections ?? []

  const unsupportedSections =
    engineConfigured
      ? getUnsupportedSections(
          requestedSections,
          capabilities
        )
      : []

  const base = {
    configurationValid,
    engineConfigured,
    engineAvailable,
    unsupportedSections,
    canAnalyze: false
  }

  if (!configurationValid) {
    return {
      ...base,
      status: S.IDLE,
      reason: 'invalid_configuration',
      message:
        'Complete the required opportunity information before starting an analysis.'
    }
  }

  if (!engineConfigured) {
    return {
      ...base,
      status: S.UNAVAILABLE,
      reason: 'backend_required',
      message:
        'Your configuration is ready. AI-powered analysis requires backend integration.'
    }
  }

  if (!engineAvailable) {
    return {
      ...base,
      status: S.UNAVAILABLE,
      reason: 'provider_unavailable',
      message:
        'Your configuration is ready, but the analysis provider is currently unavailable.'
    }
  }

  if (unsupportedSections.length > 0) {
    return {
      ...base,
      status: S.UNAVAILABLE,
      reason: 'unsupported_sections',
      message:
        'One or more selected analysis sections are unavailable.'
    }
  }

  return {
    ...base,
    status: S.READY,
    reason: null,
    canAnalyze: true,
    message:
      'Your configuration is ready for analysis.'
  }
}
