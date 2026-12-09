import PersonalLibrary from '../components/learning-hub/PersonalLibrary'
import { useEffect, useState } from 'react'
import { BookOpen, Check, Clock3, Code2 } from 'lucide-react'
import LearningHubHome from '../features/learning-hub/LearningHubHome'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { RequestState } from '../components/career-demo/DemoPanel'
import useDemoResource from '../components/career-demo/useDemoResource'
import { ExternalLink, MutationStatus } from '../components/connected/ConnectedControls'
import { pathId, useMutation } from '../components/connected/requests'
import { careerFieldLabel, careerText } from '../lib/careers'
import { useLocale } from '../lib/locale'
import { useSession } from '../session/session'

const progressPath = '/api/learning/progress'
const challenges = '/api/challenges'

function ChallengeDetail({ id }) {
  const { t, locale } = useLocale()
  const { user } = useSession()
  const resource = useDemoResource(challenges + '/' + pathId(id) + '?language=' + locale)
  const progress = useDemoResource(!user.is_guest ? challenges + '/progress' : null)
  const latest = progress.data?.progress.find((item) => item.challenge_id === id)?.latest_submission_id
  const submission = useDemoResource(latest ? challenges + '/submissions/' + pathId(latest) : null)
  const mutation = useMutation()
  const [artifact, setArtifact] = useState('')
  const challenge = resource.data?.challenge
  const attempt = submission.data?.submission ?? null

  return <>
    <Link className="learning-workspace__back" to="/learning-hub?view=practice">{t('Back to practice', '返回实践练习')}</Link>
    <RequestState {...resource} retry={resource.reload} />
    {challenge && <article className="learning-surface learning-challenge">
      <h2>{challenge.title}</h2>
      <p>{challenge.description}</p>
      <p>{challenge.instructions}</p>
      <h3>{t('Expected deliverable', '预期交付成果')}</h3>
      <p>{challenge.expected_deliverable}</p>
      <ul>{challenge.rubric.criteria.map((criterion) => <li key={criterion.id}>{criterion.full_credit_when} · {criterion.points}</li>)}</ul>
      {user.is_guest ? <Link to="/signup">{t('Create an account to submit practice.', '创建账户以提交练习。')}</Link> : <>
        <form className="connected-form" onSubmit={(event) => {
          event.preventDefault()
          if (!artifact.trim()) return
          void mutation.run(async (request) => {
            const saved = await request(challenges + '/' + pathId(id) + '/submissions', {
              method: 'POST', body: { artifact: artifact.trim(), language: locale }
            })
            submission.setData(saved)
            progress.reload()
            setArtifact('')
          })
        }}>
          <label>{t('Your deliverable', '你的交付成果')}
            <textarea required maxLength={6000} value={artifact} onChange={(event) => setArtifact(event.target.value)} />
          </label>
          <button disabled={mutation.busy || !artifact.trim()}>{t('Submit practice', '提交练习')}</button>
        </form>
        <RequestState {...progress} retry={progress.reload} />
        <RequestState {...submission} retry={submission.reload} />
        {attempt && <>
          <h3>{t('Latest saved submission', '最近保存的提交')}</h3>
          <p>{attempt.artifact}</p>
          {attempt.evaluation?.status === 'ai' && <section>
            <h4>{t('AI practice feedback', 'AI 练习反馈')}</h4>
            <p>{attempt.evaluation.points}/{attempt.evaluation.max_points}</p>
            <ul>{attempt.evaluation.criteria?.map((item) => <li key={item.id}>
              <p>{item.points}/{item.max_points} · {item.feedback}</p>
              {item.evidence && <blockquote>{item.evidence}</blockquote>}
            </li>)}</ul>
          </section>}
          {attempt.status === 'unavailable' && <p>{t('AI feedback is unavailable. Your submission is saved.', 'AI 反馈暂不可用，提交已保存。')}</p>}
          {attempt.status === 'evaluating' && <button onClick={submission.reload}>{t('Check evaluation', '查看评估进度')}</button>}
          {['submitted', 'unavailable'].includes(attempt.status) && <button disabled={mutation.busy} onClick={() => mutation.run(async (request) =>
            submission.setData(await request(challenges + '/submissions/' + pathId(attempt.id) + '/evaluate', { method: 'POST' }))
          )}>{t('Request feedback', '请求反馈')}</button>}
        </>}
      </>}
    </article>}
    <MutationStatus mutation={mutation} />
  </>
}

function Library({ mode }) {
  const { t, locale } = useLocale()
  const { user } = useSession()
  const [field, setField] = useState('')
  const [query, setQuery] = useState('')
  const [params] = useSearchParams()
  const [profession, setProfession] = useState(() => params.get('profession_slug') ?? '')
  const [visible, setVisible] = useState(18)
  const careers = useDemoResource('/api/careers?view=picker')
  const filters = new URLSearchParams({ language: locale, ...(profession ? { profession_slug: profession } : {}) })
  const reference = useDemoResource('/api/learning/resources?' + filters)
  const practice = useDemoResource(mode === 'practice' ? challenges + '?' + filters : null)
  const progress = useDemoResource(!user.is_guest ? progressPath + '?language=' + locale : null)
  const mutation = useMutation()
  const fields = [...new Set(careers.data?.map((item) => item.category).filter(Boolean) ?? [])]
  const professions = (careers.data ?? []).filter((item) => !field || item.category === field)
    .map((item) => ({ slug: item.slug, title: careerText(item, locale).title }))
    .sort((left, right) => left.title.localeCompare(right.title, locale))
  const progressById = new Map(progress.data?.progress.map((item) => [item.resource_id, item]))
  function updateProgress(id, body) {
    return mutation.run(async (request) => {
      const { progress: updated } = await request(progressPath + '/' + pathId(id), { method: 'PATCH', body })
      progress.setData({ ...progress.data, progress: [...progress.data.progress.filter((row) => row.resource_id !== id), updated] })
    })
  }
  const entries = reference.data?.resources.filter((item) => (!field || item.careerFields.includes(field)) &&
    (!query.trim() || [item.title, item.provider, ...item.skills].some((text) => text.toLowerCase().includes(query.trim().toLowerCase()))) &&
    (mode === 'catalog' || Boolean(progressById.get(item.id)?.[({ saved: 'bookmarked_at', completed: 'completed_at', started: 'started_at', scheduled: 'remind_at' })[mode]])))
  const tasks = practice.data?.challenges.filter((item) => (!field || item.career_field === field) &&
    (!query.trim() || item.title.toLowerCase().includes(query.trim().toLowerCase())))

  return <>
    {!user.is_guest && ['started', 'completed'].includes(mode) && <Link className="learning-workspace__back" to="/learning-hub?view=scheduled">
      <Clock3 size={17} aria-hidden="true" /> {t('Scheduled reminders', '已安排的提醒')}
    </Link>}
    {!user.is_guest && mode === 'scheduled' && <Link className="learning-workspace__back" to="/learning-hub?view=completed">
      <Check size={17} aria-hidden="true" /> {t('Completed resources', '已完成资源')}
    </Link>}
    {mode === 'scheduled' && <p>{t('To receive scheduled reminders, enable Learning Reminders in Settings.', '请在设置中启用学习提醒，以接收已安排的提醒。')}{' '}
      <Link to="/settings">{t('Open Settings', '打开设置')}</Link></p>}
    <div className="learning-surface connected-filters">
      <label>{t('Career field', '职业领域')} <select value={field} onChange={(event) => { setField(event.target.value); setProfession(''); setVisible(18) }}>
        <option value="">{t('All fields', '所有领域')}</option>
        {fields.map((item) => <option key={item} value={item}>{careerFieldLabel(item, locale)}</option>)}
      </select></label>
      <label>{t('Profession', '职业')} <select value={profession} disabled={!careers.data} onChange={(event) => { setProfession(event.target.value); setVisible(18) }}>
        <option value="">{t('All professions', '所有职业')}</option>
        {professions.map(({ slug, title }) => <option key={slug} value={slug}>{title}</option>)}
      </select></label>
      <label>{t('Search', '搜索')} <input value={query} onChange={(event) => { setQuery(event.target.value); setVisible(18) }} /></label>
    </div>
    <RequestState {...careers} retry={careers.reload} />
    <RequestState {...reference} retry={reference.reload} />
    <RequestState {...progress} retry={progress.reload} />
    <MutationStatus mutation={mutation} />
    {mode === 'practice' ? <>
      <RequestState {...practice} retry={practice.reload} />
      {tasks?.length === 0 && <p>{t('No matching challenges.', '没有匹配的挑战。')}</p>}
      <ul className="learning-record-grid">{tasks?.slice(0, visible).map((task) => <li className="learning-surface learning-record" key={task.id}>
        <span className="learning-hub-icon"><Code2 size={23} aria-hidden="true" /></span>
        <h3><Link to={'/learning-hub/' + task.id}>{task.title}</Link></h3><p>{task.description}</p>
        {task.match_basis && <p>{task.match_basis === 'shared_skill' ? t('Related skills practice', '相关技能练习') : t('Related career-field practice', '相关职业领域练习')}</p>}
      </li>)}</ul>
    </> : <>
      {entries?.length === 0 && !progress.loading && !progress.error && <p>{t('No matching resources.', '没有匹配的资源。')}</p>}
      <ul className="learning-record-grid">{entries?.slice(0, visible).map((item) => {
        const status = progressById.get(item.id)
        const href = item.languageEditions?.find((edition) => edition.language === locale)?.url ?? item.url
        return <li className="learning-surface learning-record" key={item.id}>
          <span className="learning-hub-icon"><BookOpen size={21} aria-hidden="true" /></span>
          <h3><ExternalLink url={href}>{item.title}</ExternalLink></h3>
          <p>{item.description}</p><p className="learning-record__meta">{item.provider} · {item.learningLanguages?.join(', ')}</p>
          {!user.is_guest && progress.data && <div className="connected-tools">
            {[
              ['started', status?.started_at, t('Start learning', '开始学习'), t('Reset start', '清除开始记录')],
              ['bookmarked', status?.bookmarked_at, t('Save resource', '保存资源'), t('Remove bookmark', '移除收藏')],
              ['completed', status?.completed_at, t('Mark complete', '标记完成'), t('Mark incomplete', '标记未完成')]
            ].map(([key, value, enable, disable]) => <button key={key} disabled={mutation.busy || (key === 'started' && Boolean(status?.completed_at))}
              onClick={() => updateProgress(item.id, { [key]: !value })}>{value ? disable : enable}</button>)}
            {!status?.completed_at && <details>
              <summary>{t('Learning reminder', '学习提醒')}</summary>
              {status?.remind_at && <p>{new Date(status.remind_at).toLocaleString(locale)}</p>}
              <form className="connected-form" onSubmit={(event) => {
                event.preventDefault()
                const field = event.currentTarget.elements.namedItem('reminder')
                const date = new Date(field.value)
                if (!(+date > Date.now())) {
                  field.setCustomValidity(t('Choose a future date and time.', '请选择未来的日期和时间。'))
                  field.reportValidity()
                  return
                }
                void updateProgress(item.id, { remind_at: date.toISOString() })
              }}>
                <label>{t('Remind me at (local time)', '提醒时间（本地时间）')}
                  <input name="reminder" type="datetime-local" required onInput={(event) => event.currentTarget.setCustomValidity('')} />
                </label>
                <button disabled={mutation.busy}>{t('Schedule reminder', '安排提醒')}</button>
                {status?.remind_at && <button type="button" disabled={mutation.busy}
                  onClick={() => updateProgress(item.id, { remind_at: null })}>{t('Cancel reminder', '取消提醒')}</button>}
              </form>
            </details>}
          </div>}
        </li>
      })}</ul>
    </>}
    {((mode === 'practice' ? tasks : entries)?.length ?? 0) > visible &&
      <button onClick={() => setVisible((count) => count + 18)}>{t('Load more', '加载更多')}</button>}
  </>
}

export default function LearningHub({ section }) {
  const { t } = useLocale()
  const { challengeId } = useParams()
  const { user } = useSession()
  const [params] = useSearchParams()
  const match = section ?? params.get('view')
  const titles = {
    catalog: ['Explore Learning', '探索学习'], saved: ['Saved resources', '已保存资源'],
    completed: ['Completed Learning', '已完成的学习'], started: ['My Learning', '我的学习'],
    paths: ['Learning Paths', '学习路径'], practice: ['Practical Challenges', '实践挑战'],
    scheduled: ['Scheduled reminders', '已安排的提醒'], notebooks: ['My Book', '我的笔记'],
    notes: ['Quick Note', '速记'], certificates: ['Certificates', '证书']
  }
  const view = Object.hasOwn(titles, match) ? match : null
  const title = challengeId ? t('Practical Challenges', '实践挑战') : t(...titles[view ?? 'catalog'])
  useEffect(() => { window.scrollTo(0, 0) }, [view, challengeId])
  return <LearningHubHome view={challengeId ? 'challenge' : view} title={title}>
    {challengeId ? <ChallengeDetail key={challengeId} id={challengeId} />
      : view === 'paths' ? <div className="learning-surface">
        <p>{t('Use a saved roadmap to follow profession-specific resources and practice.', '使用已保存的路线图，按职业学习资源并完成实践。')}</p>
        <Link to={user.is_guest ? '/signup' : '/roadmap/my-roadmaps'}>{t('Open My Roadmaps', '打开我的路线图')}</Link>{' · '}
        <Link to="/learning-hub/explore">{t('Browse learning resources', '浏览学习资源')}</Link>
      </div>
      : ['notebooks', 'notes', 'certificates'].includes(view) ? <PersonalLibrary key={view} view={view} />
      : user.is_guest && ['saved', 'started', 'completed', 'scheduled'].includes(view)
        ? <Link className="learning-workspace__back" to="/signup">{t('Create an account to track your learning.', '创建账户以跟踪学习进度。')}</Link>
        : <Library key={view} mode={view ?? 'catalog'} />}
  </LearningHubHome>
}
