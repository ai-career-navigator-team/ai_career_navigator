export const CAREER_MATCH_API_VERSION = 1

export const CAREER_MATCH_OPERATIONS = Object.freeze({
  LIST: 'list',
  RECALCULATE: 'recalculate'
})

export const CAREER_MATCH_ERROR_CODES = Object.freeze({
  INVALID_REQUEST: 'INVALID_REQUEST',
  INVALID_RESPONSE: 'INVALID_RESPONSE',
  UNAVAILABLE: 'UNAVAILABLE',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NETWORK_ERROR: 'NETWORK_ERROR',
  TIMEOUT: 'TIMEOUT',
  RATE_LIMITED: 'RATE_LIMITED',
  SERVER_ERROR: 'SERVER_ERROR',
  UNKNOWN: 'UNKNOWN'
})

const ERROR_MESSAGES = Object.freeze({
  INVALID_REQUEST: 'The Career Match request is invalid.',
  INVALID_RESPONSE: 'Career Match returned invalid data.',
  UNAVAILABLE: 'Career Match backend is unavailable.',
  UNAUTHORIZED: 'Please sign in to continue.',
  FORBIDDEN: 'You cannot access these Career Match results.',
  NETWORK_ERROR: 'Unable to connect to Career Match.',
  TIMEOUT: 'The Career Match request timed out.',
  RATE_LIMITED: 'Too many requests. Please try again later.',
  SERVER_ERROR: 'Career Match is temporarily unavailable.',
  UNKNOWN: 'An unexpected Career Match error occurred.'
})

const RETRYABLE_ERRORS = new Set([
  'UNAVAILABLE',
  'NETWORK_ERROR',
  'TIMEOUT',
  'RATE_LIMITED',
  'SERVER_ERROR'
])

export class CareerMatchApiError extends Error {
  constructor(code) {
    const safeCode = Object.hasOwn(ERROR_MESSAGES, code)
      ? code
      : 'UNKNOWN'

    super(ERROR_MESSAGES[safeCode])

    this.name = 'CareerMatchApiError'
    this.code = safeCode
    this.retryable = RETRYABLE_ERRORS.has(safeCode)
  }
}

export function createCareerMatchRequest(operation) {
  if (!Object.values(CAREER_MATCH_OPERATIONS).includes(operation)) {
    throw new CareerMatchApiError('INVALID_REQUEST')
  }

  return {
    schemaVersion: CAREER_MATCH_API_VERSION,
    operation
  }
}

export function getCareerMatchErrorFromStatus(status) {
  if (status === 400 || status === 422) {
    return new CareerMatchApiError('INVALID_REQUEST')
  }

  if (status === 401) {
    return new CareerMatchApiError('UNAUTHORIZED')
  }

  if (status === 403) {
    return new CareerMatchApiError('FORBIDDEN')
  }

  if (status === 408) {
    return new CareerMatchApiError('TIMEOUT')
  }

  if (status === 429) {
    return new CareerMatchApiError('RATE_LIMITED')
  }

  if (Number.isInteger(status) && status >= 500 && status <= 599) {
    return new CareerMatchApiError('SERVER_ERROR')
  }

  return new CareerMatchApiError('UNKNOWN')
}
