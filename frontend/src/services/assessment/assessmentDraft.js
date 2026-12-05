import { isValidAnswer } from './assessmentAnswers'
import { hasPreviewAssessmentVersions, isAssessmentTimestamp, validateAssessmentSession } from './assessmentData'

export class InvalidAssessmentDraftError extends Error {}

export function matchesAssessmentDraft(current, expected) {
  return current?.session.id === expected?.session.id && current?.revision === expected?.revision &&
    current?.updatedAt === expected?.updatedAt
}

export function restoreAssessmentDraft(draft, workspaceId) {
  try {
    if (draft?.draftVersion !== 1 || draft.workspaceId !== workspaceId || draft.status !== 'in_progress' ||
      !import.meta.env.DEV || !hasPreviewAssessmentVersions(draft.session)) {
      throw new Error('Unsupported draft.')
    }

    const session = validateAssessmentSession(draft.session)
    const { questionIndex, currentQuestionId, updatedAt } = draft
    if (!Number.isInteger(questionIndex) || session.questions[questionIndex]?.id !== currentQuestionId ||
      !session.questions[questionIndex] || !isAssessmentTimestamp(updatedAt) ||
      !(Date.parse(updatedAt) >= Date.parse(session.createdAt)) || !Array.isArray(draft.answers)) {
      throw new Error('Invalid draft metadata.')
    }

    const answers = new Map()
    for (const entry of draft.answers) {
      if (!Array.isArray(entry) || entry.length !== 2) throw new Error('Invalid answer entry.')
      const [id, answer] = entry
      const question = session.questions.find(item => item.id === id)
      if (answers.has(id) || !isValidAnswer(question, answer)) throw new Error('Invalid draft answer.')
      answers.set(id, answer)
    }

    return { session, questionIndex, answers, updatedAt, revision: draft.revision }
  } catch {
    throw new InvalidAssessmentDraftError('This saved assessment cannot be opened.')
  }
}
