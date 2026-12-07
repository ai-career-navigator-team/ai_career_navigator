import { useState } from 'react'
import { Link, useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { useLocale } from '../lib/locale'
import useDemoResource from '../components/career-demo/useDemoResource'
import { RequestState } from '../components/career-demo/DemoPanel'
import { isUuid, pathId, useMutation } from '../components/connected/requests'
import { skillAssessmentPath } from '../components/my-skills/mySkillsSections.js'
import AssessmentConfigurationFields from '../components/my-skills/assessment/AssessmentConfigurationFields'
import AssessmentConfigurationSummary from '../components/my-skills/assessment/AssessmentConfigurationSummary'
import AssessmentHeader from '../components/my-skills/assessment/AssessmentHeader'
import AssessmentHistory from '../components/my-skills/assessment/AssessmentHistory'
import AssessmentSkillDetails from '../components/my-skills/assessment/AssessmentSkillDetails'
import {
  ASSESSMENT_DIFFICULTIES, ASSESSMENT_QUESTION_COUNTS, createAssessmentConfiguration
} from '../components/my-skills/assessment/assessmentConfiguration.js'
import useAssessmentDraft from '../components/my-skills/assessment/useAssessmentDraft'
import { skillFailure } from '../components/my-skills/skillFailure'
import SkillCollectionStatus from '../components/my-skills/profile/SkillCollectionStatus'

const historyPath = skillAssessmentPath + '/history'

export default function SkillAssessmentSetup({ instructions = false, retake = false }) {
  const { t } = useLocale()
  const { scope, skills, error, retry, selectSkill } = useOutletContext()
  const [params] = useSearchParams()
  const previousId = retake ? params.get('session') ?? params.get('attemptId') : params.get('retake')
  const previous = useDemoResource(isUuid(previousId) ? '/api/skills/assessments/' + pathId(previousId) : null)
  const history = useDemoResource(retake && !isUuid(previousId) ? '/api/skills/assessments' : null)
  const attempted = previous.data?.attempt
  const skillId = attempted ? String(attempted.skill_id) : params.get('skillId')
  const skill = skillId ? skills?.find(entry => entry.id === skillId) : null
  const canRetake = !previousId || Boolean(attempted?.completed_at && skill)
  const setupQuery = new URLSearchParams(skillId ? { skillId } : {})
  if (previousId) setupQuery.set('retake', previousId)
  const setupPath = skillAssessmentPath + '/setup?' + setupQuery

  return <>
    <AssessmentHeader
      title={retake ? t('Retake Assessment', '重新评估') : instructions ? t('Assessment Instructions', '评估说明')
        : t('Assessment Setup', '评估设置')}
      description={retake ? t('Review the completed attempt before starting a new one.', '开始新的评估前，请查看已完成的评估。')
        : instructions ? t('Review what to expect before you begin.', '开始前请查看评估说明。')
          : t('Choose your assessment preferences.', '选择评估偏好。')}
      backTo={retake ? historyPath : instructions ? setupPath : skillAssessmentPath}
      backLabel={retake ? t('Back to Assessment History', '返回评估历史') : instructions
        ? t('Back to Assessment Setup', '返回评估设置') : t('Back to Skill Assessment', '返回技能评估')}
      onBack={!retake && !instructions && skill ? () => selectSkill(skill.id) : undefined}
    />
    <RequestState {...previous} retry={previous.reload} />
    {previousId && !isUuid(previousId) && <p role="status">{t('This attempt link could not be opened.', '无法打开此评估链接。')}</p>}
    {retake && !isUuid(previousId) && <AssessmentHistory history={history} view="retake" />}
    {previousId && (previous.error || attempted && !attempted.completed_at) && <Link to={historyPath}>
      {t('Choose a completed assessment from history', '从历史记录中选择已完成的评估')}
    </Link>}
    {(!retake || attempted?.completed_at) && !skills && <SkillCollectionStatus error={error} retry={retry} />}
    {(!retake || attempted?.completed_at) && skills && !skill && !previous.loading && !previous.error &&
      <section className="skill-profile__panel skill-assessment__setup">
        <h2>{skillId ? t('Skill unavailable', '技能不可用') : t('Select a skill first', '请先选择技能')}</h2>
        <Link to={skillAssessmentPath}>{t('Choose a skill from your current profile', '从当前技能档案中选择技能')}</Link>
      </section>}
    {retake && attempted?.completed_at && skill && <RetakeDetails previous={attempted} setupPath={setupPath} />}
    {!retake && skill && canRetake && <AssessmentConfiguration key={JSON.stringify([scope, skill.id, previousId, instructions])}
      scope={previousId ? JSON.stringify([scope, 'retake', previousId]) : scope} skill={skill}
      previous={attempted} instructions={instructions} query={setupQuery.toString()} />}
  </>
}

function RetakeDetails({ previous, setupPath }) {
  const { t, locale } = useLocale()
  return <section className="skill-profile__panel skill-assessment__setup">
    <h2>{previous.skill_name}</h2>
    <dl className="skill-assessment__summary">
      <div><dt>{t('Previous assessment date', '上次评估日期')}</dt>
        <dd>{new Date(previous.completed_at).toLocaleDateString(locale)}</dd></div>
      <div><dt>{t('Previous score', '上次评分')}</dt>
        <dd>{previous.evaluation?.percent != null ? previous.evaluation.percent + '%' : '—'}</dd></div>
    </dl>
    <p>{t('Your previous result stays in Assessment History. You can change the settings for this new attempt.',
      '上次结果将保留在评估历史中。你可以调整新一次评估的设置。')}</p>
    <Link className="skill-assessment__continue" to={setupPath}>{t('Configure new assessment', '设置新评估')}</Link>
  </section>
}

function AssessmentConfiguration({ scope, skill, previous, instructions, query }) {
  const { t, locale } = useLocale()
  const navigate = useNavigate()
  const location = useLocation()
  const start = useMutation()
  const [confirmed, setConfirmed] = useState(false)
  const preferences = previous ? {
    ...(ASSESSMENT_DIFFICULTIES.includes(previous.difficulty) && { difficulty: previous.difficulty }),
    ...(ASSESSMENT_QUESTION_COUNTS.includes(previous.questions.length) && { questionCount: previous.questions.length })
  } : undefined
  const draft = useAssessmentDraft(scope, skill.id, preferences)
  const configuration = instructions && location.state?.configuration?.skillId === skill.id
    ? createAssessmentConfiguration(skill.id, location.state.configuration) ?? draft.configuration : draft.configuration

  return <>
    <section className="skill-profile__panel skill-assessment__setup">
      <h2>{t('Selected Skill', '所选技能')}</h2>
      <strong>{skill.name}</strong>
      <AssessmentSkillDetails skill={skill} />
    </section>
    {!instructions && <AssessmentConfigurationFields configuration={configuration} onChange={draft.update} />}
    <AssessmentConfigurationSummary skill={skill} configuration={configuration} />
    {draft.failure && <div className="skill-profile__panel skill-profile__storage">
      <p role="alert">{draft.failure === 'read'
        ? t('Your draft could not be loaded. The default preferences are shown.', '无法加载草稿，已显示默认设置。')
        : t('Your draft could not be saved. Your preferences are available on this page.', '无法保存草稿，当前页面仍保留你的设置。')}</p>
      <button type="button" onClick={draft.retry}>{t('Retry', '重试')}</button>
    </div>}
    <section className="skill-profile__panel skill-assessment__setup">
      {instructions ? <>
        <h2>{t('Before you start', '开始之前')}</h2>
        <ul>
          <li>{t('Set aside the estimated time. You can save a draft and resume later.', '请预留预计所需的时间。你可以保存草稿并稍后继续。')}</li>
          <li>{t('Read each prompt and its criterion. Use fictional examples and omit personal information.',
            '阅读每道题及其评估标准。请使用虚构示例并省略个人信息。')}</li>
        </ul>
        <label><input type="checkbox" checked={confirmed} disabled={start.busy} onChange={event => setConfirmed(event.target.checked)} />{' '}
          {t('I have read the assessment instructions.', '我已阅读评估说明。')}</label>
        <button type="button" className="skill-assessment__continue" disabled={!confirmed || start.busy || !configuration} onClick={() =>
          start.run(async request => {
            const { attempt } = await request('/api/skills/' + pathId(skill.id) + '/assessments', {
              method: 'POST',
              body: { type: configuration.type, difficulty: configuration.difficulty, count: configuration.questionCount, language: locale }
            })
            navigate(skillAssessmentPath + '/' + pathId(attempt.id))
          })
        }>{start.busy ? t('Generating assessment…', '正在生成评估…') : t('Start assessment', '开始评估')}</button>
        {start.error && <p role="alert">{skillFailure(start.error, t)}</p>}
      </> : <Link className="skill-assessment__continue" to={skillAssessmentPath + '/instructions?' + query} state={{ configuration }}>
        {t('Continue to instructions', '继续查看说明')}
      </Link>}
    </section>
  </>
}
