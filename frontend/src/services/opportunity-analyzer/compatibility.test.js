import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calculateCompatibility, getCompatibilitySources, compatibilityDimension } from './compatibility.js'
const req = (id, importance = 'required', category = 'technical') => ({ id, importance, category })
const match = (requirementId, status) => ({ requirementId, status })
test('weighted score is deterministic', () => {
  const result = calculateCompatibility([req('a'), req('b', 'preferred')], [match('a', 'matched'), match('b', 'not_matched')])
  assert.equal(result.score, 75)
  assert.equal(result.coverage, 100)
})
test('partial match receives half credit', () => assert.equal(calculateCompatibility([req('a')], [match('a', 'partial_match')]).score, 50))
test('unknown is not a mismatch and low coverage withholds score', () => {
  const result = calculateCompatibility([req('a'), req('b')], [match('a', 'matched'), match('b', 'unknown')])
  assert.equal(result.score, null)
  assert.equal(result.coverage, 50)
})
test('empty requirements never produce a score', () => assert.equal(calculateCompatibility([], []).score, null))
test('confirmed mismatches can score zero', () => assert.equal(calculateCompatibility([req('a')], [match('a', 'not_matched')]).score, 0))
test('duplicate requirements and comparisons are rejected', () => {
  assert.throws(() => calculateCompatibility([req('a'), req('a')], []))
  assert.throws(() => calculateCompatibility([req('a')], [match('a', 'matched'), match('a', 'matched')]))
})
test('unknown requirement references are rejected', () => assert.throws(() => calculateCompatibility([req('a')], [match('b', 'matched')])))
test('eligibility and documents are excluded', () => {
  assert.equal(compatibilityDimension('eligibility'), null)
  assert.equal(calculateCompatibility([req('a', 'required', 'documents')], []).totalCount, 0)
})
test('requested sources are not automatically authorized', () => assert.equal(getCompatibilitySources(['profile'])[0].available, false))
test('trusted availability requires authorization and verification', () => {
  assert.equal(getCompatibilitySources(['profile'], { profile: { authorized: true, available: true } })[0].available, false)
  assert.equal(getCompatibilitySources(['profile'], { profile: { authorized: true, available: true, verified: true } })[0].available, true)
})
test('revocation overrides availability', () => assert.equal(getCompatibilitySources(['profile'], { profile: { authorized: true, available: true, verified: true, revoked: true } })[0].status, 'revoked'))
test('unrequested sources cannot contribute', () => assert.equal(getCompatibilitySources([], { profile: { authorized: true, available: true, verified: true } })[0].available, false))
test('invalid statuses and importance are rejected', () => {
  assert.throws(() => calculateCompatibility([req('a', 'invalid')], []))
  assert.throws(() => calculateCompatibility([req('a')], [match('a', 'invalid')]))
})
