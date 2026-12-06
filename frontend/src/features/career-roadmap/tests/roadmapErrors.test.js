import test from 'node:test'
import assert from 'node:assert/strict'
import {
  getRoadmapErrorPresentation
} from '../models/roadmapErrors.js'

const cases = [
  ['NOT_CONFIGURED', null, 'Generation service unavailable', false],
  ['VALIDATION_ERROR', null, 'Review your roadmap setup', false],
  ['NETWORK_ERROR', null, 'Connection problem', true],
  ['TIMEOUT', null, 'Generation took too long', true],
  ['INVALID_RESPONSE', null, 'Unable to process your roadmap', true],
  ['CANCELLED', null, 'Generation cancelled', false],
  ['HTTP_ERROR', 429, 'Too many requests', true],
  ['HTTP_ERROR', 401, 'Access unavailable', false],
  ['HTTP_ERROR', 403, 'Access unavailable', false],
  ['HTTP_ERROR', 500, 'Roadmap service error', true],
  ['UNKNOWN', null, 'Something went wrong', true]
]

for (const [code, status, title, retryable] of cases) {
  test(`Error presentation: ${code} ${status ?? ''}`, () => {
    const result = getRoadmapErrorPresentation({
      code,
      details: { status }
    })

    assert.equal(result.title, title)
    assert.equal(result.retryable, retryable)
    assert.ok(result.description.length > 0)
  })
}

test('Handle missing error safely', () => {
  const result = getRoadmapErrorPresentation(null)

  assert.equal(result.title, 'Something went wrong')
  assert.equal(result.retryable, true)
})
