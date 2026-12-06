import { CircleAlert, ClipboardList, Clock3, ShieldAlert } from 'lucide-react'

const states = {
  loading: {
    title: 'Loading Career Profile',
    description: 'Loading career profile…'
  },
  empty: {
    title: 'No Assessments Yet',
    description: 'Complete a career assessment to discover your career profile.',
    icon: ClipboardList
  },
  pending: {
    title: 'Analysis Pending',
    description: 'Your assessment analysis is pending.',
    icon: Clock3,
    action: 'Check Status'
  },
  processing: {
    title: 'Analysis in Progress',
    description: 'Your assessment analysis is in progress.',
    icon: Clock3,
    action: 'Check Status'
  },
  partial: {
    title: 'Partial Career Profile',
    description: 'Some profile sections are unavailable.',
    icon: ClipboardList
  },
  unavailable: {
    title: 'Analysis Unavailable',
    description: 'Your assessment analysis is unavailable.',
    icon: ClipboardList,
    action: 'Check Again'
  },
  failed: {
    title: 'Unable to Load Profile',
    description: 'Unable to load your career profile.',
    icon: CircleAlert,
    action: 'Try Again'
  },
  incompatible: {
    title: 'Assessment Version Unavailable',
    description: 'Your completed assessments are incompatible with this version.',
    icon: CircleAlert
  },
  'workspace-unavailable': {
    title: 'Career Profile Unavailable',
    description: 'This career profile is unavailable in the current workspace.',
    icon: ShieldAlert
  },
  'storage-failure': {
    title: 'Unable to Read Assessments',
    description: 'Your completed assessments could not be read.',
    icon: CircleAlert,
    action: 'Try Again'
  },
  'incompatible-record': {
    title: 'Assessment Version Unavailable',
    description: 'This completed assessment is incompatible with this version.',
    icon: CircleAlert
  },
  'missing-record': {
    title: 'Assessment Not Found',
    description: 'This completed assessment is unavailable.',
    icon: ClipboardList
  },
  'invalid-analysis': {
    title: 'Analysis Could Not Be Verified',
    description: 'Your assessment analysis could not be verified.',
    icon: CircleAlert,
    action: 'Try Again'
  },
  'analysis-read-failure': {
    title: 'Unable to Load Analysis',
    description: 'Your saved assessment analysis could not be loaded.',
    icon: CircleAlert,
    action: 'Try Again'
  }
}

export default function CareerProfileStatus({
  status = 'loading',
  reason,
  partial = false,
  onRetry
}) {
  if (status === 'ready' && !partial && !reason) return null

  const state = states[reason] ??
    states[partial && status === 'ready' ? 'partial' : status] ??
    states.failed

  const Icon = state.icon

  return (
    <div className="career-profile-recovery">
      <div className="career-profile-recovery-message" role="status">
        <span className="career-profile-recovery-icon" aria-hidden="true">
          {Icon
            ? <Icon size={22} />
            : <span className="career-test-session-spinner" />}
        </span>
        <div>
          <h2>{state.title}</h2>
          <p dir="auto">{state.description}</p>
        </div>
      </div>
      {state.action && onRetry && (
        <button
          type="button"
          className="career-test-completion-button career-profile-secondary"
          onClick={onRetry}
        >
          {state.action}
        </button>
      )}
    </div>
  )
}
