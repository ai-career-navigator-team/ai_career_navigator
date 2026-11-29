import assert from 'node:assert/strict'
import test from 'node:test'
import { emptyResumeSelection, resumeContext } from './resumeContext.js'

test('only an explicitly consented saved résumé is included in the request', () => {
  assert.deepEqual(resumeContext(emptyResumeSelection), {})
  assert.deepEqual(resumeContext({ id: 'selected', consent: false }), {})
  assert.deepEqual(resumeContext({ id: '', consent: true }), {})
  assert.deepEqual(resumeContext({ id: 'selected', consent: true }), {
    resume_context: { resume_id: 'selected', consent: true }
  })
})
