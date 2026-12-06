import { useEffect, useId, useRef, useState } from 'react'
import { evaluationLabels } from './assessmentEvaluation.js'
import { createAssessmentServicePreview, servicePreviewScenarios } from './assessmentServiceFixtures.js'

export default function AssessmentServicePreview({ activeScope }) {
  const id = useId()
  const active = useRef(null)
  const [scenario, setScenario] = useState('unavailable')
  const [outcome, setOutcome] = useState(null)
  const [running, setRunning] = useState(false)

  useEffect(() => () => active.current?.abort(), [activeScope])

  async function run() {
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    setRunning(true)
    setOutcome(null)
    try {
      const { run: simulate } = createAssessmentServicePreview(activeScope, scenario, { signal: controller.signal })
      const response = await simulate()
      if (!controller.signal.aborted) {
        const score = response.overallScore == null ? '' : ` · ${response.overallScore}% sample score`
        setOutcome({ message: `${evaluationLabels[response.status]}${score}` })
      }
    } catch (error) {
      if (!controller.signal.aborted) setOutcome({ message: error.message, interrupted: error.uncertain })
    } finally {
      if (!controller.signal.aborted) setRunning(false)
    }
  }

  return (
    <section className="skill-profile__panel skill-assessment__setup" aria-labelledby={id}>
      <h2 id={id}>Assessment Service Development Preview</h2>
      <p>Simulated responses. Preview requests use no network connection and write no assessment records.</p>
      <label className="skill-profile__field">
        Service scenario
        <select value={scenario} onChange={event => {
          active.current?.abort()
          setScenario(event.target.value)
          setOutcome(null)
          setRunning(false)
        }}>
          {Object.entries(servicePreviewScenarios).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <div>
        <button type="button" className="skill-assessment__continue" onClick={run} disabled={running}>Run Service Scenario</button>
      </div>
      <p role="status" aria-live="polite">
        {running ? 'Running service scenario…' : outcome?.message}
        {outcome?.interrupted && ' Acceptance is unknown. Recovery would check status or replay the same submission ID.'}
      </p>
    </section>
  )
}
