import { useId } from 'react'
import { useOutletContext, useSearchParams } from 'react-router-dom'
import { skillAssessmentPath } from '../components/my-skills/mySkillsSections.js'
import AssessmentConfigurationFields from '../components/my-skills/assessment/AssessmentConfigurationFields'
import AssessmentConfigurationSummary from '../components/my-skills/assessment/AssessmentConfigurationSummary'
import AssessmentHeader from '../components/my-skills/assessment/AssessmentHeader'
import AssessmentSkillDetails from '../components/my-skills/assessment/AssessmentSkillDetails'
import useAssessmentDraft from '../components/my-skills/assessment/useAssessmentDraft'
import SkillCollectionStatus from '../components/my-skills/profile/SkillCollectionStatus'

export default function SkillAssessmentSetup() {
  const { scope, skills, error, retry, selectSkill } = useOutletContext()
  const [params] = useSearchParams()
  const skillId = params.get('skillId')
  const skill = skillId?.trim() ? skills?.find(entry => entry.id === skillId) : undefined

  return (
    <>
      <AssessmentHeader
        title="Assessment Setup"
        description="Choose your assessment preferences."
        backTo={skillAssessmentPath}
        backLabel="Back to Skill Assessment"
        onBack={skill ? () => selectSkill(skill.id) : undefined}
      />
      {!skills && <SkillCollectionStatus error={error} retry={retry} />}
      {skills && !skill && (
        <section className="skill-profile__panel skill-assessment__setup">
          <h2>{skillId ? 'Skill unavailable' : 'Select a skill first'}</h2>
          <p role="status">Return to Skill Assessment and choose a skill from your current profile.</p>
        </section>
      )}
      {skill && <AssessmentConfiguration key={JSON.stringify([scope, skill.id])} scope={scope} skill={skill} />}
    </>
  )
}

function AssessmentConfiguration({ scope, skill }) {
  const id = useId()
  const { configuration, failure, update, retry } = useAssessmentDraft(scope, skill.id)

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
        <button type="button" className="skill-assessment__continue" disabled aria-describedby={id}>Continue to Instructions</button>
        <p id={id}>Assessment Instructions will be available in a later step.</p>
      </div>
    </>
  )
}
