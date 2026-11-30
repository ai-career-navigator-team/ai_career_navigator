import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import { useUser } from '../../../context/UserContext'
import { subscribeAssessmentDeletion } from '../../../services/assessment/assessmentDeletionEvents'
import { InvalidAssessmentDraftError, restoreAssessmentDraft } from '../../../services/assessment/assessmentDraft'
import { assessmentRepository } from '../../../services/assessment/assessmentRepository'
import { getAssessment, requestAssessment } from '../../../services/assessment/assessmentService'
import AssessmentDeleteControl from './AssessmentDeleteControl'
import AssessmentIntroduction from './introduction/AssessmentIntroduction'
import AssessmentResumeCard from './introduction/AssessmentResumeCard'
import AssessmentStartNewDialog from './introduction/AssessmentStartNewDialog'

export default function Assessment() {
  const { cvWorkspace: workspaceId } = useUser()
  return <AssessmentWorkspace key={workspaceId ?? 'unavailable'} workspaceId={workspaceId} />
}

function AssessmentWorkspace({ workspaceId }) {
  const preparedSessionRef = useOutletContext()
  const navigate = useNavigate()
  const request = useRef(null)
  const startDialog = useRef(null)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)

  useEffect(() => {
    let active = true
    request.current ??= assessmentRepository.getLatest(workspaceId)
      .then(draft => draft ? restoreAssessmentDraft(draft, workspaceId) : null)
    request.current.then(
      draft => { if (active) setResult({ draft }) },
      error => {
        if (active) setResult({
          error: error instanceof InvalidAssessmentDraftError
            ? 'This saved assessment cannot be opened.'
            : 'Unable to check for a saved assessment.'
        })
      }
    )
    return () => { active = false }
  }, [attempt, workspaceId])

  const retry = useCallback(() => {
    request.current = null
    setResult(null)
    setAttempt(previous => previous + 1)
  }, [])

  useEffect(() => {
    if (!workspaceId) return
    let active = true
    const visibleId = result?.draft?.session.id
    async function checkDeleted(sessionId) {
      if (typeof sessionId !== 'string' || (result && sessionId !== visibleId)) return
      try {
        const status = await assessmentRepository.getSessionStatus(workspaceId, sessionId)
        if (active && status === 'deleted') retry()
      } catch {
        // The explicit draft lookup handles a storage failure.
      }
    }

    const unsubscribe = subscribeAssessmentDeletion(workspaceId, checkDeleted)
    const onFocus = () => { if (visibleId) void checkDeleted(visibleId) }
    window.addEventListener('focus', onFocus)
    onFocus()
    return () => {
      active = false
      unsubscribe()
      window.removeEventListener('focus', onFocus)
    }
  }, [result, retry, workspaceId])

  async function startNew(dialog) {
    const session = await requestAssessment().then(getAssessment)
    if (!dialog.isConnected || !dialog.open) return

    const { session: previousSession, updatedAt } = result.draft
    if (session.id === previousSession.id) throw new Error('The new assessment must have a new session ID.')
    await assessmentRepository.remove(workspaceId, previousSession.id, updatedAt)
    if (!dialog.isConnected || !dialog.open) return

    preparedSessionRef.current = { session, workspaceId }
    dialog.close()
    navigate('session')
  }

  return (
    <AssessmentIntroduction>
      {!result && <p role="status">Checking for a saved assessment...</p>}
      {result?.error && (
        <div className="career-test-assessment-draft-status">
          <p role="alert">{result.error}</p>
          <button type="button" onClick={retry}>Retry</button>
        </div>
      )}
      {result && !result.error && !result.draft && (
        <Link className="career-test-introduction-start" to="session">
          Start Assessment
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      )}
      {result?.draft && (
        <>
          <AssessmentResumeCard
            draft={result.draft}
            deleteAction={<AssessmentDeleteControl key={result.draft.session.id} workspaceId={workspaceId}
              sessionId={result.draft.session.id} draft={result.draft} onDeleted={retry} />}
            onStartNew={event => {
              event.currentTarget.focus()
              const dialog = startDialog.current
              dialog.showModal()
              dialog.querySelector('button')?.focus()
            }}
          />
          <AssessmentStartNewDialog dialogRef={startDialog} onStartNew={startNew} />
        </>
      )}
    </AssessmentIntroduction>
  )
}
