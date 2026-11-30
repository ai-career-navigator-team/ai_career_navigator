import { useOutletContext } from 'react-router-dom'
import { skillProfilePath } from '../components/my-skills/mySkillsSections.js'
import AssessmentHeader from '../components/my-skills/assessment/AssessmentHeader'
import AssessmentHistory from '../components/my-skills/assessment/AssessmentHistory'
import AssessmentOverview from '../components/my-skills/assessment/AssessmentOverview'
import AssessmentStart from '../components/my-skills/assessment/AssessmentStart'
import SkillCollectionStatus from '../components/my-skills/profile/SkillCollectionStatus'

export default function SkillAssessment() {
  const { skills, error, retry, selectedSkill, selectSkill, selectionUnavailable } = useOutletContext()

  return (
    <>
      <AssessmentHeader
        title="Skill Assessment"
        description="Evaluate your skills and understand your proficiency."
        backTo={skillProfilePath}
        backLabel="Back to My Skill Profile"
      />
      {skills
        ? <AssessmentOverview skills={skills} />
        : <SkillCollectionStatus error={error} retry={retry} />}
      <AssessmentStart
        skills={skills}
        selectedSkill={selectedSkill}
        selectSkill={selectSkill}
        selectionUnavailable={selectionUnavailable}
      />
      <AssessmentHistory />
    </>
  )
}
