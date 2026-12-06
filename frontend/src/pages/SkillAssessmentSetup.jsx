import { useId } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { assessmentInstructionsSegment, assessmentRetakePath, skillAssessmentPath } from '../components/my-skills/mySkillsSections.js'
import AssessmentConfigurationFields from '../components/my-skills/assessment/AssessmentConfigurationFields'
import AssessmentConfigurationSummary from '../components/my-skills/assessment/AssessmentConfigurationSummary'
import AssessmentRetakeContext from '../components/my-skills/assessment/AssessmentRetakeContext'
import AssessmentHeader from '../components/my-skills/assessment/AssessmentHeader'
import AssessmentSkillDetails from '../components/my-skills/assessment/AssessmentSkillDetails'
import useAssessmentDraft from '../components/my-skills/assessment/useAssessmentDraft'
import SkillCollectionStatus from '../components/my-skills/profile/SkillCollectionStatus'

export default function SkillAssessmentSetup() {
  const [params] = useSearchParams()
  return params.has('retake') ? (
    <AssessmentRetakeContext>{retake => <Setup retake={retake} />}</AssessmentRetakeContext>
  ) : <Setup />
}

function Setup({ retake }) {
  const { scope, skills, error, retry, selectSkill } = useOutletContext()
  const [params] = useSearchParams()
  const skillId = params.get('skillId')
  const skill = retake?.skill ?? (skillId?.trim() ? skills?.find(entry => entry.id === skillId) : undefined)

  return (
    <>
      <AssessmentHeader
        title="Assessment Setup"
        description="Choose your assessment preferences."
        backTo={retake ? assessmentRetakePath(retake.previous.id, retake.preview) : skillAssessmentPath}
        backLabel={retake ? 'Back to Retake Assessment' : 'Back to Skill Assessment'}
        onBack={skill && !retake ? () => selectSkill(skill.id) : undefined}
      />
      {!retake && !skills && <SkillCollectionStatus error={error} retry={retry} />}
      {skills && !skill && (
        <section className="skill-profile__panel skill-assessment__setup">
          <h2>{skillId ? 'Skill unavailable' : 'Select a skill first'}</h2>
          <p role="status">Return to Skill Assessment and choose a skill from your current profile.</p>
        </section>
      )}
      {skill && <AssessmentConfiguration key={JSON.stringify([scope, skill.id])} scope={retake?.draftScope ?? scope} skill={skill} retake={retake} />}
    </>
  )
}

function AssessmentConfiguration({ scope, skill, retake }) {
  const id = useId()
  const { configuration, failure, update, retry } = useAssessmentDraft(scope, skill.id, { fallback: retake?.fallback })

  return (
    <>
      <section className="skill-profile__panel skill-assessment__setup">
        <h2>Selected Skill</h2>
        <strong>{skill.name}</strong>
        <AssessmentSkillDetails skill={skill} />
      </section>
      <AssessmentConfigurationFields configuration={configuration} onChange={update} />
      <AssessmentConfigurationSummary skill={skill} configuration={configuration} />
      {failure && (
        <div className="skill-profile__panel skill-profile__storage">
          <p role="alert">
            {failure === 'read'
              ? 'Your draft could not be loaded. The default preferences are shown.'
              : 'Your draft could not be saved. Your preferences are available on this page.'}
          </p>
          <button type="button" onClick={retry}>{failure === 'read' ? 'Retry loading draft' : 'Retry saving draft'}</button>
        </div>
      )}
      <div className="skill-profile__panel skill-assessment__setup">
        {failure ? (
          <>
            <button type="button" className="skill-assessment__continue" disabled aria-describedby={id}>
              Continue to Instructions
            </button>
            <p id={id}>Resolve the draft storage error to continue with these preferences.</p>
          </>
        ) : (
          <Link
            className="skill-assessment__continue"
            to={retake ? assessmentRetakePath(retake.previous.id, retake.preview, assessmentInstructionsSegment) : {
              pathname: `${skillAssessmentPath}/${assessmentInstructionsSegment}`,
              search: new URLSearchParams({ skillId: skill.id }).toString(),
            }}
          >
            Continue to Instructions
          </Link>
        )}
      </div>
    </>
  )
}
