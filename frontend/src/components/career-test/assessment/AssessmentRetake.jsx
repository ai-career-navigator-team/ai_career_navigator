import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { getAssessmentProgress } from '../../../services/assessment/assessmentAnswers'
import { subscribeAssessmentDeletion } from '../../../services/assessment/assessmentDeletionEvents'
import { InvalidAssessmentDraftError, matchesAssessmentDraft, restoreAssessmentDraft } from '../../../services/assessment/assessmentDraft'
import { AssessmentDraftChangedError, assessmentRepository, IncompatibleAssessmentCompletionError } from '../../../services/assessment/assessmentRepository'
import { getAssessment, requestAssessment } from '../../../services/assessment/assessmentService'
import { isCVWorkspaceActive } from '../../../services/cvWorkspace'
import { assessmentSessionPath } from './assessmentSessionRoute'
import AssessmentStartNewDialog from './introduction/AssessmentStartNewDialog'
import AssessmentProgress from './session/AssessmentProgress'

const sourceUnavailable = 'This completed assessment is no longer available for retake.'
const draftChanged = 'Saved progress changed. Check again before continuing.'
const generateAssessment = () => requestAssessment().then(getAssessment)

export default function AssessmentRetake({
  workspaceId, sessionId, isAuthorized = isCVWorkspaceActive, repository = assessmentRepository,
  generateSession = generateAssessment, demonstration = false
}) {
  const navigate = useNavigate()
  const dialogRef = useRef(null)
  const operation = useRef(null)
  const [open, setOpen] = useState(false)
  const [check, setCheck] = useState(null)
  const [replacement, setReplacement] = useState(false)
  const [notice, setNotice] = useState('')
  const draft = check?.draft
  const draftId = draft?.session.id

  useLayoutEffect(() => () => operation.current?.abort(), [workspaceId, sessionId, repository])

  useEffect(() => {
    if (!open || demonstration) return
    const controller = new AbortController()
    const { signal } = controller
    async function checkDeleted(id) {
      const dialog = dialogRef.current
      try {
        if (id === sessionId && await repository.wasCompletedDeleted(workspaceId, id, signal) &&
          !signal.aborted && dialog.open) {
          operation.current?.abort()
          dialog.close()
          setNotice(sourceUnavailable)
        } else if (id && id === draftId && await repository.getSessionStatus(workspaceId, id, signal) === 'deleted' &&
          !signal.aborted && dialog.open) {
          operation.current?.abort()
          setCheck({ error: draftChanged })
          setReplacement(false)
          dialog.querySelector('button')?.focus()
        }
      } catch {
        // The next explicit action rechecks storage.
      }
    }
    const unsubscribe = subscribeAssessmentDeletion(workspaceId, checkDeleted)
    const checkVisible = () => {
      void checkDeleted(sessionId)
      if (draftId) void checkDeleted(draftId)
    }
    window.addEventListener('focus', checkVisible)
    window.addEventListener('pageshow', checkVisible)
    return () => {
      controller.abort()
      unsubscribe()
      window.removeEventListener('focus', checkVisible)
      window.removeEventListener('pageshow', checkVisible)
    }
  }, [open, draftId, demonstration, repository, workspaceId, sessionId])

  function isCurrent(dialog, signal) {
    return dialog.isConnected && dialog.open && !signal.aborted && isAuthorized(workspaceId)
  }

  async function requireSource(signal) {
    const source = await repository.getCompleted(workspaceId, sessionId, signal)
    if (source?.session.id !== sessionId) throw new IncompatibleAssessmentCompletionError()
  }

  function reportCheckFailure(error) {
    if (error instanceof IncompatibleAssessmentCompletionError) {
      setCheck({ error: sourceUnavailable, blocked: true })
    } else if (error instanceof AssessmentDraftChangedError) {
      setCheck({ error: draftChanged })
    } else if (error instanceof InvalidAssessmentDraftError) {
      setCheck({ error: 'This saved assessment cannot be opened. Your saved progress was left in place.' })
    } else {
      return false
    }
    setReplacement(false)
    dialogRef.current.querySelector('button')?.focus()
    return true
  }

  async function checkDraft() {
    operation.current?.abort()
    const controller = new AbortController()
    operation.current = controller
    const { signal } = controller
    const dialog = dialogRef.current
    setCheck(null)
    setReplacement(false)
    try {
      if (!isCurrent(dialog, signal)) return
      await requireSource(signal)
      if (!isCurrent(dialog, signal)) return
      const snapshot = await repository.getLatest(workspaceId, signal)
      if (!isCurrent(dialog, signal)) return
      const saved = snapshot ? restoreAssessmentDraft(snapshot, workspaceId) : null
      setCheck({ snapshot, draft: saved })
    } catch (error) {
      if (isCurrent(dialog, signal) && !reportCheckFailure(error)) {
        setCheck({ error: 'Unable to verify this assessment or check for saved progress.' })
      }
    }
  }

  function openSession(saved, isNew) {
    const { session, questionIndex } = saved
    dialogRef.current.close()
    if (demonstration) {
      setNotice(isNew
        ? 'Demonstration only. A new unanswered draft was created in memory.'
        : `Demonstration only. Resume would open question ${questionIndex + 1} of ${session.totalQuestionCount} with the saved answers.`)
    } else {
      navigate(assessmentSessionPath(session.id))
    }
  }

  async function continueRetake(dialog, resume) {
    const signal = operation.current?.signal
    if (!signal || !isCurrent(dialog, signal)) return
    if (!resume && draft && !replacement) {
      setReplacement(true)
      dialog.querySelector('button')?.focus()
      return
    }

    try {
      await requireSource(signal)
      if (!isCurrent(dialog, signal)) return
      const snapshot = resume
        ? await repository.get(workspaceId, draftId, signal)
        : await repository.getLatest(workspaceId, signal)
      if (!isCurrent(dialog, signal)) return
      if (!matchesAssessmentDraft(snapshot, check.snapshot)) throw new AssessmentDraftChangedError()
      if (resume) {
        const saved = restoreAssessmentDraft(snapshot, workspaceId)
        await requireSource(signal)
        if (isCurrent(dialog, signal)) openSession(saved, false)
        return
      }

      const session = await generateSession(signal)
      if (!isCurrent(dialog, signal)) return
      const created = await repository.startRetake(workspaceId, sessionId, session, check.snapshot, signal)
      if (isCurrent(dialog, signal)) openSession(created, true)
    } catch (error) {
      if (isCurrent(dialog, signal) && !reportCheckFailure(error)) throw error
    }
  }

  return (
    <>
      <button
        className="career-test-completion-button career-test-results-retake"
        type="button"
        aria-haspopup="dialog"
        disabled={!isAuthorized(workspaceId)}
        onClick={event => {
          if (!isAuthorized(workspaceId) || dialogRef.current.open) return
          event.currentTarget.focus()
          setNotice('')
          setOpen(true)
          dialogRef.current.showModal()
          dialogRef.current.querySelector('button')?.focus()
          void checkDraft()
        }}
      >
        <RotateCcw size={16} aria-hidden="true" /> Retake Assessment
      </button>
      {notice && <p className="career-test-results-action-status" role="status">{notice}</p>}
      <AssessmentStartNewDialog
        dialogRef={dialogRef}
        title={replacement ? 'Replace your saved assessment?' : draft ? 'Assessment in Progress' : 'Retake Assessment?'}
        description={replacement
          ? 'Starting a new assessment will replace your unfinished progress.'
          : draft
            ? 'You have an unfinished assessment. Resume it or start a new assessment.'
            : 'Start a new career assessment to discover how your interests, strengths, and preferences have evolved.'}
        confirmLabel={replacement ? 'Replace and Start New' : 'Start New Assessment'}
        checking={!check}
        checkError={check?.error}
        onRetry={check?.blocked ? undefined : checkDraft}
        onResume={draft && !replacement ? dialog => continueRetake(dialog, true) : undefined}
        onStartNew={dialog => continueRetake(dialog, false)}
        onDismiss={() => operation.current?.abort()}
        onClose={() => {
          operation.current?.abort()
          setOpen(false)
        }}
        allowCancelWhileStarting
      >
        {draft && !replacement ? (
          <div className="career-test-save-exit-progress">
            <AssessmentProgress currentQuestion={draft.questionIndex + 1} progress={getAssessmentProgress(draft.session, draft.answers)} />
            <p>Last saved <time dateTime={draft.updatedAt}>{new Date(draft.updatedAt).toLocaleString()}</time></p>
          </div>
        ) : <p>Your previous assessment results will be preserved.</p>}
      </AssessmentStartNewDialog>
    </>
  )
}
