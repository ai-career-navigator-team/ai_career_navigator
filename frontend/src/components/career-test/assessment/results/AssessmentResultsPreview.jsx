import { useLayoutEffect, useMemo, useRef } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { createResultsPreview } from '../../../../services/assessment/assessmentResultsPreviewAdapter'
import { ResultsRequest } from './AssessmentResults'

function CareerNavigationSimulation({ record, resultsPath }) {
  const heading = useRef(null)
  useLayoutEffect(() => { heading.current?.focus() }, [record])
  return (
    <section className="career-test-results-section">
      <h2 ref={heading} tabIndex={-1}>Development-only navigation simulation</h2>
      <p>{record ?? 'Career details are not available yet.'}</p>
      <Link to={resultsPath}>Return to assessment Results</Link>
    </section>
  )
}

export default function AssessmentResultsPreview() {
  const { scenario = 'complete' } = useParams()
  const navigate = useNavigate()
  const [query] = useSearchParams()
  const preview = useMemo(() => createResultsPreview(scenario), [scenario])
  if (!preview) return <p role="status">Unknown Results demonstration scenario.</p>

  const { careerPreview, ...request } = preview
  const resultsPath = `/career-test/assessment/results-preview/${scenario}`
  const careerIntegration = careerPreview && {
    resolve: careerPreview.resolve,
    open: id => navigate({ pathname: resultsPath, search: new URLSearchParams({ explore: id }).toString() })
  }
  const destination = query.getAll('explore')

  return (
    <>
      <p className="career-test-results-demo-note">Development preview · synthetic demonstration data</p>
      {scenario === 'stale-session' && (
        <Link to="/career-test/assessment/results-preview/complete">Switch to a different demonstration session</Link>
      )}
      {careerPreview && !destination.length && (
        <p className="career-test-results-demo-note">Career Match navigation simulation</p>
      )}
      {careerPreview && destination.length ? (
        <CareerNavigationSimulation
          record={destination.length === 1 ? careerPreview.getRecord(destination[0]) : undefined}
          resultsPath={resultsPath}
        />
      ) : (
        <ResultsRequest key={request.sessionId} {...request} careerIntegration={careerIntegration} />
      )}
    </>
  )
}
