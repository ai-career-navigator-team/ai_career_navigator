import { Activity, ArrowLeft } from 'lucide-react'
import { AcademicExplorer, SavedCareers, SaveCareerButton } from '../components/career-match/CareerLibrary'
import CareerMatchHome from '../features/career-match/CareerMatchHome'
import CareerComparison, { ProfessionDetails } from '../components/career-match/CareerComparison'
import { careerText, searchCareers } from '../lib/careers'
import '../features/career-match/my-matches/my-matches.css'
import ResumeConsent from '../components/ai-assistant/ResumeConsent'
import ResumeGuidance from '../components/connected/ResumeGuidance'
import { emptyResumeSelection, resumeContext } from '../components/connected/resumeContext'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import MatchCards from '../features/career-match/my-matches/MatchCards'
import { RequestState } from '../components/career-demo/DemoPanel'
import CareerMatchDetails from '../components/career-match/CareerMatchDetails'
import useDemoResource from '../components/career-demo/useDemoResource'
import { pathId, useMutation } from '../components/connected/requests'
import { useLocale } from '../lib/locale'
import { useSession } from '../session/session'

const endpoint = '/api/career-match'

function MatchHistory() {
  const { t, locale } = useLocale()
  const { user } = useSession()
  const history = useDemoResource('/api/assessment/history')
  const paging = useMutation()
  const visibility = useMutation()
  const [showHidden, setShowHidden] = useState(false)
  const records = history.data?.assessments
  const visible = records?.filter(record => showHidden === Boolean(record.hidden_in_career_match))
  const dates = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' })

  return <>
    <RequestState {...history} retry={history.reload} />
    {records?.length === 0 && <p>{t('No completed Career Tests yet.', '暂无已完成的职业测评。')}</p>}
    {!user.is_guest && records?.length > 0 && <button type="button" aria-pressed={showHidden}
      onClick={() => setShowHidden(current => !current)}>{showHidden ? t('Show match history', '显示匹配历史') : t('Show hidden results', '显示已隐藏结果')}</button>}
    {records?.length > 0 && !visible.length && <p>{t('No results in this view.', '此视图暂无结果。')}</p>}
    {visible?.length > 0 && <ul className="my-matches-history-list">
      {visible.map(record => {
        const language = record.language ?? locale
        const careers = record.professions?.slice(0, 3) ?? []
        return <li key={record.session_id}>
          <time dateTime={record.completed_at}>{dates.format(new Date(record.completed_at))}</time>
          {careers.length > 0 && <p lang={language}>{careers.map(role => careerText(role, language).title).join(t(', ', '、'))}</p>}
          {record.assessment_id && <Link to={'/career-test/assessment/results/' + pathId(record.assessment_id)}>
            {t('Open Career Test result', '打开职业测评结果')}
          </Link>}
          {!user.is_guest && <button type="button" disabled={visibility.busy || paging.busy}
            onClick={() => visibility.run(async (request) => {
              const hidden = !record.hidden_in_career_match
              await request(endpoint + '/history/' + pathId(record.session_id) + '/visibility', { method: 'PUT', body: { hidden } })
              history.setData({ ...history.data, assessments: records.map(item => item.session_id === record.session_id
                ? { ...item, hidden_in_career_match: hidden } : item) })
            })}>{record.hidden_in_career_match ? t('Restore to match history', '恢复至匹配历史') : t('Hide from match history', '从匹配历史中隐藏')}</button>}
        </li>
      })}
    </ul>}
    {history.data?.next_before != null && <button type="button" disabled={paging.busy || visibility.busy} onClick={() => paging.run(async request => {
      const page = await request('/api/assessment/history?before=' + history.data.next_before)
      history.setData({ ...page, assessments: [...records, ...page.assessments] })
    })}>{t('Load older results', '加载更早的结果')}</button>}
    <RequestState error={paging.error} />
    <RequestState error={visibility.error} />
  </>
}

function CareerMatchResults() {
  const { t, locale } = useLocale()
  const { request, user } = useSession()
  const resource = useDemoResource(endpoint, { refreshOnFocus: true })
  const [busy, setBusy] = useState(false)
  const [resume, setResume] = useState(emptyResumeSelection)
  const [error, setError] = useState(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  async function refresh() {
    setBusy(true)
    setError(null)
    const context = resumeContext(resume)
    setResume(emptyResumeSelection)
    try {
      resource.setData(await request(endpoint + '/refresh', { method: 'POST', body: { language: locale, ...context } }))
    } catch (failure) {
      setError(failure)
      if (failure.status === 409) resource.reload()
    } finally {
      setBusy(false)
    }
  }

  const data = resource.data
  const needsTest = resource.error?.status === 404
  return <section className="my-matches-workspace" aria-labelledby="my-matches-title">
    <Link className="my-matches-breadcrumbs" to="/career-match"><ArrowLeft size={16} aria-hidden="true" />{t('Back to Career Match', '返回职业匹配')}</Link>
    <header className="my-matches-intro">
      <div><h1 id="my-matches-title">{t('My Matches', '我的匹配')}</h1>
        <p>{t('Explore the professions and study directions suggested by your Career Test.', '探索职业测评推荐的职业与学习方向。')}</p>
      </div>
      {data && !user.is_guest && <button className="my-matches-recalculate" disabled={busy} onClick={refresh}>
        <Activity size={17} aria-hidden="true" />{busy ? t('Updating…', '正在更新…') : t('Update recommendations', '更新职业建议')}
      </button>}
    </header>
    {needsTest ? <div className="my-matches-panel"><p>{t('Complete Career Test to see your matches.', '完成职业测评后即可查看匹配结果。')}</p>
      <Link to="/career-test">{t('Open Career Test', '打开职业测评')}</Link></div>
      : <RequestState {...resource} retry={resource.reload} />}
    <RequestState error={error} />
    <details className="my-matches-panel" onToggle={event => setHistoryOpen(event.currentTarget.open)}>
      <summary>{t('Match history from completed Career Tests', '已完成职业测评的匹配历史')}</summary>
      {historyOpen && <MatchHistory />}
    </details>
    {data && <>
      {data.language !== locale && <p className="my-matches-panel">{t('Saved recommendations keep their original language until refreshed.', '已保存的建议会保留原语言，直到更新为止。')}</p>}
      {!user.is_guest && <ResumeConsent schema="CareerMatchRefresh" selection={resume} onChange={setResume} disabled={busy} />}
      <ResumeGuidance guidance={data.resume_guidance} />
      {data.personalization?.status === 'fallback' && <p role="status">
        {t('These matches use your assessment results. AI personalization is unavailable.', '匹配基于你的测评结果。AI 个性化分析暂不可用。')}
      </p>}
      {data.personalization?.ranking_source === 'ai' && <p role="status">
        {t('AI-ranked career recommendations', '由 AI 排序的职业推荐')}
      </p>}
      {data.personalization?.overview && <p>{data.personalization.overview}</p>}
      <MatchCards data={data} />
      <div className="my-matches-evidence"><CareerMatchDetails data={data} /></div>
    </>}
  </section>
}


function CareerExplorer() {
  const { locale, t } = useLocale()
  const resource = useDemoResource('/api/careers?view=picker')
  const [academic, setAcademic] = useState(false)
  const [query, setQuery] = useState('')
  const [field, setField] = useState('')
  const [visible, setVisible] = useState(24)
  const roles = resource.data ?? []
  const fields = new Map(roles.filter(role => role.category).map(role => [role.category, careerText(role, locale).field]))
  const eligible = field ? roles.filter(role => role.category === field) : roles
  const matches = query.trim() ? searchCareers(eligible, query, locale, eligible.length) : eligible
  return <section className="my-matches-workspace">
    <Link className="my-matches-breadcrumbs" to="/career-match">{t('Back to Career Match', '返回职业匹配')}</Link>
    <h1>{t('Explore Careers', '探索职业')}</h1>
    <div className="connected-tools">
      <button aria-pressed={!academic} onClick={() => setAcademic(false)}>{t('Professions', '职业')}</button>
      <button aria-pressed={academic} onClick={() => setAcademic(true)}>{t('Academic fields', '大学专业领域')}</button>
      <Link to="/career-match/saved">{t('Saved careers', '已收藏职业')}</Link>
      <Link to="/career-match/compare-careers">{t('Compare careers', '比较职业')}</Link>
    </div>
    {academic ? <AcademicExplorer /> : <>
    <label>{t('Search professions', '搜索职业')} <input value={query} onChange={(event) => {
      setQuery(event.target.value)
      setVisible(24)
    }} /></label>
    <label>{t('Career field', '职业领域')} <select value={field} onChange={event => { setField(event.target.value); setVisible(24) }}>
      <option value="">{t('All fields', '全部领域')}</option>
      {[...fields].sort((left, right) => left[1].localeCompare(right[1], locale)).map(([value, label]) =>
        <option key={value} value={value}>{label}</option>)}
    </select></label>
    <RequestState {...resource} retry={resource.reload} />
    {resource.data && matches.length === 0 && <p>{t('No matching professions.', '没有匹配的职业。')}</p>}
    <ul className="my-matches-results">{matches.slice(0, visible).map((role) => {
      const { title, field } = careerText(role, locale)
      return <li className="my-matches-card" key={role.id}>
        <h2><Link to={'/career-match/explore-careers/' + pathId(role.id)}>{title}</Link></h2>
        {field && <p>{field}</p>}<SaveCareerButton career={role} />
      </li>
    })}</ul>
    {matches.length > visible && <button onClick={() => setVisible((count) => count + 24)}>{t('Load more', '加载更多')}</button>}
    </>}
  </section>
}

export default function CareerMatch({ view }) {
  const { id } = useParams()
  if (!view) return <CareerMatchHome />
  const content = {
    explore: <CareerExplorer />, saved: <SavedCareers />, results: <CareerMatchResults />,
    compare: <CareerComparison />, profession: <ProfessionDetails key={id} id={id} />
  }
  return <CareerMatchHome discovery={view !== 'results'}>
    {content[view]}
  </CareerMatchHome>
}
