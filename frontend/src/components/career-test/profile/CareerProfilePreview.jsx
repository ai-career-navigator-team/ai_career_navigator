import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { createCareerProfilePreview } from '../../../services/careerProfile/careerProfilePreviewAdapter'
import { CareerProfileRequest } from './CareerProfile'

const labels = {
  careerPersonality: 'Career Personality',
  riasecProfile: 'RIASEC Profile',
  interestsAndStrengths: 'Interests & Strengths',
  workPreferences: 'Work Preferences',
  aiInsights: 'AI Insights'
}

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
      {response.profile && Object.entries(response.profile.sections).map(([name, section]) => (
        <details key={name}>
          <summary>{labels[name]}</summary>
          <p dir="auto">{section ? JSON.stringify(section) : 'Section unavailable.'}</p>
        </details>
      ))}
      {entries && <p>Verified history entries: {entries.length}</p>}
      {prepared?.error && <p>{prepared.error}</p>}
      {prepared?.comparison && <p>Comparison: {prepared.comparison.status}</p>}
      {prepared?.evolution && <p>Evolution points: {prepared.evolution.points?.length ?? 0}</p>}
    </>
  )
}

export default function CareerProfilePreview() {
  const { scenario = 'complete' } = useParams()
  const preview = useMemo(() => createCareerProfilePreview(scenario), [scenario])
  if (!preview) return <p role="status">Unknown career profile demonstration.</p>
  return (
    <>
      <p className="career-test-results-demo-note">Development preview · synthetic career profile data</p>
      <CareerProfileRequest key={scenario} {...preview}>
        {(response, signal) => response && <PreviewData key={response.selected?.sessionId} response={response}
          service={preview.service} workspaceId={preview.workspaceId} signal={signal} />}
      </CareerProfileRequest>
    </>
  )
}
