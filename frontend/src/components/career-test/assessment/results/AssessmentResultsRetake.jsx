import { useLayoutEffect, useRef, useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { InvalidAssessmentDraftError, restoreAssessmentDraft } from '../../../../services/assessment/assessmentDraft'
import { AssessmentDraftChangedError, assessmentRepository } from '../../../../services/assessment/assessmentRepository'
import { getAssessment, requestAssessment } from '../../../../services/assessment/assessmentService'
import AssessmentStartNewDialog from '../introduction/AssessmentStartNewDialog'

export default function AssessmentResultsRetake({
  workspaceId, sessionId, canRetake, repository = assessmentRepository, demonstration = false
}) {
  const navigate = useNavigate()
  const dialogRef = useRef(null)
  const operation = useRef(null)
  const [draftCheck, setDraftCheck] = useState(null)
  const [confirmReplacement, setConfirmReplacement] = useState(false)
  const [notice, setNotice] = useState('')

  function cancel() {
    operation.current?.abort()
    operation.current = null
  }

  useLayoutEffect(() => () => {
    operation.current?.abort()
    operation.current = null
  }, [workspaceId, sessionId, canRetake])

  function isCurrent(dialog, signal) {
    return dialog.isConnected && dialog.open && !signal.aborted && canRetake()
  }

  async function checkDraft() {
    cancel()
    const controller = new AbortController()
    operation.current = controller
    const dialog = dialogRef.current
    setDraftCheck(null)
    setConfirmReplacement(false)
    try {
      if (!canRetake()) return dialog.close()
      const draft = await repository.getLatest(workspaceId)
      if (!isCurrent(dialog, controller.signal)) return
      if (draft) restoreAssessmentDraft(draft, workspaceId)
      setDraftCheck({ draft })
    } catch (error) {
      if (!isCurrent(dialog, controller.signal)) return
      setDraftCheck({
        error: error instanceof InvalidAssessmentDraftError
          ? 'This saved assessment cannot be opened. Your saved progress was left in place.'
          : 'Unable to check for a saved assessment.'
      })
    }
  }

  function openSession(id, isNew) {
    if (!canRetake()) return
    dialogRef.current.close()
    if (demonstration) {
      setNotice(isNew
        ? 'Demonstration only. A new unanswered draft was created in memory.'
        : 'Demonstration only. This action would open your saved assessment.')
    } else {
      navigate(`/career-test/assessment/session?resume=${encodeURIComponent(id)}`)
    }
  }

  async function start(dialog) {
    const draft = draftCheck?.draft
    if (draft && !confirmReplacement) {
      setConfirmReplacement(true)
      dialog.querySelector('button')?.focus()
      return
    }

    const signal = operation.current?.signal
    if (!signal || !isCurrent(dialog, signal)) return
    try {
      const session = await getAssessment(await requestAssessment())
      if (!isCurrent(dialog, signal)) return
      await repository.startRetake(workspaceId, sessionId, session, draft, signal)
      if (isCurrent(dialog, signal)) openSession(session.id, true)
    } catch (error) {
      if (!isCurrent(dialog, signal)) return
      if (!(error instanceof AssessmentDraftChangedError)) throw error
      setDraftCheck({ error: 'Saved progress changed. Check again before starting a new assessment.' })
    }
  }

  return (
    <>
      <button
        className="career-test-completion-button career-test-results-retake"
        type="button"
        aria-haspopup="dialog"
        disabled={!canRetake()}
        onClick={event => {
          event.currentTarget.focus()
          setNotice('')
          dialogRef.current.showModal()
          dialogRef.current.querySelector('button')?.focus()
          checkDraft()
        }}
      >
        <RotateCcw size={16} aria-hidden="true" /> Retake Assessment
      </button>
      {notice && <p className="career-test-results-action-status" role="status">{notice}</p>}
      <AssessmentStartNewDialog
        dialogRef={dialogRef}
        title={confirmReplacement ? 'Replace your saved assessment?' : 'Retake Assessment'}
        description={confirmReplacement
          ? 'Starting a new assessment will replace your unfinished progress. Your completed assessments and results are kept.'
          : draftCheck?.draft
            ? 'You have an unfinished assessment. Resume it or start a new assessment.'
            : 'A new assessment starts with unanswered questions. Your completed assessments and results are kept.'}
        confirmLabel={confirmReplacement ? 'Replace and Start New' : 'Start New Assessment'}
        checking={!draftCheck}
        checkError={draftCheck?.error}
        onRetry={checkDraft}
        onResume={draftCheck?.draft && !confirmReplacement ? () => openSession(draftCheck.draft.session.id, false) : undefined}
        onStartNew={start}
        onDismiss={cancel}
        onClose={cancel}
        allowCancelWhileStarting
      />
    </>
  )
}
