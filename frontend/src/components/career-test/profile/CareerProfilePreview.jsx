import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { createCareerProfilePreview } from '../../../services/careerProfile/careerProfilePreviewAdapter'
import { RoutedResults } from '../assessment/results/AssessmentResults'
import { CareerProfileRequest } from './CareerProfile'

function PreviewData({ response, service, workspaceId, signal }) {
  const [prepared, setPrepared] = useState(null)
  const entries = response.history?.entries
  useEffect(() => {
    if (!entries || entries.length < 2) return
    let active = true
    const ids = entries.map(entry => entry.sessionId)
    Promise.all([service.compare(workspaceId, ids.at(-1), ids[0], signal), service.evolution(workspaceId, ids, signal)])
      .then(([comparison, evolution]) => { if (active) setPrepared({ comparison, evolution }) })
      .catch(() => { if (active && !signal?.aborted) setPrepared({ error: 'Unable to prepare preview history.' }) })
    return () => { active = false }
  }, [entries, service, signal, workspaceId])
  return (
    <>
      {entries && <p>Verified history entries: {entries.length}</p>}
      {prepared?.error && <p>{prepared.error}</p>}
      {prepared?.comparison && <p>Comparison: {prepared.comparison.status}</p>}
      {prepared?.evolution && <p>Evolution points: {prepared.evolution.points?.length ?? 0}</p>}
    </>
  )
}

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
      ) : <CareerProfileRequest key={scenario} {...profile}>
        {(response, signal) => response && <PreviewData key={`preview-history-${response.selected?.sessionId ?? 'none'}`} response={response}
          service={preview.service} workspaceId={preview.workspaceId} signal={signal} />}
      </CareerProfileRequest>}
    </>
  )
}
