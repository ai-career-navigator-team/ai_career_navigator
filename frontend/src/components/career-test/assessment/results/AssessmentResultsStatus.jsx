import { CircleAlert, ClipboardList, Clock3 } from 'lucide-react'
import { Link } from 'react-router-dom'
import AssessmentResultsDownload from './AssessmentResultsDownload'
import AssessmentResultsResponses from './AssessmentResultsResponses'

const messages = {
  loading: { title: 'Loading Results', description: 'Loading your assessment results...' },
  pending: {
    title: 'Analysis Pending', description: 'Your assessment is completed. Your career analysis is not ready yet.',
    icon: Clock3, retry: 'Check Status'
  },
  processing: {
    title: 'Analysis in Progress', description: 'Your assessment analysis is being processed.',
    icon: Clock3, retry: 'Check Status'
  },
  unavailable: {
    title: 'Analysis Unavailable', description: 'Your assessment analysis is not available yet.',
    icon: ClipboardList, retry: 'Check Again'
  },
  failed: {
    title: 'Unable to Load Results', description: 'Something went wrong while loading your assessment results.',
    icon: CircleAlert, retry: 'Try Again'
  },
  'missing-record': { title: 'Assessment Not Found', description: 'This assessment is not available.', icon: ClipboardList },
  'incompatible-record': {
    title: 'Assessment Version Unavailable', description: 'This assessment was saved with a version that cannot be opened here.',
    icon: CircleAlert
  },
  'invalid-analysis': {
    title: 'Unable to Load Results', description: 'Your assessment analysis could not be verified.',
    icon: CircleAlert, retry: 'Try Again'
  },
  'storage-failure': {
    title: 'Unable to Load Results', description: 'Your saved assessment could not be read.',
    icon: CircleAlert, retry: 'Try Again'
  },
  'workspace-unavailable': {
    title: 'Assessment Unavailable', description: 'This assessment is not available.', icon: ClipboardList
  }
}

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'long', timeZone: 'UTC' })

export default function AssessmentResultsStatus({ status, reason, headingRef, onRetry, viewModel, canExport, verifyExport, retakeAction, profileReturn }) {
  const { title, description, icon: Icon, retry } = messages[reason] ?? messages[status]
  return (
    <section className="career-test-completion-panel career-test-results-panel career-test-results-recovery" aria-labelledby="assessment-results-title">
      <div className="career-test-results-message" role={status === 'loading' ? 'status' : undefined}>
        <span className="career-test-results-icon" aria-hidden="true">
          {Icon ? <Icon size={22} /> : <span className="career-test-session-spinner" />}
        </span>
        <h1 id="assessment-results-title" ref={headingRef} tabIndex={-1}>{title}</h1>
        <p dir="auto">{description}</p>
      </div>
      {status === 'unavailable' && viewModel && canExport?.() && (
        <section className="career-test-results-section career-test-results-verified" aria-labelledby="assessment-verified-summary">
          <h2 id="assessment-verified-summary">Verified Assessment</h2>
          <p>Completed <time dateTime={viewModel.completedAt}>{dateFormat.format(new Date(viewModel.completedAt))}</time> (UTC)</p>
          <AssessmentResultsResponses viewModel={viewModel} />
          <p className="career-test-results-caption">Download Results includes verified assessment information in a partial report.</p>
        </section>
      )}
      {(status !== 'loading' || profileReturn) && (
        <div className="career-test-results-actions">
          {onRetry && retry && <button className="career-test-completion-button" type="button" onClick={onRetry}>{retry}</button>}
          {canExport && <AssessmentResultsDownload viewModel={viewModel} canExport={canExport} verifyExport={verifyExport} />}
          {retakeAction}
          <Link className="career-test-completion-button" to={profileReturn?.to ?? '/career-test/assessment'} state={profileReturn?.state}>
            {profileReturn?.label ?? 'Back to Assessment'}
          </Link>
        </div>
      )}
    </section>
  )
}
