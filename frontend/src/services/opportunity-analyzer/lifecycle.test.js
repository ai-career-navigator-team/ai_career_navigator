import test from 'node:test'
import assert from 'node:assert/strict'

import { ANALYSIS_STATUS as S } from './models.js'

import {
  createAnalysisState,
  canTransition,
  transitionAnalysisState,
  isAnalysisActive,
  isAnalysisTerminal
} from './lifecycle.js'

test('initial state contains no analysis results', () => {
  assert.deepEqual(createAnalysisState(), {
    status: S.IDLE,
    requestId: null,
    result: null,
    error: null
  })
})

test('allows the normal successful analysis lifecycle', () => {
  let state = createAnalysisState()

  for (const status of [
    S.VALIDATING,
    S.READY,
    S.ANALYZING,
    S.COMPLETED
  ]) {
    state = transitionAnalysisState(state, status)
  }

  assert.equal(state.status, S.COMPLETED)
})

test('rejects invalid lifecycle transitions', () => {
  assert.equal(canTransition(S.IDLE, S.COMPLETED), false)

  assert.throws(() => {
    transitionAnalysisState(
      createAnalysisState(),
      S.COMPLETED
    )
  })
})

test('rejects unknown state identifiers', () => {
  assert.equal(canTransition('unknown', S.IDLE), false)
  assert.equal(canTransition('__proto__', S.IDLE), false)
})

test('recognizes active analysis states', () => {
  for (const status of [
    S.VALIDATING,
    S.READY,
    S.ANALYZING
  ]) {
    assert.equal(isAnalysisActive(status), true)
  }

  assert.equal(isAnalysisActive(S.IDLE), false)
})

test('recognizes terminal analysis states', () => {
  for (const status of [
    S.COMPLETED,
    S.PARTIAL,
    S.FAILED,
    S.CANCELLED,
    S.UNAVAILABLE
  ]) {
    assert.equal(isAnalysisTerminal(status), true)
  }

  assert.equal(isAnalysisTerminal(S.ANALYZING), false)
})

test('reset removes previous request data and errors', () => {
  const state = {
    status: S.FAILED,
    requestId: 'old-request',
    result: null,
    error: { code: 'unexpected' }
  }

  assert.deepEqual(
    transitionAnalysisState(state, S.IDLE),
    createAnalysisState()
  )
})

test('state transitions do not mutate previous states', () => {
  const previous = createAnalysisState()

  const next = transitionAnalysisState(
    previous,
    S.VALIDATING
  )

  assert.equal(previous.status, S.IDLE)
  assert.equal(next.status, S.VALIDATING)
})
