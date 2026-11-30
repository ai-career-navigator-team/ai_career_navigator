import { useLocale } from '../lib/locale'
import { useState } from 'react'
import { useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { skillAssessmentPath } from '../components/my-skills/mySkillsSections.js'
import AssessmentConfigurationFields from '../components/my-skills/assessment/AssessmentConfigurationFields'
import AssessmentConfigurationSummary from '../components/my-skills/assessment/AssessmentConfigurationSummary'
import AssessmentHeader from '../components/my-skills/assessment/AssessmentHeader'
import AssessmentSkillDetails from '../components/my-skills/assessment/AssessmentSkillDetails'
import useAssessmentDraft from '../components/my-skills/assessment/useAssessmentDraft'
import { useSession } from '../session/session'
import { skillFailure } from '../components/my-skills/skillFailure'
import SkillCollectionStatus from '../components/my-skills/profile/SkillCollectionStatus'

export default function SkillAssessmentSetup() {
  const { t } = useLocale()
  const { scope, skills, error, retry, selectSkill } = useOutletContext()
  const [params] = useSearchParams()
  const skillId = params.get('skillId')
  const skill = skillId?.trim() ? skills?.find(entry => entry.id === skillId) : undefined

  return (
    <>
      <AssessmentHeader
        title={t('Assessment Setup','评估设置')}
        description={t('Choose your assessment preferences.','选择评估偏好。')}
        backTo={skillAssessmentPath}
        backLabel={t('Back to Skill Assessment','返回技能评估')}
        onBack={skill ? () => selectSkill(skill.id) : undefined}
      />
      {!skills && <SkillCollectionStatus error={error} retry={retry} />}
      {skills && !skill && (
        <section className="skill-profile__panel skill-assessment__setup">
          <h2>{skillId ? t('Skill unavailable', '技能不可用') : t('Select a skill first', '请先选择技能')}</h2>
          <p role="status">{t('Return to Skill Assessment and choose a skill from your current profile.', '返回技能评估，从档案中选择一项技能。')}</p>
        </section>
      )}
      {skill && <AssessmentConfiguration key={JSON.stringify([scope, skill.id])} scope={scope} skill={skill} />}
    </>
  )
}

function AssessmentConfiguration({ scope, skill }) {
  const { t, locale } = useLocale()
  const { request } = useSession()
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [startError, setStartError] = useState(null)
  const { configuration, failure, update, retry } = useAssessmentDraft(scope, skill.id)

  async function start() {
    setPending(true)
    setStartError(null)
    try {
      const { attempt } = await request(`/api/skills/${skill.id}/assessments`, {
        method: 'POST',
        body: { type: configuration.type, difficulty: configuration.difficulty, count: configuration.questionCount, language: locale },
      })
      navigate(`${skillAssessmentPath}/${attempt.id}`)
    } catch (error) {
      setStartError(error)
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <section className="skill-profile__panel skill-assessment__setup">
        <h2>{t('Selected Skill', '所选技能')}</h2>
        <strong>{skill.name}</strong>
        <AssessmentSkillDetails skill={skill} />
      </section>
      <AssessmentConfigurationFields configuration={configuration} onChange={update} />
      <AssessmentConfigurationSummary skill={skill} configuration={configuration} />
      {failure && (
        <div className="skill-profile__panel skill-profile__storage">
          <p role="alert">
            {failure === 'read'
              ? t('Your draft could not be loaded. The default preferences are shown.', '无法加载草稿，已显示默认设置。')
              : t('Your draft could not be saved. Your preferences are available on this page.', '无法保存草稿，当前页面仍保留你的设置。')}
          </p>
          <button type="button" onClick={retry}>{failure === 'read' ? t('Retry loading draft', '重试加载草稿') : t('Retry saving draft', '重试保存草稿')}</button>
        </div>
      )}
      <div className="skill-profile__panel skill-assessment__setup">
        <button type="button" className="skill-assessment__continue" disabled={pending || !configuration} onClick={start}>
          {pending ? t('Generating assessment…', '正在生成评估…') : t('Start assessment', '开始评估')}
        </button>
        {startError && <p role="alert">{skillFailure(startError, t)}</p>}
      </div>
    </>
  )
}
