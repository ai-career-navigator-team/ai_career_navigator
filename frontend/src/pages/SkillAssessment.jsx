import useDemoResource from '../components/career-demo/useDemoResource'
import { useLocale } from '../lib/locale'
import { useOutletContext } from 'react-router-dom'
import { skillProfilePath } from '../components/my-skills/mySkillsSections.js'
import AssessmentHeader from '../components/my-skills/assessment/AssessmentHeader'
import AssessmentHistory from '../components/my-skills/assessment/AssessmentHistory'
import AssessmentOverview from '../components/my-skills/assessment/AssessmentOverview'
import AssessmentStart from '../components/my-skills/assessment/AssessmentStart'
import SkillCollectionStatus from '../components/my-skills/profile/SkillCollectionStatus'

export default function SkillAssessment() {
  const { t } = useLocale()
  const history = useDemoResource('/api/skills/assessments')
  const { skills, error, retry, selectedSkill, selectSkill, selectionUnavailable } = useOutletContext()

  return (
    <>
      <AssessmentHeader
        title={t('Skill Assessment','技能评估')}
        description={t('Evaluate your skills and understand your proficiency.','评估技能并了解熟练程度。')}
        backTo={skillProfilePath}
        backLabel={t('Back to My Skill Profile','返回我的技能档案')}
      />
      {skills
        ? <AssessmentOverview skills={skills} attempts={history.data?.attempts} />
        : <SkillCollectionStatus error={error} retry={retry} />}
      <AssessmentStart
        skills={skills}
        selectedSkill={selectedSkill}
        selectSkill={selectSkill}
        selectionUnavailable={selectionUnavailable}
      />
      <AssessmentHistory history={history} />
    </>
  )
}
