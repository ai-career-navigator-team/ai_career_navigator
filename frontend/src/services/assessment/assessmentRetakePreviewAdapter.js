import { matchesAssessmentDraft, restoreAssessmentDraft } from './assessmentDraft'
import { createPreviewAssessment } from './assessmentPreviewAdapter'
import { AssessmentDraftChangedError, IncompatibleAssessmentCompletionError } from './assessmentRepository'

export function createRetakePreview({ workspaceId, getCompleted, isAuthorized, hasDraft, scenario, revoke }) {
  function makeDraft(session, questionIndex = 0, answers = []) {
    return {
      draftVersion: 1, workspaceId, status: 'in_progress', session, questionIndex,
      currentQuestionId: session.questions[questionIndex].id, updatedAt: session.createdAt,
      revision: crypto.randomUUID(), answers
    }
  }

  const seed = hasDraft ? createPreviewAssessment('isolated-retake-draft', '2026-01-06T12:00:00Z') : null
  let draft = seed ? makeDraft(seed, 2, seed.questions.slice(0, 2).map(question => [question.id, [question.options[0].id]])) : undefined
  const usedIds = new Set(seed ? [seed.id] : [])
  let failedOnce = false

  function requireWorkspace(owner, signal) {
    signal?.throwIfAborted()
    if (!isAuthorized(owner)) throw new Error('Preview workspace is unavailable.')
  }

  return {
    async retakeGenerate(signal) {
      requireWorkspace(workspaceId, signal)
      if (scenario === 'retake-revoked') {
        revoke()
        throw new Error('Synthetic workspace revocation.')
      }
      if (scenario === 'retake-generation-failure' && !failedOnce) {
        failedOnce = true
        throw new Error('Synthetic generation failure.')
      }
      return createPreviewAssessment(`retake-fixture-${crypto.randomUUID()}`, new Date().toISOString())
    },
    retakeRepository: {
      getCompleted,
      async get(owner, id, signal) {
        requireWorkspace(owner, signal)
        return draft?.session.id === id ? draft : undefined
      },
      async getLatest(owner, signal) {
        requireWorkspace(owner, signal)
        return draft
      },
      async startRetake(owner, source, next, expectedDraft, signal) {
        requireWorkspace(owner, signal)
        if (!await getCompleted(owner, source, signal)) throw new IncompatibleAssessmentCompletionError()
        const collides = usedIds.has(next.id) || await getCompleted(owner, next.id, signal)
        requireWorkspace(owner, signal)
        if (!matchesAssessmentDraft(draft, expectedDraft)) throw new AssessmentDraftChangedError()
        if (collides) throw new Error('Synthetic duplicate session ID.')
        if (scenario === 'retake-replacement-failure' && !failedOnce) {
          failedOnce = true
          throw new Error('Synthetic draft write failure.')
        }
        if (scenario === 'retake-conflict' && !failedOnce) {
          failedOnce = true
          draft = { ...draft, revision: crypto.randomUUID() }
          throw new AssessmentDraftChangedError()
        }
        const replacement = makeDraft(next)
        restoreAssessmentDraft(replacement, workspaceId)
        usedIds.add(next.id)
        draft = replacement
        return replacement
      }
    }
  }
}
