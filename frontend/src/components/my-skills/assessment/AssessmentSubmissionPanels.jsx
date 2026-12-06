import { CheckCircle2, ClipboardCheck } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { assessmentResultsPath, skillAssessmentPath } from '../mySkillsSections.js'
import { evaluationLabels, getAssessmentEvaluation } from './assessmentEvaluation.js'
import AssessmentConfigurationSummary from './AssessmentConfigurationSummary'
import AssessmentElapsedTime from './AssessmentElapsedTime'
import AssessmentQuestionNavigator from './AssessmentQuestionNavigator'
import { getAssessmentType } from './assessmentConfiguration.js'
import { formatAssessmentElapsed, getAssessmentProgress } from './assessmentSession.js'

function useHeadingFocus() {
  const heading = useRef(null)
  useEffect(() => { heading.current?.focus() }, [])
  return heading
}

export function AssessmentSubmissionReview({ session, skill, preview, available, readOnly, onReturn, onJump, onSubmit }) {
  const heading = useHeadingFocus()
  const { total, answered, unanswered, skipped, percentage, questions } = getAssessmentProgress(session)
  const flagged = questions.filter(question => question.flagged).length

  return (
    <section className="skill-profile__panel skill-assessment__setup">
      <h2 ref={heading} tabIndex={-1} className="skill-assessment__session-heading">Review Assessment</h2>
      <p><strong>{skill.name}</strong> · {getAssessmentType(session.configuration.type).label} · {session.configuration.difficulty}</p>
      {preview && <p className="skill-assessment__details">Development fixture · simulated submission</p>}
      <dl className="skill-assessment__summary">
        {[
          ['Total questions', total],
          ['Answered', answered],
          ['Unanswered', unanswered],
          ['Skipped', skipped],
          ['Marked for review', flagged],
          ['Answer completion', `${percentage}%`],
        ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <div className="skill-assessment__session-meta"><AssessmentElapsedTime session={session} stopped={readOnly} /></div>
      {(unanswered > 0 || flagged > 0) && (
        <div className="skill-assessment__question-context">
          <h3>Before you submit</h3>
          {unanswered > 0 && <p>Unanswered questions: {unanswered}. You can submit with unanswered questions.</p>}
          {skipped > 0 && <p>Skipped questions: {skipped}. These count as unanswered.</p>}
          {flagged > 0 && <p>Marked for review: {flagged}. Review flags do not affect answer validity.</p>}
        </div>
      )}
      <AssessmentQuestionNavigator questions={questions} disabled={readOnly} onJump={onJump} />
      <div className="skill-assessment__session-actions">
        <button className="skill-profile__back" type="button" onClick={onReturn} disabled={readOnly}>Return to Assessment</button>
        <button className="skill-assessment__continue" type="button" onClick={onSubmit} disabled={!available || readOnly}>
          <ClipboardCheck size={17} aria-hidden="true" /> Submit Assessment
        </button>
      </div>
      {!available && <p>A supported submission provider is required to submit this assessment.</p>}
    </section>
  )
}

export function AssessmentSubmitted({ record, skill, preview }) {
  const heading = useHeadingFocus()
  const { snapshot } = record.submission
  const { status: evaluationStatus } = getAssessmentEvaluation(record)
  return (
    <>
      <section className="skill-profile__panel skill-assessment__setup">
        <h2 ref={heading} tabIndex={-1} className="skill-assessment__session-heading">Assessment Submitted</h2>
        <p className="skill-assessment__session-meta">
          <span><CheckCircle2 size={18} aria-hidden="true" /> Your submission is saved.</span>
        </p>
        {preview && <p>Development fixture · simulated submission</p>}
        <dl className="skill-assessment__summary">
          <div><dt>Questions answered</dt><dd>{snapshot.answers.length} of {snapshot.questionRefs.length}</dd></div>
          <div><dt>Active elapsed time</dt><dd>{formatAssessmentElapsed(snapshot.elapsedMs)}</dd></div>
          <div><dt>Submitted</dt><dd><time dateTime={snapshot.submittedAt}>{new Date(snapshot.submittedAt).toLocaleString()}</time></dd></div>
          <div><dt>Evaluation status</dt><dd>{evaluationLabels[evaluationStatus]}</dd></div>
        </dl>
      </section>
      <AssessmentConfigurationSummary skill={skill} configuration={snapshot.configuration} />
      <div className="skill-profile__panel skill-assessment__session-actions">
        <Link className="skill-assessment__continue" to={assessmentResultsPath(record.id, preview)}>View Results</Link>
        <Link className="skill-profile__back" to={skillAssessmentPath}>Back to Skill Assessment</Link>
      </div>
    </>
  )
}
