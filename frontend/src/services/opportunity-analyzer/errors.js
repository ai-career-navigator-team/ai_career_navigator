import { ANALYSIS_ERROR as E } from './models.js'

const definitions = Object.freeze({
  [E.INVALID_CONFIGURATION]: [
    'Review the opportunity configuration.',
    true
  ],

  [E.MISSING_SOURCE]: [
    'Provide the required opportunity information.',
    true
  ],

  [E.UNSUPPORTED_SECTION]: [
    'One or more requested sections are unavailable.',
    true
  ],

  [E.MISSING_PERSONALIZATION]: [
    'There is insufficient personal information for this analysis.',
    true
  ],

  [E.PROVIDER_UNAVAILABLE]: [
    'The analysis provider is unavailable.',
    true
  ],

  [E.INVALID_RESPONSE]: [
    'The analysis provider returned an invalid response.',
    true
  ],

  [E.UNSUPPORTED_VERSION]: [
    'Unsupported analysis response version.',
    false
  ],

  [E.TIMEOUT]: [
    'Analysis timed out. Please try again.',
    true
  ],

  [E.CANCELLED]: [
    'Analysis cancelled.',
    true
  ],

  [E.PARTIAL_FAILURE]: [
    'Some analysis sections could not be completed.',
    true
  ],

  [E.UNEXPECTED]: [
    'An unexpected analysis error occurred.',
    true
  ]
})

export function normalizeAnalysisError(error) {
  const code = Object.hasOwn(definitions, error?.code)
    ? error.code
    : E.UNEXPECTED

  const [message, recoverable] = definitions[code]

  return {
    code,
    message,
    recoverable
  }
}
