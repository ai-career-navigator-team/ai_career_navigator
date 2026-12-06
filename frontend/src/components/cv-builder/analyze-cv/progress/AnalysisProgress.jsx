import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Circle, CircleAlert, FileText, LoaderCircle } from 'lucide-react'
import animatedMascot from '../../../../assets/dashboard-mascot.gif'
import staticMascot from '../../../../assets/mascot.webp'
import { CVDialog } from '../../my-cvs/CVManagementDialog'
import { analysisStages, isAnalysisActive } from '../analysisReducer'
import AnalysisProgressBar from './AnalysisProgressBar'

const icons = { Completed: CheckCircle2, Processing: LoaderCircle, Pending: Circle, Failed: CircleAlert }
const errors = {
  'invalid-result': ['Unable to open analysis results', 'The result did not pass validation. Your CV and settings are still available.'],
  processing: ["Something went wrong", "We couldn't complete your CV analysis. Please try again."],
  unreadable: ['Unable to read your CV', "We couldn't extract enough readable content from your document.", 'Upload Another CV'],
  'invalid-upload': ['Unable to read your CV', 'The selected file no longer passes the local document checks.', 'Upload Another CV'],
  network: ['Connection interrupted', "We couldn't complete the request. Please check your connection and try again."],
  timeout: ['Analysis is taking longer than expected', 'The analysis request could not be completed within the expected time.'],
  unavailable: ['This CV is no longer available', 'Please select another CV to continue.', 'Select Another CV'],
  changed: ['This CV has changed', 'Review and select the current saved version to continue.', 'Select Another CV']
}
const statuses = {
  submitting: 'Checking your selection and settings',
  queued: 'Waiting to start',
  running: 'Processing the demonstration',
  cancelling: 'Cancelling the demonstration'
}

function DocumentSummary({ selection }) {
  const saved = selection.source === 'saved'
  const file = selection.file
  const title = saved ? selection.record.title || 'Untitled CV' : file.name
  const savedDate = saved ? selection.record.updatedAt ?? selection.record.createdAt : null
  const date = savedDate ? new Date(savedDate) : null
  return (
    <div className="analyze-cv-progress-document">
      <FileText size={23} aria-hidden="true" />
      <div>
        <strong dir="auto">{title}</strong>
        <p>{saved ? 'Source: My CVs' : `${selection.format.toUpperCase()} · ${file.size.toLocaleString()} bytes`}</p>
        {date && Number.isFinite(date.getTime()) && <p>Updated {date.toLocaleDateString()}</p>}
      </div>
    </div>
  )
}

function Stages({ state }) {
  const started = state.status === 'running' || state.failedStage != null
  return (
    <ol className="analyze-cv-progress-stages" aria-label="Processing stages">
      {analysisStages.map((label, index) => {
        const status = index === state.failedStage ? 'Failed' : started && index < state.stage ? 'Completed'
          : state.status === 'running' && index === state.stage ? 'Processing' : 'Pending'
        const Icon = icons[status]
        return <li key={label} data-status={status}><Icon size={17} aria-hidden="true" /><span>{label}</span><small>{status}</small></li>
      })}
    </ol>
  )
}

export default function AnalysisProgress({ state, selection, onCancel, onBack, onRetry, onRecover }) {
  const heading = useRef(null)
  const cancelButton = useRef(null)
  const [confirming, setConfirming] = useState(false)
  const active = isAnalysisActive(state.status)
  const failed = state.status === 'failed'
  const completed = state.status === 'completed'
  const [title, description, recovery] = failed ? errors[state.error] ?? errors.processing : completed
    ? ['Demo analysis completed', 'The simulated processing workflow has finished. Actual CV analysis and scoring are not connected yet.']
    : state.status === 'partial'
      ? ['Demo analysis partially completed', 'Some simulated processing stages did not finish. You can return to setup or try again.']
      : ['Analyzing your CV...', "We're reviewing your CV to help you discover your strengths and opportunities for improvement."]

  useEffect(() => {
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [active, state.id])

  function closeConfirmation() {
    setConfirming(false)
    requestAnimationFrame(() => cancelButton.current?.focus())
  }

  return (
    <article className="analyze-cv-card analyze-cv-progress">
      <span className="analyze-cv-demo-label">Demo / Simulated Analysis</span>
      {active && (
        <picture>
          <source media="(prefers-reduced-motion: reduce)" srcSet={staticMascot} />
          <img className="analyze-cv-progress-mascot" src={animatedMascot} alt="" />
        </picture>
      )}
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      <p>{description}</p>

      {selection && <DocumentSummary selection={selection} />}
      {(active || completed) && <AnalysisProgressBar completed={completed} progress={state.progress} stage={state.stage} stageBased={state.stageBased} />}
      {active && <p role="status">{statuses[state.status]} · This may take a moment.</p>}
      {(active || (failed && state.failedStage != null)) && <Stages state={state} />}

      <div className="analyze-cv-progress-actions">
        {active ? (
          <button ref={cancelButton} type="button" className="analyze-cv-button" onClick={() => setConfirming(true)}
            disabled={state.status === 'cancelling'}>Cancel Analysis</button>
        ) : recovery ? (
          <button type="button" className="analyze-cv-button" onClick={() => onRecover(recovery)}>{recovery}</button>
        ) : (
          <>
            <button type="button" className="analyze-cv-button" onClick={onBack}>{failed ? 'Go Back' : 'Return to setup'}</button>
            {!completed && <button type="button" className="analyze-cv-button" onClick={onRetry}>Try Again</button>}
          </>
        )}
      </div>

      {active && confirming && (
        <CVDialog label="Cancel your analysis?" className="analyze-cv-cancel-dialog" onClose={closeConfirmation}>
          <h2>Cancel your analysis?</h2>
          <p>Your analysis progress will be lost, but your selected CV and analysis settings will be preserved.</p>
          <div className="analyze-cv-progress-actions">
            <button type="button" className="analyze-cv-button" onClick={closeConfirmation}>Continue Analysis</button>
            <button type="button" className="analyze-cv-button analyze-cv-stop-button" onClick={onCancel}>Cancel Analysis</button>
          </div>
        </CVDialog>
      )}
    </article>
  )
}
