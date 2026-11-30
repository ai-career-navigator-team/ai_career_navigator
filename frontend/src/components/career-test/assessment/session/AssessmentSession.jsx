import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { useUser } from '../../../../context/UserContext'
import { getAssessmentProgress, updateAssessmentAnswer, validateAssessmentAnswers } from '../../../../services/assessment/assessmentAnswers'
import { subscribeAssessmentDeletion } from '../../../../services/assessment/assessmentDeletionEvents'
import { InvalidAssessmentDraftError, restoreAssessmentDraft } from '../../../../services/assessment/assessmentDraft'
import { assessmentRepository } from '../../../../services/assessment/assessmentRepository'
import { getAssessment, requestAssessment } from '../../../../services/assessment/assessmentService'
import AssessmentDeleteControl from '../AssessmentDeleteControl'
import AssessmentSubmitDialog from './AssessmentSubmitDialog'
import { completionPath } from '../assessmentCompletionRoute'
import AssessmentIncompleteDialog from './AssessmentIncompleteDialog'
import AssessmentProgress from './AssessmentProgress'
import AssessmentQuestion from './AssessmentQuestion'
import AssessmentSaveExitDialog from './AssessmentSaveExitDialog'
import AssessmentSessionHeader from './AssessmentSessionHeader'
import AssessmentSessionNavigation from './AssessmentSessionNavigation'

function AssessmentSessionContent({ initial, workspaceId }) {
  const { session } = initial
  const navigate = useNavigate()
  const [answers, setAnswers] = useState(() => initial.answers ?? new Map())
  const [questionIndex, setQuestionIndex] = useState(initial.questionIndex ?? 0)
  const [validation, setValidation] = useState(null)
  const heading = useRef(null)
  const saveDialog = useRef(null)
  const submitDialog = useRef(null)
  const submitTrigger = useRef(null)
  const submitting = useRef(false)
  const completionChannel = useRef(null)
  const [submissionState, setSubmissionState] = useState('idle')
  const incompleteDialog = useRef(null)
  const previousQuestionIndex = useRef(questionIndex)
  const lastQuestionIndex = session.questions.length - 1
  const question = session.questions[questionIndex]
  const progress = getAssessmentProgress(session, answers)

  useLayoutEffect(() => {
    if (previousQuestionIndex.current !== questionIndex) {
      previousQuestionIndex.current = questionIndex
      heading.current?.focus()
    }
  }, [questionIndex])

  useEffect(() => {
    let active = true
    async function checkSessionStatus() {
      try {
        const status = await assessmentRepository.getSessionStatus(workspaceId, session.id)
        if (!active) return
        if (status === 'completed') navigate(completionPath(session.id), { replace: true })
        if (status === 'deleted') navigate('/career-test/assessment', { replace: true })
      } catch {
        // Submission and explicit reopening handle storage failures.
      }
    }

    const channel = typeof BroadcastChannel === 'undefined'
      ? null
      : new BroadcastChannel(`ai-career-assessment-completion-${workspaceId}`)
    completionChannel.current = channel
    if (channel) channel.onmessage = event => {
      if (event.data === session.id) void checkSessionStatus()
    }
    const unsubscribe = subscribeAssessmentDeletion(workspaceId, id => {
      if (id === session.id) void checkSessionStatus()
    })
    window.addEventListener('focus', checkSessionStatus)
    void checkSessionStatus()
    return () => {
      active = false
      completionChannel.current = null
      channel?.close()
      unsubscribe()
      window.removeEventListener('focus', checkSessionStatus)
    }
  }, [navigate, session.id, workspaceId])

  function moveQuestion(delta) {
    setValidation(null)
    setQuestionIndex(previous => Math.max(0, Math.min(lastQuestionIndex, previous + delta)))
  }

  function validate(event) {
    const result = validateAssessmentAnswers(session, answers)
    setValidation(result)
    event.currentTarget.focus()
    if (result.ready) {
      setSubmissionState('idle')
      submitTrigger.current = event.currentTarget
      submitDialog.current.showModal()
    } else {
      const dialog = incompleteDialog.current
      dialog.showModal()
      dialog.querySelector('button')?.focus()
    }
  }

  async function confirmSubmission() {
    if (submitting.current) return
    const dialog = submitDialog.current
    submitting.current = true
    setSubmissionState('pending')

    try {
      if (!validateAssessmentAnswers(session, answers).ready) throw new Error('Invalid assessment answers.')
      const completed = await assessmentRepository.complete(workspaceId, { session, answers, questionIndex })
      completionChannel.current?.postMessage(session.id)
      if (dialog.isConnected) navigate(completionPath(completed.session.id), { replace: true })
    } catch {
      if (dialog.isConnected) setSubmissionState('failed')
    } finally {
      submitting.current = false
    }
  }

  function reviewQuestion(index) {
    incompleteDialog.current.close()
    setValidation(null)

    if (index === questionIndex) heading.current?.focus()
    else setQuestionIndex(index)
  }

  return (
    <>
      <AssessmentSessionHeader deleteAction={<AssessmentDeleteControl workspaceId={workspaceId} sessionId={session.id}
        draft={initial.updatedAt ? initial : null} disabled={submissionState === 'pending'}
        onDeleted={() => navigate('/career-test/assessment', { replace: true })} />} />
      <AssessmentProgress currentQuestion={questionIndex + 1} progress={progress} />
      <AssessmentQuestion
        key={question.id}
        number={questionIndex + 1}
        question={question}
        headingRef={heading}
        isPreview={import.meta.env.DEV}
        answer={answers.get(question.id)}
        onAnswerChange={value => {
          if (submitting.current) return
          setValidation(null)
          setAnswers(previous => updateAssessmentAnswer(session, previous, question.id, value))
        }}
      />
      <AssessmentSessionNavigation
        isFirst={questionIndex === 0}
        isLast={questionIndex === lastQuestionIndex}
        onPrevious={() => moveQuestion(-1)}
        onNext={() => moveQuestion(1)}
        onValidate={validate}
        onSaveExit={event => {
          if (submitting.current) return
          event.currentTarget.focus()
          const dialog = saveDialog.current
          dialog.showModal()
          dialog.querySelector('button')?.focus()
        }}
      />
      <AssessmentIncompleteDialog
        dialogRef={incompleteDialog}
        progress={progress}
        validation={validation}
        onReview={reviewQuestion}
      />
      <AssessmentSubmitDialog
        dialogRef={submitDialog}
        progress={progress}
        state={submissionState}
        onConfirm={confirmSubmission}
        onClose={() => {
          if (!submitDialog.current?.open) submitTrigger.current?.focus()
        }}
      />
      <AssessmentSaveExitDialog
        dialogRef={saveDialog}
        progress={progress}
        onSave={() => assessmentRepository.save(workspaceId, { session, answers, questionIndex })}
        onSaved={() => navigate('..')}
      />
    </>
  )
}

export default function AssessmentSession() {
  const { cvWorkspace: workspaceId } = useUser()
  const [params] = useSearchParams()
  const resumeId = params.get('resume')

  return (
    <AssessmentSessionWorkspace
      key={JSON.stringify([workspaceId, resumeId])}
      workspaceId={workspaceId}
      resumeId={resumeId}
    />
  )
}

class AssessmentEntryError extends Error {}

async function initializeAssessment(workspaceId, resumeId, preparedSession) {
  if (resumeId !== null) {
    const draft = resumeId && await assessmentRepository.get(workspaceId, resumeId)
    if (!draft) throw new AssessmentEntryError('The saved assessment could not be found.')
    if (draft.status === 'completed') return { completedId: resumeId }
    return restoreAssessmentDraft(draft, workspaceId)
  }

  const prepared = preparedSession.current
  preparedSession.current = null
  if (prepared && prepared.workspaceId === workspaceId) return { session: prepared.session }

  if (await assessmentRepository.getLatest(workspaceId)) {
    throw new AssessmentEntryError('Return to Assessment to open your saved progress.')
  }

  return { session: await getAssessment(await requestAssessment()) }
}

function AssessmentSessionWorkspace({ workspaceId, resumeId }) {
  const preparedSession = useOutletContext()
  const request = useRef(null)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState(null)

  useEffect(() => {
    // Reuse the pending request when StrictMode replays the effect.
    request.current ??= initializeAssessment(workspaceId, resumeId, preparedSession)
    let active = true

    request.current.then(
      initial => { if (active) setResult({ initial }) },
      error => {
        if (active) setResult({
          error: error instanceof InvalidAssessmentDraftError || error instanceof AssessmentEntryError
            ? error.message
            : 'Please try again.'
        })
      }
    )

    return () => { active = false }
  }, [attempt, workspaceId, resumeId, preparedSession])

  function retry() {
    request.current = null
    setResult(null)
    setAttempt(previous => previous + 1)
  }

  if (result?.initial?.completedId) {
    return <Navigate to={completionPath(result.initial.completedId)} replace />
  }

  return (
    <section className="career-test-session" aria-labelledby="assessment-session-title">
      {!result?.initial && <AssessmentSessionHeader />}
      {!result && (
        <div className="career-test-session-status" role="status">
          <span className="career-test-session-spinner" aria-hidden="true" />
          <h2>{resumeId === null ? 'Generating your assessment...' : 'Resuming your assessment...'}</h2>
          <p>{resumeId === null ? 'Preparing your personalized career questions.' : 'Loading your saved progress.'}</p>
        </div>
      )}
      {result?.error && (
        <div className="career-test-session-status">
          <div role="alert">
            <h2>{resumeId === null ? 'Unable to generate your assessment.' : 'Unable to resume your assessment.'}</h2>
            <p>{result.error}</p>
          </div>
          <div className="career-test-session-status-actions">
            <button type="button" onClick={retry}>Retry</button>
            <Link to="..">Back to Assessment</Link>
          </div>
        </div>
      )}
      {result?.initial && (
        <AssessmentSessionContent key={result.initial.session.id} initial={result.initial} workspaceId={workspaceId} />
      )}
    </section>
  )
}
