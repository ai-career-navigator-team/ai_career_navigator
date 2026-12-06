import { restoreAssessmentConfiguration } from '../components/my-skills/assessment/assessmentConfiguration.js'
import { isAssessmentSession } from '../components/my-skills/assessment/assessmentSession.js'
import { createAssessmentSubmission, isAssessmentSubmissionState } from '../components/my-skills/assessment/assessmentSubmission.js'
import { getAssessmentEvaluation, validateEvaluationEntry } from '../components/my-skills/assessment/assessmentEvaluation.js'
import { validateAssessmentQuestion } from '../components/my-skills/assessment/assessmentQuestionModel.js'

export const ASSESSMENT_RECORD_VERSION = 1
const storeName = 'sessions'

class AssessmentStorageError extends Error {
  constructor(code) {
    super(code)
    this.code = code
  }
}

export function isAssessmentSessionRecord(record, scope) {
  return Boolean(record && record.schemaVersion === ASSESSMENT_RECORD_VERSION && record.scope === scope &&
    isAssessmentSession(record.session) && record.session.scope === scope &&
    record.id === record.session.id && record.skillId === record.session.skillId &&
    Number.isSafeInteger(record.revision) && record.revision > 0 &&
    typeof record.savedAt === 'string' && Number.isFinite(Date.parse(record.savedAt)) &&
    Date.parse(record.savedAt) >= Date.parse(record.session.updatedAt) &&
    isAssessmentSubmissionState(record.submission, record.session))
}

export function snapshotAssessmentSession(session) {
  const {
    version, id, scope, sourceId, sourceVersion, skillId, retakeOf, configuration, status, questionRefs, questions,
    currentQuestionIndex, answers, skippedQuestionIds, flaggedQuestionIds, startedAt, updatedAt, elapsedMs,
  } = session
  return {
    version, id, scope, sourceId, sourceVersion, skillId, status, questionRefs: [...questionRefs],
    ...(retakeOf && { retakeOf }),
    configuration: restoreAssessmentConfiguration(skillId, configuration),
    questions: questions.map((question, index) => validateAssessmentQuestion(question, questionRefs[index], configuration.type)),
    currentQuestionIndex,
    answers: answers.map(answer => answer.kind === 'multiple-choice'
      ? { ...answer, selectedOptionIds: [...answer.selectedOptionIds] } : { ...answer }),
    skippedQuestionIds: [...skippedQuestionIds],
    flaggedQuestionIds: [...flaggedQuestionIds],
    startedAt, updatedAt, elapsedMs,
  }
}

function makeRecord(session, revision, submission) {
  return {
    schemaVersion: ASSESSMENT_RECORD_VERSION, id: session.id, scope: session.scope, skillId: session.skillId,
    revision, savedAt: new Date(Math.max(Date.now(), Date.parse(session.updatedAt))).toISOString(),
    session: snapshotAssessmentSession(session),
    ...(submission && { submission }),
  }
}

function openDatabase(name) {
  return new Promise((resolve, reject) => {
    let request
    try {
      request = globalThis.indexedDB.open(name, 2)
    } catch {
      reject(new AssessmentStorageError('unavailable'))
      return
    }
    let blocked = false
    request.onupgradeneeded = event => {
      const store = event.oldVersion === 0
        ? request.result.createObjectStore(storeName, { keyPath: ['scope', 'id'] })
        : request.transaction.objectStore(storeName)
      if (event.oldVersion === 0) store.createIndex('byScope', 'scope')
      else store.deleteIndex('bySkill')
      store.createIndex('bySkill', ['scope', 'skillId'])
    }
    request.onblocked = () => {
      blocked = true
      reject(new AssessmentStorageError('unavailable'))
    }
    request.onerror = () => reject(new AssessmentStorageError(request.error?.name === 'VersionError' ? 'incompatible' : 'unavailable'))
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => db.close()
      if (blocked) db.close()
      else resolve(db)
    }
  })
}

export function createAssessmentSessionRepository(databaseName, accepts = () => true) {
  function openChannel() {
    try {
      return typeof window === 'undefined' ? null : new BroadcastChannel(`${databaseName}:changes`)
    } catch {
      return null
    }
  }

  function notify(scope) {
    const channel = openChannel()
    try {
      channel?.postMessage(scope)
    } catch {
      // The committed data remains available on refresh and focus.
    } finally {
      channel?.close()
    }
  }

  function validRecord(record, scope) {
    return isAssessmentSessionRecord(record, scope) && accepts(record.session)
  }
  async function run(scope, mode, operation) {
    if (typeof scope !== 'string' || !scope.trim()) throw new AssessmentStorageError('invalid-scope')
    const db = await openDatabase(databaseName)
    try {
      const saved = await new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, mode)
        let result
        let failure
        const complete = value => { result = value }
        function abort(error) {
          failure = typeof error === 'string' ? new AssessmentStorageError(error) : error
          transaction.abort()
        }
        transaction.oncomplete = () => resolve(result)
        transaction.onabort = () => reject(failure ??
          new AssessmentStorageError(transaction.error?.name === 'ConstraintError' ? 'duplicate' : 'unavailable'))
        try {
          operation(transaction.objectStore(storeName), complete, abort)
        } catch (error) {
          abort(error)
        }
      })
      if (mode === 'readwrite') notify(scope)
      return saved
    } catch (error) {
      if (error instanceof AssessmentStorageError) throw error
      throw new AssessmentStorageError('unavailable')
    } finally {
      db.close()
    }
  }

  function compareRevision(scope, id, revision, operation) {
    return run(scope, 'readwrite', (store, complete, abort) => {
      const request = store.get([scope, id])
      request.onsuccess = () => {
        try {
          const record = request.result
          if (!record) { abort('missing'); return }
          if (!validRecord(record, scope)) { abort('incompatible'); return }
          if (record.revision !== revision) { abort('conflict'); return }
          operation(store, record, complete)
        } catch (error) {
          abort(error)
        }
      }
    })
  }

  return {
    subscribe(scope, onChange) {
      const channel = openChannel()
      if (channel) channel.onmessage = event => { if (event.data === scope) onChange() }
      return () => channel?.close()
    },

    list(scope) {
      return run(scope, 'readonly', (store, complete) => {
        const request = store.index('byScope').getAll(scope)
        request.onsuccess = () => {
          const records = request.result.filter(record => validRecord(record, scope))
            .map(record => ({ ...record, session: snapshotAssessmentSession(record.session) }))
          complete({ records, incompatible: request.result.length - records.length })
        }
      })
    },

    get(scope, id) {
      return run(scope, 'readonly', (store, complete, abort) => {
        const request = store.get([scope, id])
        request.onsuccess = () => {
          if (request.result && !validRecord(request.result, scope)) abort('incompatible')
          else complete(request.result ? { ...request.result, session: snapshotAssessmentSession(request.result.session) } : null)
        }
      })
    },

    async create(scope, session) {
      if (session?.scope !== scope || !isAssessmentSession(session) || !accepts(session)) throw new AssessmentStorageError('invalid-session')
      const record = makeRecord(session, 1)
      return run(scope, 'readwrite', (store, complete, abort) => {
        function createIfAvailable() {
          const request = store.index('bySkill').getAll([scope, session.skillId])
          request.onsuccess = () => {
            if (request.result.some(existing => !validRecord(existing, scope) || existing.submission?.status !== 'submitted')) {
              abort('duplicate')
              return
            }
            store.add(record)
            complete(record)
          }
        }

        if (!session.retakeOf) {
          createIfAvailable()
          return
        }
        const request = store.get([scope, session.retakeOf])
        request.onsuccess = () => {
          const previous = request.result
          if (!validRecord(previous, scope) || previous.skillId !== session.skillId ||
              previous.submission?.status !== 'submitted' || getAssessmentEvaluation(previous).status !== 'completed') {
            abort('invalid-retake')
            return
          }
          createIfAvailable()
        }
      })
    },

    async save(scope, session, revision) {
      if (session?.scope !== scope || !isAssessmentSession(session) || !accepts(session)) throw new AssessmentStorageError('invalid-session')
      return compareRevision(scope, session.id, revision, (store, record, complete) => {
        if (['submitting', 'submitted'].includes(record.submission?.status)) throw new AssessmentStorageError('locked')
        const original = record.session
        const { status, currentQuestionIndex, answers, flaggedQuestionIds, skippedQuestionIds, elapsedMs, updatedAt } = session
        const updated = {
          ...original, status, currentQuestionIndex, answers, flaggedQuestionIds, skippedQuestionIds, elapsedMs, updatedAt,
        }
        if (!isAssessmentSession(updated) || elapsedMs < original.elapsedMs ||
            Date.parse(updatedAt) < Date.parse(original.updatedAt)) throw new AssessmentStorageError('invalid-session')
        const saved = makeRecord(updated, revision + 1, record.submission)
        store.put(saved)
        complete(saved)
      })
    },

    saveEvaluation(scope, id, revision, entry) {
      return compareRevision(scope, id, revision, (store, record, complete) => {
        const evaluation = validateEvaluationEntry(entry, record)
        if (!evaluation) {
          throw new AssessmentStorageError('invalid-evaluation')
        }
        if (!isPreviewAssessmentSession(record.session) && getAssessmentEvaluation(record).status === 'completed') {
          throw new AssessmentStorageError('locked')
        }
        const saved = { ...record, revision: revision + 1, evaluation }
        store.put(saved)
        complete(saved)
      })
    },

    discard(scope, id, revision) {
      return compareRevision(scope, id, revision, (store, record) => {
        if (['submitting', 'submitted'].includes(record.submission?.status)) throw new AssessmentStorageError('locked')
        store.delete([scope, id])
      })
    },

    beginSubmission(scope, id, revision) {
      return compareRevision(scope, id, revision, (store, record, complete) => {
        if (['submitting', 'submitted'].includes(record.submission?.status)) throw new AssessmentStorageError('locked')
        const snapshot = createAssessmentSubmission(record.session)
        if (!snapshot) throw new AssessmentStorageError('invalid-session')
        const saved = makeRecord(record.session, revision + 1, { status: 'submitting', snapshot, evaluationStatus: null })
        store.put(saved)
        complete(saved)
      })
    },

    resolveSubmission(scope, id, revision, outcome) {
      return compareRevision(scope, id, revision, (store, record, complete) => {
        if (record.submission?.status !== 'submitting' || !['accepted', 'rejected'].includes(outcome)) {
          throw new AssessmentStorageError('locked')
        }
        const submission = outcome === 'accepted'
          ? { ...record.submission, status: 'submitted', evaluationStatus: 'awaiting-evaluation' }
          : { status: 'failed' }
        const saved = makeRecord(record.session, revision + 1, submission)
        store.put(saved)
        complete(saved)
      })
    },
  }
}

export const isPreviewAssessmentSession = session => session.sourceId === 'development-fixture'
export const assessmentSessionRepository = createAssessmentSessionRepository('ai-career-assessment-sessions', session => !isPreviewAssessmentSession(session))
export const previewSessionRepository = createAssessmentSessionRepository('ai-career-assessment-preview-sessions', isPreviewAssessmentSession)
