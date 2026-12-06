import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import AssessmentComparisonPanels from '../components/my-skills/assessment/AssessmentComparisonPanels'
import AssessmentAnswerReview from '../components/my-skills/assessment/AssessmentAnswerReview'
import AssessmentHeader from '../components/my-skills/assessment/AssessmentHeader'
import { AssessmentEvaluationPanels, AssessmentResultActions, ResultPerformanceSummary } from '../components/my-skills/assessment/AssessmentResultPanels'
import { getAssessmentType } from '../components/my-skills/assessment/assessmentConfiguration.js'
import { evaluationLabels, getAssessmentEvaluation, requestAssessmentEvaluation } from '../components/my-skills/assessment/assessmentEvaluation.js'
import { historyPreviewSkills } from '../components/my-skills/assessment/assessmentHistoryFixtures.js'
import { createPreviewEvaluationProvider } from '../components/my-skills/assessment/assessmentEvaluationFixtures.js'
import { getPreviewAssessmentProfile, previewSkills } from '../components/my-skills/assessment/assessmentPreviewFixtures.js'
import { assessmentPreviewSegment, assessmentResultsPath, assessmentRetakePath, skillAssessmentPath } from '../components/my-skills/mySkillsSections.js'
import { getSkillCategory } from '../components/my-skills/profile/skillDefinitions.js'
import SkillCollectionStatus from '../components/my-skills/profile/SkillCollectionStatus'
import { assessmentSessionRepository, previewSessionRepository } from '../services/assessmentSessionRepository.js'
import { getSkillWorkspace } from '../services/skillWorkspace.js'

const details = {
  'awaiting-evaluation': 'Your submission is saved and waiting for evaluation.',
  evaluating: 'Evaluation is in progress. Your submitted answers remain saved.',
  failed: 'The evaluation failed. Your submitted answers remain saved.',
  unavailable: 'An evaluation is unavailable for this attempt.',
  invalid: 'The evaluation did not pass validation. Your submitted answers remain saved.',
}

export default function SkillAssessmentResults() {
  const { scope, skills, error, retry } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const id = params.get('session')
  const preview = params.get('preview') === '1'
  const review = params.get('review') === '1'
  const questionId = params.get('question')
  const resultsPath = id ? assessmentResultsPath(id, preview) : skillAssessmentPath
  const resultScope = preview ? getSkillWorkspace(getPreviewAssessmentProfile(scope)) : scope
  const heading = useRef(null)

  useEffect(() => { heading.current?.focus() }, [])

  return (
    <>
      <AssessmentHeader
        title={review ? 'Answer Review' : 'Assessment Results'}
        description={review ? 'Review the questions and answers from your submitted attempt.' : 'View the evaluation status and results for your submitted assessment.'}
        backTo={review ? resultsPath : skillAssessmentPath} backLabel={review ? 'Back to Assessment Results' : 'Back to Skill Assessment'} headingRef={heading}
      />
      {!id ? <ResultMessage>Open View Results from a submitted assessment.</ResultMessage> : !preview && !skills ? (
        <SkillCollectionStatus error={error} retry={retry} />
      ) : (
        <SavedEvaluation
          key={JSON.stringify([resultScope, id, preview])} id={id} scope={resultScope}
          skills={preview ? [...previewSkills, ...historyPreviewSkills] : skills}
          repository={preview ? previewSessionRepository : assessmentSessionRepository} preview={preview}
          review={review} questionId={questionId} reviewPath={`${resultsPath}&review=1`}
          onJump={id => setParams(previous => { const next = new URLSearchParams(previous); next.set('question', id); return next })}
        />
      )}
    </>
  )
}

function ResultMessage({ children }) {
  return <div className="skill-profile__panel skill-assessment__setup" role="status">{children}</div>
}

function SavedEvaluation({ id, scope, skills, repository, preview, review, questionId, reviewPath, onJump }) {
  const [loaded, setLoaded] = useState({ loading: true })
  const [attempt, setAttempt] = useState(0)
  const [mode, setMode] = useState('completed')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState(null)

  useEffect(() => {
    let active = true
    repository.get(scope, id).then(
      record => { if (active) setLoaded({ record }) },
      () => { if (active) setLoaded({ error: true }) },
    )
    return () => { active = false }
  }, [repository, scope, id, attempt])

  function reload() {
    setFailure(null)
    setLoaded({ loading: true })
    setAttempt(value => value + 1)
  }

  async function evaluate() {
    setBusy(true)
    setFailure(null)
    try {
      const parentId = loaded.record.session.retakeOf
      const parent = parentId ? await repository.get(scope, parentId) : null
      const previousScore = parent ? getAssessmentEvaluation(parent).result?.overallScore : null
      const record = await requestAssessmentEvaluation(repository, loaded.record, createPreviewEvaluationProvider(mode, previousScore ?? undefined))
      setLoaded({ record })
    } catch {
      setFailure('The evaluation could not be saved. Reload the saved attempt before retrying.')
    } finally {
      setBusy(false)
    }
  }

  if (loaded.loading) return <ResultMessage>Loading assessment results…</ResultMessage>
  if (loaded.error) return (
    <ResultMessage>
      <p>The saved assessment could not be loaded. Check browser storage and try again.</p>
      <button className="skill-profile__back" type="button" onClick={reload}>Retry Loading Results</button>
    </ResultMessage>
  )
  const { record } = loaded
  if (record?.submission?.status !== 'submitted') return <ResultMessage>No submitted assessment is available in this workspace.</ResultMessage>
  const skill = skills.find(skill => skill.id === record.skillId)
  if (!skill) return <ResultMessage>The selected skill is no longer available in this workspace.</ResultMessage>

  const { snapshot } = record.submission
  const evaluation = getAssessmentEvaluation(record)
  if (review) return (
    <AssessmentAnswerReview record={record} skill={skill} evaluation={evaluation} preview={preview} questionId={questionId} onJump={onJump} />
  )

  const status = busy ? 'evaluating' : evaluation.status
  const result = !busy ? evaluation.result : null

  return (
    <>
      <section className="skill-profile__panel skill-assessment__setup">
        <h2>{skill.name}</h2>
        <p>{getSkillCategory(skill.category)?.label ?? 'Uncategorized'} · {getAssessmentType(snapshot.configuration.type).label} · {snapshot.configuration.difficulty}</p>
        <p>Assessment date <time dateTime={snapshot.submittedAt}>{new Date(snapshot.submittedAt).toLocaleDateString()}</time></p>
        {preview && <p className="skill-assessment__fixture-label">Development fixture · simulated evaluation data</p>}
        <div role="status">
          <strong>{evaluationLabels[status]}</strong>
          {details[status] && <p>{details[status]}</p>}
        </div>
        {!preview && status === 'awaiting-evaluation' && <p>A production evaluation provider is not connected.</p>}
        {!preview && ['evaluating', 'failed', 'unavailable', 'invalid'].includes(status) && (
          <button className="skill-profile__back" type="button" onClick={reload}>Refresh Evaluation Status</button>
        )}
      </section>
      {preview && (
        <section className="skill-profile__panel skill-assessment__setup">
          <h2>Evaluation Preview</h2>
          <div className="skill-assessment__session-actions">
            <label className="skill-profile__field">
              Fixture state
              <select value={mode} onChange={event => setMode(event.target.value)} disabled={busy}>
                {Object.entries(evaluationLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                {record.session.retakeOf && (
                  <>
                    <option value="higher">Higher score</option>
                    <option value="lower">Lower score</option>
                    <option value="unchanged">Unchanged score</option>
                    <option value="non-comparable">Non-comparable evaluation</option>
                  </>
                )}
              </select>
            </label>
            <button className="skill-assessment__continue" type="button" onClick={evaluate} disabled={busy || Boolean(failure)}>
              Apply Evaluation Fixture
            </button>
            <Link className="skill-profile__back" to={`${skillAssessmentPath}/${assessmentPreviewSegment}`}>Back to Development Preview</Link>
          </div>
          {failure && (
            <div role="alert">
              <p>{failure}</p>
              <button className="skill-profile__back" type="button" onClick={reload}>Reload Saved Attempt</button>
            </div>
          )}
        </section>
      )}
      {result ? <AssessmentEvaluationPanels result={result} skill={skill} snapshot={snapshot} /> : <ResultPerformanceSummary snapshot={snapshot} />}
      {result && <AssessmentComparisonPanels record={record} repository={repository} />}
      <AssessmentResultActions reviewPath={reviewPath} retakePath={result ? assessmentRetakePath(record.id, preview) : null} />
    </>
  )
}
