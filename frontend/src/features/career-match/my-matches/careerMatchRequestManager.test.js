import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createCareerMatchRequestManager,
  validateCareerMatchResult,
  reconcileComparisonIds
} from './careerMatchRequestManager.js'

test('initial request manager is idle', () => {
  const manager = createCareerMatchRequestManager()
  assert.equal(manager.isBusy(), false)
})

test('starts a valid request', () => {
  const manager = createCareerMatchRequestManager()
  const request = manager.begin('load')
  assert.equal(manager.isCurrent(request), true)
  assert.equal(manager.isBusy(), true)
})

test('blocks duplicate loading requests', () => {
  const manager = createCareerMatchRequestManager()
  manager.begin('load')
  assert.equal(manager.begin('load'), null)
})

test('blocks recalculation during loading', () => {
  const manager = createCareerMatchRequestManager()
  manager.begin('load')
  assert.equal(manager.begin('recalculate'), null)
})

test('blocks loading during recalculation', () => {
  const manager = createCareerMatchRequestManager()
  manager.begin('recalculate')
  assert.equal(manager.begin('load'), null)
})

test('allows retry after completion', () => {
  const manager = createCareerMatchRequestManager()
  const request = manager.begin('load')
  assert.equal(manager.finish(request), true)
  assert.ok(manager.begin('load'))
})

test('invalidated responses are rejected', () => {
  const manager = createCareerMatchRequestManager()
  const request = manager.begin('load')
  manager.invalidate()
  assert.equal(manager.isCurrent(request), false)
})

test('old request cannot finish a newer request', () => {
  const manager = createCareerMatchRequestManager()
  const first = manager.begin('load')
  manager.invalidate()
  const second = manager.begin('load')
  assert.equal(manager.finish(first), false)
  assert.equal(manager.isCurrent(second), true)
})

test('separate managers isolate request lifecycles', () => {
  const first = createCareerMatchRequestManager()
  const second = createCareerMatchRequestManager()
  const request = first.begin('load')
  second.begin('load')
  assert.equal(second.isCurrent(request), false)
})

test('missing request cannot be accepted', () => {
  const manager = createCareerMatchRequestManager()
  assert.equal(manager.isCurrent(null), false)
  assert.equal(manager.finish(null), false)
})

const career = {
  id: 'ai-engineer',
  name: 'AI Engineer',
  category: 'Technology'
}

test('accepts valid demonstration results', () => {
  const result = {
    source: 'demonstration',
    matches: [career]
  }
  assert.equal(validateCareerMatchResult(result), result)
})

test('accepts empty connected results', () => {
  const result = {
    source: 'connected',
    matches: []
  }
  assert.equal(validateCareerMatchResult(result), result)
})

test('rejects malformed results', () => {
  for (const result of [
    null,
    undefined,
    {},
    { source: 'connected', matches: null }
  ]) {
    assert.throws(() => validateCareerMatchResult(result))
  }
})

test('rejects unknown sources', () => {
  assert.throws(() => validateCareerMatchResult({
    source: 'unknown',
    matches: []
  }))
})

test('rejects duplicate career identifiers', () => {
  assert.throws(() => validateCareerMatchResult({
    source: 'connected',
    matches: [career, career]
  }))
})

test('rejects malformed careers', () => {
  assert.throws(() => validateCareerMatchResult({
    source: 'connected',
    matches: [{ id: '', name: 'Invalid' }]
  }))
})

test('preserves available comparison selections', () => {
  assert.deepEqual(
    reconcileComparisonIds(['ai-engineer'], [career]),
    ['ai-engineer']
  )
})

test('removes unavailable and duplicate selections', () => {
  assert.deepEqual(
    reconcileComparisonIds(
      ['missing', 'ai-engineer', 'ai-engineer'],
      [career]
    ),
    ['ai-engineer']
  )
})

test('empty results invalidate comparison selection', () => {
  assert.deepEqual(
    reconcileComparisonIds(['ai-engineer'], []),
    []
  )
})
