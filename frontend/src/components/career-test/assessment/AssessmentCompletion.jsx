import { useEffect, useRef, useState } from 'react'
import { ArrowRight, CircleCheck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useUser } from '../../../context/UserContext'
import { assessmentRepository } from '../../../services/assessment/assessmentRepository'

export default function AssessmentCompletion() {
  const { cvWorkspace: workspaceId } = useUser()
  const { sessionId } = useParams()
  return <CompletionRecord key={JSON.stringify([workspaceId, sessionId])} workspaceId={workspaceId} sessionId={sessionId} />
}

function CompletionRecord({ workspaceId, sessionId }) {
  const [result, setResult] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const heading = useRef(null)

  useEffect(() => {
    let active = true
    assessmentRepository.getCompleted(workspaceId, sessionId).then(
      record => { if (active) setResult({ record }) },
      () => { if (active) setResult({ failed: true }) }
    )
    return () => { active = false }
  }, [workspaceId, sessionId, attempt])

  const record = result?.record
  useEffect(() => { if (result) heading.current?.focus() }, [result])

  if (!record) {
    return (
      <section className="career-test-completion-panel">
        {!result ? <p role="status">Loading your completed assessment...</p> : (
          <>
            <h1 ref={heading} tabIndex={-1}>Completed assessment unavailable</h1>
            <p role="alert">
              {result.failed ? 'This assessment could not be opened.' : 'This assessment was not found in your workspace.'}
            </p>
            <div className="career-test-session-status-actions">
              {result.failed && workspaceId && (
                <button className="career-test-completion-button" type="button" onClick={() => {
                  setResult(null)
                  setAttempt(previous => previous + 1)
                }}>Retry</button>
              )}
              <Link to="..">Back to Assessment</Link>
            </div>
          </>
        )}
      </section>
    )
  }

  const { answeredQuestions, totalQuestions, percentage } = record.progress
  return (
    <section className="career-test-completion-panel" aria-labelledby="assessment-completion-title">
      <span className="career-test-completion-icon"><CircleCheck size={28} aria-hidden="true" /></span>
      <h1 id="assessment-completion-title" ref={heading} tabIndex={-1}>Assessment Completed!</h1>
      <p>You've successfully completed your career assessment.</p>
      <dl className="career-test-completion-summary">
        <div><dt>Questions answered</dt><dd>{answeredQuestions}/{totalQuestions}</dd></div>
        <div><dt>Progress</dt><dd>{percentage}%</dd></div>
      </dl>
      <ViewResultsButton sessionId={record.session.id} />
    </section>
  )
}

function ViewResultsButton({ sessionId }) {
  return (
    <button className="career-test-completion-button" type="button" disabled data-session-id={sessionId}>
      View Results <ArrowRight size={16} aria-hidden="true" />
    </button>
  )
}
