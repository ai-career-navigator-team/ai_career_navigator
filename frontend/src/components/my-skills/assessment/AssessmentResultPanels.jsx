import { Link } from 'react-router-dom'
import SkillProficiencyMeter from '../profile/SkillProficiencyMeter'
import { getProficiencyDefinition } from '../profile/skillDefinitions.js'
import { skillAssessmentPath, skillProfilePath } from '../mySkillsSections.js'
import { getSubmissionMetrics } from './assessmentEvaluation.js'
import { formatAssessmentElapsed } from './assessmentSession.js'

export function ResultPerformanceSummary({ snapshot, result }) {
  const { total, answered, unanswered, elapsedMs } = getSubmissionMetrics(snapshot)
  const metrics = [
    ['Total questions', total], ['Answered', answered], ['Unanswered', unanswered],
    ['Active elapsed time', formatAssessmentElapsed(elapsedMs)],
  ]
  const classifications = result?.metrics.classifications
  if (classifications?.length) {
    const counts = { correct: 0, partiallyCorrect: 0, incorrect: 0 }
    classifications.forEach(({ outcome }) => { counts[outcome]++ })
    metrics.push(['Correct', counts.correct], ['Partially correct', counts.partiallyCorrect], ['Incorrect', counts.incorrect])
  }
  return (
    <section className="skill-profile__panel skill-assessment__setup">
      <h2>Performance Summary</h2>
      <dl className="skill-assessment__summary">
        {metrics.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      {classifications?.length > 0 && <p className="skill-assessment__details">Correctness counts cover {classifications.length} classified {classifications.length === 1 ? 'response' : 'responses'}.</p>}
    </section>
  )
}

function Proficiency({ level, empty }) {
  return level ? (
    <>
      <strong>{level}</strong>
      <SkillProficiencyMeter level={level} />
    </>
  ) : <p>{empty}</p>
}

function ResultScore({ score }) {
  return (
    <section className="skill-profile__panel skill-assessment__setup">
      <h2>Overall Score</h2>
      {score === null ? <p>The provider did not supply an overall score.</p> : (
        <>
          <div className="skill-assessment__score" style={{ '--assessment-score': `${score}%` }}
            role="meter" aria-label="Overall evaluation score" aria-valuemin={0} aria-valuemax={100} aria-valuenow={score}
            aria-valuetext={`${score} out of 100`}>
            <span aria-hidden="true"><strong>{score}</strong><small>out of 100</small></span>
          </div>
          <p className="skill-assessment__details">Provider evaluation score</p>
        </>
      )}
    </section>
  )
}

export function ResultBreakdown({ dimensions }) {
  return (
    <section className="skill-profile__panel skill-assessment__setup">
      <h2>Performance Breakdown</h2>
      {dimensions.length ? (
        <ul className="skill-assessment__dimensions">
          {dimensions.map(({ id, label, score }) => (
            <li key={id}>
              <div><strong>{label}</strong><span>{score === null ? 'Score unavailable' : `${score} / 100`}</span></div>
              {score !== null && <meter min={0} max={100} value={score} aria-label={label} aria-valuetext={`${score} out of 100`} />}
            </li>
          ))}
        </ul>
      ) : <p>The provider did not supply a performance breakdown.</p>}
    </section>
  )
}

function FeedbackList({ items }) {
  return <ul className="skill-assessment__instructions-list">{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
}

function FeedbackSection({ title, items, empty }) {
  return (
    <section className="skill-profile__panel skill-assessment__setup">
      <h2>{title}</h2>
      {items.length ? <FeedbackList items={items} /> : <p>{empty}</p>}
    </section>
  )
}

const recommendationLabels = {
  'learning-resource': 'Learning resource',
  'skill-improvement': 'Skill improvement',
  exercise: 'Practical exercise',
  project: 'Practice project',
  competency: 'Related competency',
}

const destinationLabels = {
  'skill-development': 'Skill Development',
  'learning-hub': 'Learning Hub',
}

export function AssessmentEvaluationPanels({ result, skill, snapshot }) {
  const reported = getProficiencyDefinition(skill.proficiency)?.label
  const { assessedProficiency, feedback, recommendations } = result
  return (
    <>
      <div className="skill-assessment__result-grid">
        <ResultScore score={result.overallScore} />
        <section className="skill-profile__panel skill-assessment__setup">
          <h2>Assessed Proficiency Level</h2>
          <Proficiency level={assessedProficiency} empty="The provider did not supply an assessed level." />
        </section>
      </div>
      <ResultPerformanceSummary snapshot={snapshot} result={result} />
      <ResultBreakdown dimensions={result.dimensions} />
      <section className="skill-profile__panel skill-assessment__setup">
        <h2>Proficiency Comparison</h2>
        <dl className="skill-assessment__summary">
          <div><dt>Self-reported proficiency</dt><dd>{reported ?? 'Not set'}</dd></div>
          <div><dt>Assessed proficiency</dt><dd>{assessedProficiency ?? 'Unavailable'}</dd></div>
        </dl>
      </section>
      <div className="skill-assessment__result-grid">
        <FeedbackSection title="Your Strengths" items={result.strengths} empty="The provider did not identify specific strengths." />
        <FeedbackSection title="Areas for Improvement" items={result.improvements} empty="The provider did not identify specific areas for improvement." />
      </div>
      <section className="skill-profile__panel skill-assessment__setup">
        <h2>{feedback.origin === 'ai' ? 'AI Assessment Feedback' : 'Assessment Feedback'}</h2>
        {feedback.status === 'available' ? (
          <>
            <p>{feedback.summary}</p>
            {feedback.observations.length > 0 && <><h3>Performance Observations</h3><FeedbackList items={feedback.observations} /></>}
            {feedback.suggestions.length > 0 && <><h3>Improvement Suggestions</h3><FeedbackList items={feedback.suggestions} /></>}
          </>
        ) : <p>Evaluation feedback is unavailable.</p>}
      </section>
      <section className="skill-profile__panel skill-assessment__setup">
        <h2>Recommended Next Steps</h2>
        {recommendations.length ? (
          <ul className="skill-assessment__dimensions">
            {recommendations.map(({ kind, title, description, destination }, index) => (
              <li className="skill-assessment__question-context" key={index}>
                <h3>{title}</h3>
                <p className="skill-assessment__details">{recommendationLabels[kind]}</p>
                <p>{description}</p>
                {destination && (
                  <>
                    <button type="button" className="skill-assessment__continue" disabled>Open {destinationLabels[destination]}</button>
                    <p className="skill-assessment__details">{destinationLabels[destination]} recommendations are not connected yet.</p>
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : <p>The provider did not supply recommendations.</p>}
      </section>
    </>
  )
}

export function AssessmentResultActions({ reviewPath, retakePath }) {
  const unavailable = [
    ['Download Report', 'Report export is unavailable.'], ['Improve This Skill', 'Skill Development is not connected yet.'],
  ]
  return (
    <section className="skill-profile__panel skill-assessment__setup">
      <h2>Assessment Actions</h2>
      <div className="skill-assessment__session-actions">
        <Link className="skill-assessment__continue" to={reviewPath}>Review Answers</Link>
        {retakePath && <Link className="skill-assessment__continue" to={retakePath}>Retake Assessment</Link>}
        <Link className="skill-profile__back" to={skillAssessmentPath}>Back to Skill Assessment</Link>
        <Link className="skill-profile__back" to={skillProfilePath}>My Skill Profile</Link>
      </div>
      <ul className="skill-assessment__result-grid">
        {unavailable.map(([label, detail], index) => (
          <li key={label}>
            <button type="button" className="skill-assessment__continue" disabled aria-describedby={`result-action-${index}`}>{label}</button>
            <p className="skill-assessment__details" id={`result-action-${index}`}>{detail}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
