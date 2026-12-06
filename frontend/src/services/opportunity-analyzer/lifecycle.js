import { ANALYSIS_STATUS as S } from './models.js'

export const ANALYSIS_TRANSITIONS = Object.freeze({
  [S.IDLE]: Object.freeze([S.VALIDATING]),

  [S.VALIDATING]: Object.freeze([
    S.READY,
    S.FAILED,
    S.CANCELLED
  ]),

  [S.READY]: Object.freeze([
    S.ANALYZING,
    S.UNAVAILABLE,
    S.FAILED,
    S.CANCELLED
  ]),

  [S.ANALYZING]: Object.freeze([
    S.PARTIAL,
    S.COMPLETED,
    S.FAILED,
    S.CANCELLED,
    S.UNAVAILABLE
  ]),

  [S.PARTIAL]: Object.freeze([S.IDLE]),
  [S.COMPLETED]: Object.freeze([S.IDLE]),
  [S.FAILED]: Object.freeze([S.IDLE]),
  [S.CANCELLED]: Object.freeze([S.IDLE]),
  [S.UNAVAILABLE]: Object.freeze([S.IDLE])
})

export function createAnalysisState() {
  return {
    status: S.IDLE,
    requestId: null,
    result: null,
    error: null
  }
}

export function canTransition(from, to) {
  return Object.hasOwn(ANALYSIS_TRANSITIONS, from) &&
    ANALYSIS_TRANSITIONS[from].includes(to)
}

export function transitionAnalysisState(
  state,
  status,
  changes = {}
) {
  if (!canTransition(state.status, status)) {
    throw new Error('Invalid analysis state transition.')
  }

  if (status === S.IDLE) {
    return createAnalysisState()
  }

  return {
    ...state,
    ...changes,
    status
  }
}

export function isAnalysisActive(status) {
  return [
    S.VALIDATING,
    S.READY,
    S.ANALYZING
  ].includes(status)
}

export function isAnalysisTerminal(status) {
  return [
    S.PARTIAL,
    S.COMPLETED,
    S.FAILED,
    S.CANCELLED,
    S.UNAVAILABLE
  ].includes(status)
}
