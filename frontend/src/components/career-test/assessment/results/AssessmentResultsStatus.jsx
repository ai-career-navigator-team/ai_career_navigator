import { CircleAlert, ClipboardList, Clock3 } from 'lucide-react'
import { Link } from 'react-router-dom'
import AssessmentResultsDownload from './AssessmentResultsDownload'

const messages = {
  loading: { title: 'Loading Results', description: 'Retrieving your assessment results...' },
  pending: { title: 'Analysis Pending', icon: Clock3 },
  processing: { title: 'Analyzing Your Assessment', icon: Clock3 },
  unavailable: { title: 'Results Unavailable', description: 'Assessment analysis is not available yet.', icon: ClipboardList },
  failed: { title: 'Unable to Load Results', description: 'Please try again.', icon: CircleAlert }
}

export default function AssessmentResultsStatus({ status, headingRef, onRetry, viewModel, canExport, retakeAction }) {
  const { title, description, icon: Icon } = messages[status]
  return (
    <section className="career-test-completion-panel career-test-results-panel" aria-labelledby="assessment-results-title">
      <div className="career-test-results-message" role="status" aria-atomic="true">
        <span className="career-test-results-icon" aria-hidden="true">
          {Icon ? <Icon size={22} /> : <span className="career-test-session-spinner" />}
        </span>
        <h1 id="assessment-results-title" ref={headingRef} tabIndex={-1}>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {status !== 'loading' && (
        <div className="career-test-results-actions">
          {onRetry && <button className="career-test-completion-button" type="button" onClick={onRetry}>Retry</button>}
          {canExport && <AssessmentResultsDownload viewModel={viewModel} canExport={canExport} />}
          {retakeAction}
          <Link className="career-test-completion-button" to="/career-test/assessment">Back to Assessment</Link>
        </div>
      )}
    </section>
  )
}
