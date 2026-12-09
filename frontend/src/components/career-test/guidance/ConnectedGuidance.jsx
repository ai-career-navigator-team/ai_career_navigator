import { useState } from 'react'
import { BookOpen, Compass, MessageCircle, Route } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLocale } from '../../../lib/locale'
import { careerText } from '../../../lib/careers'
import { useSession } from '../../../session/session'
import { RequestState } from '../../career-demo/DemoPanel'
import useDemoResource from '../../career-demo/useDemoResource'
import { MutationStatus } from '../../connected/ConnectedControls'
import { pathId, useMutation } from '../../connected/requests'
import './connected-guidance.css'

export default function ConnectedGuidance() {
  const { t, locale } = useLocale()
  const { user } = useSession()
  const history = useDemoResource('/api/assessment/history')
  const [selection, setSelection] = useState(null)
  const [savedSession, setSavedSession] = useState(null)
  const assessments = history.data?.assessments ?? []
  const result = selection === null ? assessments[0] : assessments.find(item => item.session_id === selection)
  const advice = result?.personalization
  const careers = result?.professions?.slice(0, 4) ?? []
  const linkedCareer = careers[0]
  const mutation = useMutation()
  const actions = advice?.roadmap ?? []
  const progressPath = !user.is_guest && result && actions.length ? '/api/career-match/history/' + pathId(result.session_id) + '/guidance-progress' : null
  const progress = useDemoResource(progressPath)
  const completed = new Set(progress.data?.completed)
  const stepUpdate = useMutation()
  const language = result?.language ?? locale
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })

  function save() {
    const content = [advice?.overview, ...actions.map(({ phase, action, outcome }) =>
      [phase, action, outcome].filter(Boolean).join('\n'))].filter(Boolean).join('\n\n')
    if (!content) return
    void mutation.run(async (request) => {
      await request('/api/learning/notes', { method: 'POST', body: {
        title: t('Career guidance', '职业指导') + ' · ' + date.format(new Date(result.completed_at)), content
      } })
      setSavedSession(result.session_id)
    })
  }

  return <section className="career-test-introduction connected-guidance">
    <header className="connected-guidance-heading"><Compass aria-hidden="true" />
      <h1>{t('Career Guidance', '职业指导')}</h1>
      <p>{t('Turn a completed Career Test into a practical next step.', '根据已完成的职业测评，制定可执行的下一步。')}</p>
    </header>
    <RequestState {...history} retry={history.reload} />
    {history.data && !result && <p>{t('Complete Career Test to see personalized guidance.', '完成职业测评以查看个性化建议。')}{' '}
      <Link to="/career-test/assessment">{t('Start Career Test', '开始职业测评')}</Link></p>}
    {result && <>
      <label>{t('Source assessment', '测评来源')} <select value={result.session_id} onChange={event => setSelection(Number(event.target.value))}>
        {assessments.map(item => <option key={item.session_id} value={item.session_id}>
          {date.format(new Date(item.completed_at))} · {item.session_id}
        </option>)}
      </select></label>
      {language !== locale && <p>{t('Saved assessment guidance is shown in its original language.', '已保存的测评指导保留原始语言。')}</p>}
      <div className="connected-guidance-grid">
        <article><Compass aria-hidden="true" /><h2>{t('Career directions', '职业方向')}</h2>
          <ul>{careers.map(role => <li key={role.slug}>
            {role.id ? <Link to={'/career-match/explore-careers/' + pathId(role.id)}>{careerText(role, locale).title}</Link>
              : careerText(role, locale).title}
            {role.reason && <p lang={language}>{role.reason}</p>}
          </li>)}</ul>
          <Link to="/career-match/my-matches">{t('Open your career matches', '查看职业匹配')}</Link>
        </article>
        <article><Route aria-hidden="true" /><h2>{t('Action plan', '行动计划')}</h2>
          {advice?.overview && <p lang={language}>{advice.overview}</p>}
          <RequestState {...progress} retry={progress.reload} />
          <RequestState error={stepUpdate.error} />
          {actions.length ? <ol>{actions.map(({ phase, action, outcome }, index) => <li key={index} lang={language}>
            <strong>{phase}</strong><p>{action}</p>{outcome && <p>{outcome}</p>}
            {progress.data && <label lang={locale}><input type="checkbox" checked={completed.has(index)} disabled={stepUpdate.busy}
              onChange={event => {
                const checked = event.target.checked
                void stepUpdate.run(async (request) => {
                  await request(progressPath + '/' + index, { method: 'PUT', body: { completed: checked } })
                  progress.reload()
                })
              }} /> {t('Mark guidance step complete', '标记指导步骤已完成')}</label>}
          </li>)}</ol> : <p>{t('Open the roadmap generator to create a plan from the career catalog.', '打开路线图生成器，从职业目录创建计划。')}</p>}
          <Link to={user.is_guest ? '/signup' : '/roadmap/generator/career-path'}>{t('Build a roadmap', '创建路线图')}</Link>
          {!user.is_guest && (advice?.overview || actions.length > 0) && <div>
            <button disabled={mutation.busy || savedSession === result.session_id} onClick={save}>{t('Save guidance to My Book', '将指导保存到我的笔记')}</button>
            <MutationStatus mutation={mutation} />
          </div>}
        </article>
        <article><BookOpen aria-hidden="true" /><h2>{t('Learning resources', '学习资源')}</h2>
          <Link to={'/learning-hub/explore' + (linkedCareer?.slug ? '?profession_slug=' + pathId(linkedCareer.slug) : '')}>
            {t('Explore learning resources', '探索学习资源')}
          </Link>
          <p><Link to="/learning-hub?view=notes">{t('Open saved notes', '打开已保存的笔记')}</Link></p>
        </article>
        <article><MessageCircle aria-hidden="true" /><h2>{t('Career advisor', '职业顾问')}</h2>
          <p>{t('Select Assessment and Career Match in AI Assistant to ask about your latest results.', '在 AI 助手中选择测评和职业匹配，可针对最新结果提出问题。')}</p>
          <Link to={user.is_guest ? '/signup' : '/ai-assistant'}>{t('Ask the Career Assistant', '咨询职业助手')}</Link>
        </article>
      </div>
    </>}
  </section>
}
