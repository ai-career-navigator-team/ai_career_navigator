export const ANALYSIS_REQUEST_VERSION = 1
export const ANALYSIS_RESULT_VERSION = 1

export const ANALYSIS_STATUS = Object.freeze({
  IDLE: 'idle',
  VALIDATING: 'validating',
  READY: 'ready',
  UNAVAILABLE: 'unavailable',
  ANALYZING: 'analyzing',
  PARTIAL: 'partial',
  COMPLETED: 'completed',
  FAILED: 'failed',
  CANCELLED: 'cancelled'
})

export const SECTION_STATUS = Object.freeze({
  NOT_REQUESTED: 'not_requested',
  PENDING: 'pending',
  AVAILABLE: 'available',
  PARTIAL: 'partial',
  INSUFFICIENT_INFORMATION: 'insufficient_information',
  UNAVAILABLE: 'unavailable',
  FAILED: 'failed'
})

export const EVIDENCE_TYPE = Object.freeze({
  DESCRIPTION: 'description',
  USER_METADATA: 'user_metadata',
  AUTHORIZED_PROFILE: 'authorized_profile',
  PROVIDER_FINDING: 'provider_finding',
  UNKNOWN: 'unknown'
})

export const EVIDENCE_CERTAINTY = Object.freeze({
  EXPLICIT: 'explicit',
  INFERRED: 'inferred',
  UNVERIFIED: 'unverified'
})

export const ANALYSIS_ERROR = Object.freeze({
  INVALID_CONFIGURATION: 'invalid_configuration',
  MISSING_SOURCE: 'missing_source',
  UNSUPPORTED_SECTION: 'unsupported_section',
  MISSING_PERSONALIZATION: 'missing_personalization',
  PROVIDER_UNAVAILABLE: 'provider_unavailable',
  INVALID_RESPONSE: 'invalid_response',
  UNSUPPORTED_VERSION: 'unsupported_version',
  TIMEOUT: 'timeout',
  CANCELLED: 'cancelled',
  PARTIAL_FAILURE: 'partial_failure',
  UNEXPECTED: 'unexpected'
})
