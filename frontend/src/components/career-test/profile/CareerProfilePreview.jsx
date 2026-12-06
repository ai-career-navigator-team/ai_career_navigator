import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { createCareerProfilePreview } from '../../../services/careerProfile/careerProfilePreviewAdapter'
import { RoutedResults } from '../assessment/results/AssessmentResults'
import { CareerProfileRequest } from './CareerProfile'

export default function CareerProfilePreview() {
  const { scenario = 'complete', sessionId } = useParams()
  const [, refreshAuthorization] = useState(0)
  const preview = useMemo(() => createCareerProfilePreview(scenario, () => refreshAuthorization(value => value + 1)), [scenario])
  if (!preview) return <p role="status">Unknown career profile demonstration.</p>
  const { resultsService, ...profile } = preview
  return (
    <>
      <p className="career-test-results-demo-note">Development preview · synthetic career profile data</p>
      {sessionId !== undefined ? (
        <RoutedResults key={scenario} workspaceId={preview.workspaceId} service={resultsService}
          retakeRepository={preview.retakeRepository} retakeGenerate={preview.retakeGenerate}
          previewProfilePath={`/career-test/profile-preview/${encodeURIComponent(scenario)}`} />
      ) : (
        <>
          {scenario === 'stale-session' && <Link to="?assessment=profile-fixture-3">Open a different demonstration assessment</Link>}
          <CareerProfileRequest key={scenario} {...profile} />
        </>
      )}
    </>
  )
}
