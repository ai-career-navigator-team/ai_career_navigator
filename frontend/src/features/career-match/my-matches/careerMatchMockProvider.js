import { DEMO_CAREERS } from './mockCareerData.js'
import {
  CAREER_MATCH_API_VERSION,
  CareerMatchApiError
} from './careerMatchApiContract.js'

export const MOCK_SCENARIOS = Object.freeze([
  'success', 'empty', 'slow', 'network-error',
  'server-error', 'timeout', 'unauthorized',
  'invalid-response'
])

const SCENARIO_ERRORS = Object.freeze({
  'network-error': 'NETWORK_ERROR',
  'server-error': 'SERVER_ERROR',
  timeout: 'TIMEOUT',
  unauthorized: 'UNAUTHORIZED'
})

function defaultWait(milliseconds) {
  return new Promise(resolve => {
    setTimeout(resolve, milliseconds)
  })
}

export function createCareerMatchMockProvider({
  scenario = 'success',
  delayMs = 0,
  wait = defaultWait
} = {}) {
  if (
    !MOCK_SCENARIOS.includes(scenario) ||
    !Number.isFinite(delayMs) ||
    delayMs < 0 ||
    delayMs > 30000 ||
    typeof wait !== 'function'
  ) {
    throw new CareerMatchApiError('INVALID_REQUEST')
  }

  return {
    mode: 'mock',

    async execute(request, context = {}) {
      if (
        request?.schemaVersion !== CAREER_MATCH_API_VERSION ||
        !['list', 'recalculate'].includes(request.operation)
      ) {
        throw new CareerMatchApiError('INVALID_REQUEST')
      }

      const duration = scenario === 'slow'
        ? Math.max(delayMs, 1500)
        : delayMs

      if (duration > 0) await wait(duration)

      if (Object.hasOwn(SCENARIO_ERRORS, scenario)) {
        throw new CareerMatchApiError(
          SCENARIO_ERRORS[scenario]
        )
      }

      if (request.operation === 'recalculate') {
        throw new CareerMatchApiError('UNAVAILABLE')
      }

      if (scenario === 'invalid-response') {
        return {
          schemaVersion: CAREER_MATCH_API_VERSION,
          source: 'demonstration',
          matches: null
        }
      }

      return {
        schemaVersion: CAREER_MATCH_API_VERSION,
        source: 'demonstration',
        matches: scenario === 'empty'
          ? []
          : structuredClone(DEMO_CAREERS),
        careerTestCompleted: false,
        skillsAvailable: false,
        profileComplete: context.profileComplete === true
      }
    }
  }
}
