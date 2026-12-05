import { Link, useLocation, useParams } from 'react-router-dom'
import { assessmentResultsPath } from '../assessment/assessmentResultsRoute'
import { profileResultsOrigin } from './profileResultsNavigation'

export default function CareerProfileResultsLink({ sessionId, className, children = 'View Results', ...props }) {
  const location = useLocation()
  const { scenario } = useParams()
  const to = import.meta.env.DEV && (scenario || location.pathname === '/career-test/profile-preview')
    ? `/career-test/profile-preview/${encodeURIComponent(scenario ?? 'complete')}/results/${encodeURIComponent(sessionId)}`
    : assessmentResultsPath(sessionId)
  return (
    <Link {...props} className={className} to={to} state={{ profileResults: profileResultsOrigin(location, sessionId) }}>
      {children}
    </Link>
  )
}
