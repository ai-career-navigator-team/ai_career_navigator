import { useEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import AssessmentHeader from '../components/my-skills/assessment/AssessmentHeader'
import AssessmentRetakeContext from '../components/my-skills/assessment/AssessmentRetakeContext'
import AssessmentConfigurationSummary from '../components/my-skills/assessment/AssessmentConfigurationSummary'
import { assessmentHistorySegment, assessmentInstructionsSegment, assessmentRetakePath, assessmentSetupSegment, skillAssessmentPath } from '../components/my-skills/mySkillsSections.js'
import { getSkillCategory } from '../components/my-skills/profile/skillDefinitions.js'

export default function SkillAssessmentRetake() {
  const [params] = useSearchParams()
  const heading = useRef(null)
  useEffect(() => { heading.current?.focus() }, [])
  return (
    <>
      <AssessmentHeader title="Retake Assessment" description="Start a new attempt for an assessed skill."
        backTo={`${skillAssessmentPath}/${assessmentHistorySegment}${params.get('preview') === '1' ? '?preview=1' : ''}`} backLabel="Back to Assessment History" headingRef={heading} />
      <AssessmentRetakeContext>
        {({ previous, evaluation, skill, fallback, history, preview }) => (
          <>
            <section className="skill-profile__panel skill-assessment__setup">
              <h2>{skill.name}</h2>
              <p>{getSkillCategory(skill.category)?.label ?? 'Category unavailable'}</p>
              {preview && <p className="skill-assessment__fixture-label">Development fixture · simulated assessment</p>}
              <dl className="skill-assessment__summary">
                <div><dt>Previous assessment date</dt><dd>{new Date(previous.submission.snapshot.submittedAt).toLocaleDateString()}</dd></div>
                <div><dt>Previous overall score</dt><dd>{evaluation.overallScore ?? 'Unavailable'}</dd></div>
                <div><dt>Previous assessed proficiency</dt><dd>{evaluation.assessedProficiency ?? 'Unavailable'}</dd></div>
              </dl>
              <p>Your previous results will remain available in Assessment History.</p>
              <p>Question sets may overlap with a previous attempt.</p>
            </section>
            {fallback && <AssessmentConfigurationSummary skill={skill} configuration={fallback} />}
            <section className="skill-profile__panel skill-assessment__setup">
              {!fallback && <p>The previous settings are unavailable. Customize this attempt to continue.</p>}
              <div className="skill-assessment__session-actions">
                {fallback && <Link className="skill-assessment__continue" to={assessmentRetakePath(previous.id, preview, assessmentInstructionsSegment, true)}>Use Previous Settings</Link>}
                <Link className="skill-assessment__continue" to={assessmentRetakePath(previous.id, preview, assessmentSetupSegment)}>Customize Assessment</Link>
                <Link className="skill-profile__back" to={history}>Cancel Retake</Link>
              </div>
            </section>
          </>
        )}
      </AssessmentRetakeContext>
    </>
  )
}
