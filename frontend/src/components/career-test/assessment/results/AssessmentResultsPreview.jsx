import { useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { createResultsPreview } from '../../../../services/assessment/assessmentResultsPreviewAdapter'
import { ResultsRequest } from './AssessmentResults'

export default function AssessmentResultsPreview() {
  const { scenario = 'complete' } = useParams()
  const preview = useMemo(() => createResultsPreview(scenario), [scenario])
  if (!preview) return <p role="status">Unknown Results demonstration scenario.</p>

  return (
    <>
      <p>Development preview · synthetic demonstration data</p>
      <ResultsRequest key={preview.sessionId} {...preview} />
    </>
  )
}
