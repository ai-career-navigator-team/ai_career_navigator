import { restoreAssessmentConfiguration } from './assessmentConfiguration.js'
import { isAssessmentSession } from './assessmentSession.js'

export const ASSESSMENT_SUBMISSION_VERSION = 1

function copyAnswer(answer) {
  return Object.freeze(answer.kind === 'multiple-choice'
    ? { ...answer, selectedOptionIds: Object.freeze([...answer.selectedOptionIds]) } : { ...answer })
}

export function createAssessmentSubmission(session) {
  if (!isAssessmentSession(session) || session.status !== 'paused') return null
  const answered = new Set(session.answers.map(answer => answer.questionId))
  return Object.freeze({
    schemaVersion: ASSESSMENT_SUBMISSION_VERSION,
    id: session.id,
    sessionId: session.id,
    scope: session.scope,
    skillId: session.skillId,
    configuration: Object.freeze(restoreAssessmentConfiguration(session.skillId, session.configuration)),
    sourceId: session.sourceId,
    sourceVersion: session.sourceVersion,
    questionRefs: Object.freeze([...session.questionRefs]),
    answers: Object.freeze(session.answers.map(copyAnswer)),
    unansweredQuestionRefs: Object.freeze(session.questionRefs.filter(id => !answered.has(id))),
    elapsedMs: session.elapsedMs,
    submittedAt: session.updatedAt,
  })
}

// Compare the allowable snapshot fields with the exact, validated saved attempt.
// Normalize object key order because IndexedDB data may originate from a later client.
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]))
  }
  return value
}

export function isAssessmentSubmission(snapshot, session) {
  const expected = createAssessmentSubmission(session)
  if (!expected || !snapshot) return false
  try {
    return JSON.stringify(canonical(snapshot)) === JSON.stringify(canonical(expected))
  } catch {
    return false
  }
}

export function isAssessmentSubmissionState(entry, session) {
  if (entry === undefined) return true
  if (entry?.status === 'failed') return Object.keys(entry).length === 1
  return ['submitting', 'submitted'].includes(entry?.status) && Object.keys(entry).length === 3 &&
    isAssessmentSubmission(entry.snapshot, session) &&
    entry.evaluationStatus === (entry.status === 'submitted' ? 'awaiting-evaluation' : null)
}

// Provider contract: submit(snapshot) resolves to "accepted" or "rejected".
// Acceptance is idempotent for snapshot.id. Rejection guarantees no acceptance.
// Exceptions and unknown responses leave the journal intact for identical replay.
export async function submitAssessment({ repository, provider, record, onRecord }) {
  if (typeof provider?.submit !== 'function') throw new Error('Submission provider unavailable')
  let pending = record
  if (record.submission?.status !== 'submitting') {
    pending = await repository.beginSubmission(record.scope, record.id, record.revision)
    onRecord(pending)
  } else {
    const latest = await repository.get(record.scope, record.id)
    if (latest?.submission?.status === 'submitted') {
      onRecord(latest)
      return latest
    }
    if (latest?.revision !== record.revision || latest.submission?.status !== 'submitting') {
      const error = new Error('Saved submission changed')
      error.code = 'conflict'
      throw error
    }
    pending = latest
  }

  const snapshot = createAssessmentSubmission(pending.session)
  if (!snapshot) throw new Error('Invalid submission snapshot')
  const outcome = await provider.submit(snapshot)
  if (outcome !== 'accepted' && outcome !== 'rejected') throw new Error('Submission outcome unavailable')
  const saved = await repository.resolveSubmission(pending.scope, pending.id, pending.revision, outcome)
  onRecord(saved)
  return saved
}

export function createPreviewSubmissionProvider(failFirst = false) {
  let rejectNext = failFirst
  return {
    async submit() {
      await new Promise(resolve => setTimeout(resolve, 650))
      if (rejectNext) {
        rejectNext = false
        return 'rejected'
      }
      return 'accepted'
    },
  }
}
