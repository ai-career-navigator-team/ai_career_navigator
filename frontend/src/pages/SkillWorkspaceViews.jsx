import { skillFailure } from '../components/my-skills/skillFailure'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import MySkillsNavigation from '../components/my-skills/MySkillsNavigation'
import AssessmentHeader from '../components/my-skills/assessment/AssessmentHeader'
import { skillAssessmentPath } from '../components/my-skills/mySkillsSections'
import useDemoResource from '../components/career-demo/useDemoResource'
import { careerText } from '../lib/careers'
import { useLocale } from '../lib/locale'
import { useSession } from '../session/session'
import '../styles/my-skills.css'
import '../styles/my-skill-profile.css'
import '../styles/skill-assessment.css'

function Feedback({ resource }) {
  const { t } = useLocale()
  return <>
    {resource.loading && <p role="status">{t('Loading…', '加载中…')}</p>}
    {resource.error && <div role="alert">{skillFailure(resource.error, t)}{' '}
      <button type="button" onClick={resource.reload}>{t('Retry', '重试')}</button></div>}
  </>
}

function Workspace({ title, children }) {
  const { t } = useLocale()
  return <div className="my-skills"><MySkillsNavigation>
    <main className="my-skills__main skill-profile skill-workspace">
      <AssessmentHeader title={title} backTo="/my-skills" backLabel={t('Back to My Skills', '返回我的技能')} />
      {children}
    </main>
  </MySkillsNavigation></div>
}

export function SkillAttempt({ attempt: requestedAttempt, resultOnly = false }) {
  const { t } = useLocale()
  const { attemptId: routeAttempt } = useParams()
  const attemptId = requestedAttempt ?? routeAttempt
  const resource = useDemoResource('/api/skills/assessments/' + encodeURIComponent(attemptId))
  const attempt = resource.data?.attempt
  const completed = Boolean(attempt?.completed_at)
  return <>
    <AssessmentHeader title={resultOnly ? t('Assessment Results', '评估结果') : t('Skill Assessment', '技能评估')}
      backTo={skillAssessmentPath + '/history'} backLabel={t('Assessment history', '评估历史')} />
    <Feedback resource={resource} />
    {attempt && (resultOnly && !completed
      ? <section className="skill-profile__panel">
        <p>{t('This assessment is still in progress.', '此评估仍在进行中。')}</p>
        <Link to={skillAssessmentPath + '/' + encodeURIComponent(attemptId)}>{t('Continue assessment', '继续评估')}</Link>
      </section>
      : <AttemptForm key={attemptId} attempt={attempt} setResult={resource.setData} />)}
    {completed && <div className="connected-tools">
      {!resultOnly && <Link to={skillAssessmentPath + '/results?session=' + encodeURIComponent(attemptId)}>
        {t('Open saved result', '打开已保存的结果')}
      </Link>}
      <Link to={skillAssessmentPath + '/retake?session=' + encodeURIComponent(attemptId)}>{t('Retake assessment', '重新评估')}</Link>
    </div>}
  </>
}

function AttemptForm({ attempt, setResult }) {
  const { t } = useLocale()
  const { request } = useSession()
  const [answers, setAnswers] = useState(() => attempt.answers ?? attempt.questions.map(() => ''))
  const [pending, setPending] = useState(null)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState(null)
  async function submit(event, draft = false) {
    event.preventDefault()
    if (pending) return
    setPending(draft ? 'draft' : 'evaluation')
    setSaved(false)
    setError(null)
    try {
      setResult(await request(`/api/skills/assessments/${attempt.id}${draft ? '' : '/submit'}`, {
        method: draft ? 'PATCH' : 'POST', body: { answers: answers.map(answer => answer.trim()) },
      }))
      setSaved(draft)
    } catch (failure) {
      setError(failure)
    } finally {
      setPending(false)
    }
  }
  const answered = answers.filter(answer => answer.trim()).length
  return <form className="skill-profile__panel skill-assessment__setup skill-workspace" onSubmit={submit}>
    <h2>{attempt.skill_name}</h2>
    {saved && <p role="status">{t('Draft saved.', '草稿已保存。')}</p>}
    {attempt.evaluation && <div role="status">
      <strong>{t('AI evaluation', 'AI 评估')} · {attempt.evaluation.percent}%</strong>
      <p>{attempt.evaluation.level ? t(`Assessed proficiency: ${attempt.evaluation.level}/5`, `实操熟练度：${attempt.evaluation.level}/5`)
        : t('No practical proficiency recorded for this attempt.', '此评估未记录实操熟练度。')}</p>
      <p>{t('Feedback reflects the work submitted in this exercise.', '反馈仅反映本次练习提交的作答。')}</p>
    </div>}
    {!attempt.evaluation && <p>{t(`${answered} of ${answers.length} answered`, `已回答 ${answered}/${answers.length} 题`)}</p>}
    {attempt.questions.map((question, index) => <div key={index} className="skill-profile__field">
      <label>
        <strong>{index + 1}. {question.kind === 'practical' ? t('Practical task', '实操任务') : t('Question', '问题')}</strong>
        <span>{question.prompt}</span>
        <small>{t('Evaluation criterion', '评估标准')}{' · '}{question.criterion}</small>
        <textarea required maxLength={2200} rows={4} value={answers[index]} readOnly={Boolean(pending || attempt.evaluation)}
          onChange={event => {
            setSaved(false)
            setAnswers(previous => previous.map((answer, ordinal) => ordinal === index ? event.target.value : answer))
          }} />
      </label>
      {attempt.evaluation && <p>{attempt.evaluation.ratings[index].score}/4 · {attempt.evaluation.ratings[index].feedback}</p>}
    </div>)}
    {error && <p role="alert">{skillFailure(error, t)}</p>}
    {!attempt.evaluation && <p>{t('Submitted answers are sent to the AI service for feedback. Use fictional examples and omit personal information.', '提交的答案将由 AI 服务评估。请使用虚构示例并省略个人信息。')}</p>}
    {!attempt.evaluation && <div className="skill-dialog__actions">
      <button type="button" disabled={Boolean(pending)} onClick={event => void submit(event, true)}>
        {pending === 'draft' ? t('Saving draft…', '正在保存草稿…') : t('Save draft', '保存草稿')}
      </button>
      <button type="submit" className="skill-assessment__continue" disabled={Boolean(pending) || answered < answers.length}>
      {pending === 'evaluation' ? t('Evaluating answers…', '正在评估答案…') : t('Submit for evaluation', '提交评估')}
    </button></div>}
  </form>
}

export function SkillDevelopment() {
  const { t, locale } = useLocale()
  const { request } = useSession()
  const [params, setParams] = useSearchParams()
  const skills = useDemoResource('/api/skills')
  const id = skills.data?.skills.find(skill => String(skill.id) === params.get('skillId'))?.id
  const plan = useDemoResource(id ? `/api/skills/${id}/development?language=${locale}` : null)
  const [action, setAction] = useState(null)
  const actionKey = `${id}:${locale}`
  const current = action?.key === actionKey ? action : null
  async function save(body) {
    setAction({ key: actionKey, pending: true })
    try {
      const result = await request(`/api/skills/${id}/development`, { method: body ? 'PATCH' : 'POST', body: { language: locale, ...body } })
      plan.setData(result)
      setAction(null)
    } catch (error) {
      setAction({ key: actionKey, error })
    }
  }
  return <Workspace title={t('Skill Development', '技能发展')}>
    <section className="skill-profile__panel skill-assessment__setup">
      <Feedback resource={skills} />
      {skills.data?.skills.length > 0 && <label className="skill-profile__field">{t('Skill to develop', '要提升的技能')}
        <select value={id ?? ''} disabled={current?.pending} onChange={event => setParams(event.target.value ? { skillId: event.target.value } : {})}>
          <option value="">{t('Choose a skill', '选择技能')}</option>
          {skills.data.skills.map(skill => <option value={skill.id} key={skill.id}>{skill.name}</option>)}
        </select>
      </label>}
      {skills.data?.skills.length === 0 && <Link to="/my-skills/explore">{t('Explore and add your first skill', '探索并添加第一项技能')}</Link>}
      <Feedback resource={plan} />
      {plan.data && <>
        {plan.data.plan ? <div aria-busy={current?.pending}>
          {current?.pending && <p role="status">{t('Saving progress…', '正在保存进度…')}</p>}
          <h2>{t('Your AI-generated learning plan', 'AI 生成的学习计划')}</h2>
          <p role="status">{plan.data.plan.completed.length}/3 {t('complete', '已完成')}</p>
          <ol>{plan.data.plan.guidance.steps.map((step, index) => <li key={index}>
            <h3>{step.objective}</h3><p>{step.exercise}</p><p>{t('Completion criterion', '完成标准')} · {step.completion}</p>
            <label><input type="checkbox" checked={plan.data.plan.completed.includes(index)} disabled={current?.pending}
              onChange={event => void save({ step: index, done: event.target.checked })} /> {t('Complete', '已完成')}</label>
          </li>)}</ol>
        </div> : <button className="skill-assessment__continue" disabled={current?.pending} onClick={() => void save()}>
          {current?.pending ? t('Generating plan…', '正在生成计划…') : t('Generate learning plan', '生成学习计划')}
        </button>}
        <h2>{t('Resources for this skill', '此技能的学习资源')}</h2>
        {plan.data.resources.length ? <ul>{plan.data.resources.map(resource => <li key={resource.id}>
          <a href={resource.url} target="_blank" rel="noreferrer">{resource.title}</a> · {resource.provider}
        </li>)}</ul> : <p>{t('The Learning Hub has no exact resource match for this skill yet.', '学习中心目前没有与此技能准确匹配的资源。')}</p>}
      </>}
      {current?.error && <p role="alert">{skillFailure(current.error, t)}</p>}
    </section>
  </Workspace>
}

export function ExploreSkills() {
  const { t, locale } = useLocale()
  const { request } = useSession()
  const careers = useDemoResource('/api/careers')
  const inventory = useDemoResource('/api/skills')
  const [field, setField] = useState('')
  const [roleId, setRoleId] = useState('')
  const [search, setSearch] = useState('')
  const [action, setAction] = useState(null)
  const roles = careers.data ?? []
  const fields = new Map(roles.map(role => [role.market_pulse?.career_field, careerText(role, locale).field]).filter(([key]) => key))
  const matches = roles.filter(role => (!field || role.market_pulse?.career_field === field) &&
    [role.title, careerText(role, locale).title].some(title => title.toLowerCase().includes(search.trim().toLowerCase())))
  const role = matches.find(item => String(item.id) === roleId)
  const keySkills = role?.market_pulse?.key_skills
  const names = Array.isArray(keySkills) ? keySkills : []
  const translations = role?.market_pulse?.translations?.[locale]?.key_skills
  const localizedNames = Array.isArray(translations) && translations.length === names.length ? translations : []
  async function add(name) {
    setAction({ name, pending: true })
    try {
      const { skill } = await request('/api/skills', { method: 'POST', body: { name } })
      inventory.setData({ skills: [...inventory.data.skills, skill] })
      setAction({ name })
    } catch (error) {
      setAction({ name, error })
    }
  }
  return <Workspace title={t('Explore Skills', '探索技能')}>
    <section className="skill-profile__panel skill-assessment__setup">
      <Feedback resource={careers} /><Feedback resource={inventory} />
      {careers.data && <>
        <label className="skill-profile__field">{t('Career field', '职业领域')}
          <select value={field} onChange={event => { setField(event.target.value); setRoleId('') }}>
            <option value="">{t('All fields', '所有领域')}</option>
            {[...fields].map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="skill-profile__field">{t('Search professions', '搜索职业')}
          <input type="search" value={search} onChange={event => { setSearch(event.target.value); setRoleId('') }} />
        </label>
        <label className="skill-profile__field">{t('Profession', '职业')}
          <select value={roleId} onChange={event => setRoleId(event.target.value)}>
            <option value="">{matches.length ? t('Choose a profession', '选择职业') : t('No professions match', '没有匹配的职业')}</option>
            {matches.map(item => <option value={item.id} key={item.id}>{careerText(item, locale).title}</option>)}
          </select>
        </label>
      </>}
      {role && <ul className="skill-workspace__catalog">{names.map((name, index) => {
        const existing = inventory.data?.skills.some(item => item.name.toLowerCase() === name.toLowerCase())
        return <li key={name}>
          {localizedNames?.[index] || name}{' '}
          <button type="button" disabled={existing || action?.pending || !inventory.data} onClick={() => void add(name)}>
            {existing ? t('In your profile', '已在档案中') : t('Add skill', '添加技能')}
          </button>
        </li>
      })}</ul>}
      {role && !names.length && <p>{t('No skills are listed for this profession.', '此职业暂无技能要求。')}</p>}
      {action?.error && <p role="alert">{action.error.status === 409
        ? t('This skill is already in your profile.', '此技能已在档案中。') : skillFailure(action.error, t)}</p>}
      <Link to="/my-skills/profile">{t('Open My Skill Profile', '打开我的技能档案')}</Link>
    </section>
  </Workspace>
}
