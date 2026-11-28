import { isCVWorkspaceActive as isWorkspaceActive } from '../cvWorkspace'
import { getAssessmentProgress, isValidAnswer, validateAssessmentAnswers } from './assessmentAnswers'
import { hasPreviewAssessmentVersions, isAssessmentTimestamp, validateAssessmentSession } from './assessmentData'
import { InvalidAssessmentDraftError, restoreAssessmentDraft } from './assessmentDraft'

const databaseName = 'ai-career-assessments'
// Drafts and completed snapshots share one workspace/session key. Existing drafts
// remain readable without a database upgrade.
const storeName = 'drafts'

function requireWorkspace(workspaceId) {
  if (!isWorkspaceActive(workspaceId)) throw new Error('Assessment workspace is unavailable.')
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1)
    let blocked = false
    request.onupgradeneeded = () => {
      request.result.createObjectStore(storeName, { keyPath: ['workspaceId', 'session.id'] })
    }
    request.onsuccess = () => {
      if (blocked) request.result.close()
      else resolve(request.result)
    }
    request.onerror = () => reject(request.error)
    request.onblocked = () => {
      blocked = true
      reject(new Error('Assessment storage is blocked.'))
    }
  })
}

async function transact(workspaceId, mode, operation) {
  requireWorkspace(workspaceId)
  const db = await openDatabase()

  try {
    requireWorkspace(workspaceId)
    const result = await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode)
      let request
      let failure
      const abort = error => {
        failure = error
        tx.abort()
      }
      tx.oncomplete = () => resolve(request.result)
      tx.onabort = () => reject(failure ?? tx.error ?? new Error('Assessment storage transaction was aborted.'))
      try {
        request = operation(tx.objectStore(storeName), abort)
      } catch (error) {
        abort(error)
      }
    })
    requireWorkspace(workspaceId)
    return result
  } finally {
    db.close()
  }
}

function createDraft(workspaceId, { session, answers, questionIndex }) {
  const { id, schemaVersion, frameworkVersion, questionSetVersion, createdAt, totalQuestionCount, questions } =
    validateAssessmentSession(session)
  const currentQuestion = questions[questionIndex]

  if (!Number.isInteger(questionIndex) || !currentQuestion || !(answers instanceof Map) ||
    !Array.from(answers).every(([questionId, answer]) =>
      isValidAnswer(questions.find(question => question.id === questionId), answer))) {
    throw new Error('Assessment draft is invalid.')
  }

  return {
    draftVersion: 1,
    workspaceId,
    status: 'in_progress',
    session: {
      id, schemaVersion, frameworkVersion, questionSetVersion, createdAt, totalQuestionCount,
      questions: questions.map(({ id, dimension, constructId, type, statement, instructions, required, options, maxResponseLength }) => ({
        id, dimension, constructId, type, statement, instructions, required,
        ...(options && { options: options.map(({ id, label }) => ({ id, label })) }),
        ...(maxResponseLength !== undefined && { maxResponseLength })
      }))
    },
    answers: Array.from(answers, ([questionId, answer]) => [questionId, Array.isArray(answer) ? [...answer] : answer]),
    currentQuestionId: currentQuestion.id,
    questionIndex,
    updatedAt: new Date().toISOString()
  }
}

export class IncompatibleAssessmentCompletionError extends Error {}

export function validateCompletedAssessment(record, workspaceId, sessionId) {
  if (record?.completionVersion !== 1 || record.status !== 'completed' ||
    record.workspaceId !== workspaceId || record.session?.id !== sessionId ||
    !import.meta.env.DEV || !hasPreviewAssessmentVersions(record.session) ||
    !isAssessmentTimestamp(record.completedAt) ||
    !(Date.parse(record.completedAt) >= Date.parse(record.session.createdAt)) ||
    !Array.isArray(record.answers)) {
    throw new IncompatibleAssessmentCompletionError('This completed assessment cannot be opened.')
  }

  let session
  try {
    session = validateAssessmentSession(record.session)
  } catch {
    throw new IncompatibleAssessmentCompletionError('This completed assessment cannot be opened.')
  }
  if (Array.from(record.answers).some(entry => !Array.isArray(entry) || entry.length !== 2)) {
    throw new IncompatibleAssessmentCompletionError('This completed assessment cannot be opened.')
  }
  const answers = new Map(record.answers)
  if (answers.size !== record.answers.length || !validateAssessmentAnswers(session, answers).ready) {
    throw new IncompatibleAssessmentCompletionError('This completed assessment cannot be opened.')
  }

  return { ...record, progress: getAssessmentProgress(session, answers) }
}

function updateRecord(workspaceId, sessionId, update) {
  return transact(workspaceId, 'readwrite', (store, abort) => {
    const key = [workspaceId, sessionId]
    const request = store.get(key)
    request.onsuccess = () => {
      try {
        requireWorkspace(workspaceId)
        update(store, key, request.result)
      } catch (error) {
        abort(error)
      }
    }
    return request
  })
}

export const assessmentRepository = {
  async save(workspaceId, snapshot) {
    requireWorkspace(workspaceId)
    const draft = createDraft(workspaceId, snapshot)
    await updateRecord(workspaceId, draft.session.id, (store, key, current) => {
      if (current?.status === 'completed') throw new Error('This assessment is already completed.')
      store.put(draft)
    })
    return draft
  },
  async complete(workspaceId, snapshot) {
    requireWorkspace(workspaceId)
    const draft = createDraft(workspaceId, snapshot)
    const record = validateCompletedAssessment({
      completionVersion: 1,
      workspaceId,
      session: draft.session,
      answers: draft.answers,
      status: 'completed',
      completedAt: new Date().toISOString()
    }, workspaceId, draft.session.id)

    // A read/write transaction serializes completion and draft writes across tabs.
    const existing = await updateRecord(workspaceId, draft.session.id, (store, key, current) => {
      if (current?.status !== 'completed') store.put(record)
    })
    return existing?.status === 'completed'
      ? validateCompletedAssessment(existing, workspaceId, draft.session.id)
      : record
  },
  async getCompleted(workspaceId, sessionId) {
    const record = await transact(workspaceId, 'readonly', store => store.get([workspaceId, sessionId]))
    return record?.status === 'completed' ? validateCompletedAssessment(record, workspaceId, sessionId) : undefined
  },
  async get(workspaceId, sessionId) {
    return transact(workspaceId, 'readonly', store => store.get([workspaceId, sessionId]))
  },
  async getLatest(workspaceId) {
    const drafts = await transact(workspaceId, 'readonly', store =>
      store.getAll(IDBKeyRange.bound([workspaceId], [workspaceId, []], false, true)))

    // Legacy workspaces may have several drafts. Use the latest valid one, with a stable ID tiebreaker.
    const candidates = drafts.filter(record => record.status !== 'completed').sort((left, right) =>
      (Date.parse(right.updatedAt) || 0) - (Date.parse(left.updatedAt) || 0) ||
      String(left.session.id).localeCompare(String(right.session.id)))

    for (const draft of candidates) {
      try {
        restoreAssessmentDraft(draft, workspaceId)
        return draft
      } catch (error) {
        if (!(error instanceof InvalidAssessmentDraftError)) throw error
      }
    }

    // Preserve the existing recovery screen when the workspace has only invalid drafts.
    return candidates[0]
  },
  async remove(workspaceId, sessionId, expectedUpdatedAt) {
    await updateRecord(workspaceId, sessionId, (store, key, current) => {
      if (current && current.status !== 'completed' && current.updatedAt === expectedUpdatedAt) {
        store.delete(key)
      } else {
        throw new Error('The saved assessment has changed.')
      }
    })
  }
}
