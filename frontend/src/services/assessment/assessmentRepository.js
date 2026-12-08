import { validateArchiveEntry } from '../careerGuidance/careerGuidanceArchive'
import { isCVWorkspaceActive as isWorkspaceActive } from '../cvWorkspace'
import { getAssessmentProgress, isValidAnswer, validateAssessmentAnswers } from './assessmentAnswers'
import { hasPreviewAssessmentVersions, isAssessmentTimestamp, validateAssessmentSession } from './assessmentData'
import { InvalidAssessmentDraftError, matchesAssessmentDraft, restoreAssessmentDraft } from './assessmentDraft'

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

async function transact(workspaceId, mode, operation, signal) {
  signal?.throwIfAborted()
  requireWorkspace(workspaceId)
  const db = await openDatabase()

  try {
    requireWorkspace(workspaceId)
    signal?.throwIfAborted()
    const result = await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode)
      let request
      let failure
      const abort = error => {
        failure = error
        tx.abort()
      }
      const cancel = () => {
        try { abort(signal.reason) } catch (error) {
          if (error.name !== 'InvalidStateError') throw error
        }
      }
      tx.oncomplete = () => {
        signal?.removeEventListener('abort', cancel)
        resolve(request.result)
      }
      tx.onabort = () => {
        signal?.removeEventListener('abort', cancel)
        reject(failure ?? tx.error ?? new Error('Assessment storage transaction was aborted.'))
      }
      signal?.addEventListener('abort', cancel, { once: true })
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
    updatedAt: new Date().toISOString(),
    revision: crypto.randomUUID()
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

function updateRecord(workspaceId, sessionId, update, signal) {
  return transact(workspaceId, 'readwrite', (store, abort) => {
    const key = [workspaceId, sessionId]
    const request = store.get(key)
    request.onsuccess = () => {
      try {
        requireWorkspace(workspaceId)
        update(store, key, request.result, abort)
      } catch (error) {
        abort(error)
      }
    }
    return request
  }, signal)
}

function readWorkspace(store, workspaceId) {
  return store.getAll(IDBKeyRange.bound([workspaceId], [workspaceId, []], false, true))
}

function latestDraft(records, workspaceId) {
  // Legacy workspaces may have several drafts. Keep the existing recovery behavior.
  const candidates = records.filter(record => !['completed', 'replaced', 'deleted'].includes(record.status)).sort((left, right) =>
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
  return candidates[0]
}

export class AssessmentDraftChangedError extends Error {}
export class CompletedAssessmentChangedError extends Error {}

export function createCompletedDeletionMarker(workspaceId, sessionId, current, expected) {
  if (!expected || expected.sessionId !== sessionId || !current || current.workspaceId !== workspaceId ||
      current.session?.id !== sessionId) throw new CompletedAssessmentChangedError()
  if (current.status === 'deleted' && current.completed === true) return null
  if (current.status !== 'completed' || current.completedAt !== expected.completedAt ||
      current.revision !== expected.revision ||
      ['schemaVersion', 'frameworkVersion', 'questionSetVersion'].some(key => current.session[key] !== expected[key])) {
    throw new CompletedAssessmentChangedError()
  }
  validateCompletedAssessment(current, workspaceId, sessionId)
  return { workspaceId, session: { id: sessionId }, status: 'deleted', completed: true }
}

export function createAssessmentDeletionMarker(workspaceId, sessionId, current, expected) {
  if (typeof sessionId !== 'string' || !sessionId.trim()) throw new Error('Invalid assessment identity.')
  if (current && (current.workspaceId !== workspaceId || current.session?.id !== sessionId)) {
    throw new AssessmentDraftChangedError('The assessment identity has changed.')
  }
  if (current?.status === 'deleted') return null
  if (current ? current.status !== 'in_progress' ||
      !expected || current.updatedAt !== expected.updatedAt || current.revision !== expected.revision
    : expected !== null) {
    throw new AssessmentDraftChangedError('The assessment has changed.')
  }
  if (current) restoreAssessmentDraft(current, workspaceId)
  return { workspaceId, session: { id: sessionId }, status: 'deleted' }
}

export const assessmentRepository = {
  async readGuidanceArchive(workspaceId, signal) {
    const records = await transact(workspaceId, 'readonly', store => readWorkspace(store, workspaceId), signal)
    return records.filter(record => record.status === 'completed' && record.guidanceArchive).flatMap(record => {
      validateCompletedAssessment(record, workspaceId, record.session.id)
      return record.guidanceArchive.map(item => validateArchiveEntry(item, record.session.id))
    })
  },
  async writeGuidanceArchive(workspaceId, sessionId, item, expectedRevision, signal) {
    await updateRecord(workspaceId, sessionId, (store, key, current, abort) => {
      validateCompletedAssessment(current, workspaceId, sessionId)
      const archive = current.guidanceArchive ?? []
      const validated = validateArchiveEntry(item, sessionId)
      const previous = archive.find(entry => entry.id === item.id)
      if ((previous?.revision ?? null) !== expectedRevision) throw new Error('Archive changed.')
      if (!previous && archive.length >= 100) throw new Error('Archive limit reached.')
      store.put({ ...current, guidanceArchive: [...archive.filter(entry => entry.id !== item.id), validated] }).onsuccess = () => {
        try { requireWorkspace(workspaceId) } catch (error) { abort(error) }
      }
    }, signal)
  },

  async readGuidanceProgress(workspaceId, sessionId, signal) {
    const record = await transact(
      workspaceId,
      'readonly',
      store => store.get([workspaceId, sessionId]),
      signal
    )

    validateCompletedAssessment(record, workspaceId, sessionId)
    return record.guidanceProgress ?? []
  },

  async writeGuidanceProgress(
    workspaceId,
    sessionId,
    planKey,
    progress,
    expectedRevision,
    signal
  ) {
    const revision = crypto.randomUUID()

    await updateRecord(workspaceId, sessionId, (store, key, current, abort) => {
      validateCompletedAssessment(current, workspaceId, sessionId)

      const plans = current.guidanceProgress ?? []
      const existing = plans.find(plan => plan.key === planKey)

      if ((existing?.revision ?? null) !== expectedRevision) {
        throw new Error('Guidance progress has changed.')
      }

      const next = [
        ...plans.filter(plan => plan.key !== planKey),
        { key: planKey, revision, progress }
      ]

      store.put({
        ...current,
        guidanceProgress: next
      }).onsuccess = () => {
        try {
          requireWorkspace(workspaceId)
        } catch (error) {
          abort(error)
        }
      }
    }, signal)

    return revision
  },

  async save(workspaceId, snapshot) {
    requireWorkspace(workspaceId)
    const draft = createDraft(workspaceId, snapshot)
    await updateRecord(workspaceId, draft.session.id, (store, key, current) => {
      if (current?.status === 'completed') throw new Error('This assessment is already completed.')
      if (current?.status === 'deleted') throw new AssessmentDraftChangedError('This assessment has been deleted.')
      if (current?.status === 'replaced') throw new AssessmentDraftChangedError('This assessment has been replaced.')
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
      revision: crypto.randomUUID(),
      completedAt: new Date().toISOString()
    }, workspaceId, draft.session.id)

    // A read/write transaction serializes completion and draft writes across tabs.
    const existing = await updateRecord(workspaceId, draft.session.id, (store, key, current) => {
      if (current?.status === 'deleted') throw new AssessmentDraftChangedError('This assessment has been deleted.')
      if (current?.status === 'replaced') throw new AssessmentDraftChangedError('This assessment has been replaced.')
      if (current?.status !== 'completed') store.put(record)
    })
    return existing?.status === 'completed'
      ? validateCompletedAssessment(existing, workspaceId, draft.session.id)
      : record
  },
  async getCompleted(workspaceId, sessionId, signal) {
    const record = await transact(workspaceId, 'readonly', store => store.get([workspaceId, sessionId]), signal)
    return record?.status === 'completed' ? validateCompletedAssessment(record, workspaceId, sessionId) : undefined
  },
  async listCompleted(workspaceId, signal) {
    const records = await transact(workspaceId, 'readonly', store => readWorkspace(store, workspaceId), signal)
    const assessments = []
    let incompatibleCount = 0
    for (const record of records) {
      if (record.status !== 'completed') continue
      try {
        const { session, completedAt, progress, revision } = validateCompletedAssessment(record, workspaceId, record.session.id)
        const { id: sessionId, schemaVersion, frameworkVersion, questionSetVersion } = session
        assessments.push({ sessionId, completedAt, revision, ...progress, schemaVersion, frameworkVersion, questionSetVersion })
      } catch (error) {
        if (!(error instanceof IncompatibleAssessmentCompletionError)) throw error
        incompatibleCount++
      }
    }
    return { assessments, incompatibleCount }
  },
  async get(workspaceId, sessionId, signal) {
    const record = await transact(workspaceId, 'readonly', store => store.get([workspaceId, sessionId]), signal)
    return ['replaced', 'deleted'].includes(record?.status) ? undefined : record
  },
  async getSessionStatus(workspaceId, sessionId, signal) {
    const record = await transact(workspaceId, 'readonly', store => store.get([workspaceId, sessionId]), signal)
    if (record?.status === 'completed') validateCompletedAssessment(record, workspaceId, sessionId)
    return record?.status
  },
  async getLatest(workspaceId, signal) {
    const records = await transact(workspaceId, 'readonly', store => readWorkspace(store, workspaceId), signal)
    return latestDraft(records, workspaceId)
  },
  async startRetake(workspaceId, completedId, session, expectedDraft, signal) {
    const next = createDraft(workspaceId, { session, answers: new Map(), questionIndex: 0 })
    restoreAssessmentDraft(next, workspaceId)

    await transact(workspaceId, 'readwrite', (store, abort) => {
      const request = readWorkspace(store, workspaceId)
      request.onsuccess = () => {
        try {
          requireWorkspace(workspaceId)
          const records = request.result
          validateCompletedAssessment(records.find(record => record.session.id === completedId), workspaceId, completedId)
          const current = latestDraft(records, workspaceId)
          if (!matchesAssessmentDraft(current, expectedDraft)) {
            throw new AssessmentDraftChangedError('Saved progress changed. Check for a draft again.')
          }
          if (current) restoreAssessmentDraft(current, workspaceId)

          if (current) {
            // Discard saved answers and prevent a stale tab from writing this session again.
            store.put({ workspaceId, session: { id: current.session.id }, status: 'replaced' })
          }
          store.add(next).onsuccess = () => {
            try { requireWorkspace(workspaceId) } catch (error) { abort(error) }
          }
        } catch (error) {
          abort(error)
        }
      }
      return request
    }, signal)
    return next
  },
  async remove(workspaceId, sessionId, expectedUpdatedAt) {
    await updateRecord(workspaceId, sessionId, (store, key, current) => {
      if (current?.status === 'in_progress' && current.updatedAt === expectedUpdatedAt) {
        store.delete(key)
      } else {
        throw new Error('The saved assessment has changed.')
      }
    })
  },
  async wasCompletedDeleted(workspaceId, sessionId, signal) {
    const record = await transact(workspaceId, 'readonly', store => store.get([workspaceId, sessionId]), signal)
    return record?.status === 'deleted' && record.completed === true
  },
  async deleteCompleted(workspaceId, sessionId, expected, signal) {
    await updateRecord(workspaceId, sessionId, (store, key, current, abort) => {
      const marker = createCompletedDeletionMarker(workspaceId, sessionId, current, expected)
      if (!marker) return
      store.put(marker).onsuccess = () => {
        try { requireWorkspace(workspaceId) } catch (error) { abort(error) }
      }
    }, signal)
  },
  async deleteInProgress(workspaceId, sessionId, expected, signal) {
    await updateRecord(workspaceId, sessionId, (store, key, current, abort) => {
      const marker = createAssessmentDeletionMarker(workspaceId, sessionId, current, expected)
      if (!marker) return
      store.put(marker).onsuccess = () => {
        try { requireWorkspace(workspaceId) } catch (error) { abort(error) }
      }
    }, signal)
  }
}
