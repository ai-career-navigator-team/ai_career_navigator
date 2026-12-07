import useDemoResource from '../components/career-demo/useDemoResource'
import { useLocale } from '../lib/locale'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { skillAssessmentPath, skillProfilePath } from '../components/my-skills/mySkillsSections.js'
import { isUuid } from '../components/connected/requests'
import { SkillAttempt } from './SkillWorkspaceViews'
import AssessmentHeader from '../components/my-skills/assessment/AssessmentHeader'
import AssessmentHistory from '../components/my-skills/assessment/AssessmentHistory'
import AssessmentOverview from '../components/my-skills/assessment/AssessmentOverview'
import AssessmentStart from '../components/my-skills/assessment/AssessmentStart'
import SkillCollectionStatus from '../components/my-skills/profile/SkillCollectionStatus'

export default function SkillAssessment({ view }) {
  const [params] = useSearchParams()
  const id = params.get('session') ?? params.get('attemptId')
  if (view === 'results' && isUuid(id)) return <SkillAttempt attempt={id} resultOnly />
  return <AssessmentIndex view={view} invalidResult={view === 'results' && Boolean(id)} />
}

function AssessmentIndex({ view, invalidResult }) {
  const { t } = useLocale()
  const history = useDemoResource('/api/skills/assessments')
  const { skills, error, retry, selectedSkill, selectSkill, selectionUnavailable } = useOutletContext()

  if (view) return <>
    <AssessmentHeader title={view === 'results' ? t('Assessment Results', '评估结果') : t('Assessment History', '评估历史')}
      backTo={skillAssessmentPath} backLabel={t('Back to Skill Assessment', '返回技能评估')} />
    {invalidResult && <p role="status">{t('This result link could not be opened. Choose a saved result below.', '无法打开此结果链接，请在下方选择已保存的结果。')}</p>}
    <AssessmentHistory history={history} view={view} />
  </>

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
      <AssessmentHistory history={history}>
        <Link to={skillAssessmentPath + '/history'}>{t('Open assessment history', '打开评估历史')}</Link>
      </AssessmentHistory>
    </>
  )
}
