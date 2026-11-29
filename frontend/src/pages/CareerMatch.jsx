import { Activity, ArrowLeft, LayoutGrid, List, Search } from 'lucide-react'
import { AcademicExplorer, SavedCareers, SaveCareerButton } from '../components/career-match/CareerLibrary'
import CareerMatchHome from '../features/career-match/CareerMatchHome'
import { careerText, searchCareers } from '../lib/careers'
import '../features/career-match/my-matches/my-matches.css'
import ResumeConsent from '../components/ai-assistant/ResumeConsent'
import ResumeGuidance from '../components/connected/ResumeGuidance'
import { emptyResumeSelection, resumeContext } from '../components/connected/resumeContext'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Recommendations, RequestState } from '../components/career-demo/DemoPanel'
import CareerMatchDetails from '../components/career-match/CareerMatchDetails'
import useDemoResource from '../components/career-demo/useDemoResource'
import { useLocale } from '../lib/locale'
import { useSession } from '../session/session'

const endpoint = '/api/career-match'

function CareerMatchResults() {
  const { t, locale } = useLocale()
  const { request, user } = useSession()
  const resource = useDemoResource(endpoint)
  const [busy, setBusy] = useState(false)
  const [resume, setResume] = useState(emptyResumeSelection)
  const [error, setError] = useState(null)
  const [query, setQuery] = useState('')
  const [listView, setListView] = useState(false)
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState('recommended')

  async function refresh() {
    setBusy(true)
    setCategory('')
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
  const rows = data?.professions ?? []
  const categories = [...new Set(rows.map((career) => careerText(career, data.language).field).filter(Boolean))]
  const matches = data && (query.trim() ? searchCareers(rows, query, data.language, rows.length) : rows)
    .filter((career) => !category || careerText(career, data.language).field === category)
  const visible = sort === 'title' ? [...(matches ?? [])].sort((left, right) =>
    careerText(left, data.language).title.localeCompare(careerText(right, data.language).title, data.language)) : matches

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
    {data && <>
      {data.language !== locale && <p className="my-matches-panel">{t('Saved recommendations keep their original language until refreshed.', '已保存的建议会保留原语言，直到更新为止。')}</p>}
      {!user.is_guest && <ResumeConsent schema="CareerMatchRefresh" selection={resume} onChange={setResume} disabled={busy} />}
      <ResumeGuidance guidance={data.resume_guidance} />
      <section aria-labelledby="matches-results-title">
        <h2 id="matches-results-title">{t('Recommended professions', '推荐职业')}</h2>
        <div className="my-matches-toolbar my-matches-panel">
          <label>{t('Find a match', '搜索匹配职业')}
            <span className="my-matches-search"><Search size={17} aria-hidden="true" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} /></span>
          </label>
          <label>{t('Career field', '职业领域')}<select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">{t('All fields', '所有领域')}</option>
            {categories.map((field) => <option key={field} value={field}>{field}</option>)}
          </select></label>
          <label>{t('Sort', '排序')}<select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="recommended">{t('Recommendation order', '推荐顺序')}</option>
            <option value="title">{t('Profession name', '职业名称')}</option>
          </select></label>
          <div className="my-matches-layout">
            <button type="button" aria-label={t('Grid view', '网格视图')} aria-pressed={!listView} onClick={() => setListView(false)}><LayoutGrid size={18} /></button>
            <button type="button" aria-label={t('List view', '列表视图')} aria-pressed={listView} onClick={() => setListView(true)}><List size={18} /></button>
          </div>
        </div>
        <div lang={data.language} className={listView ? 'my-matches-list-view' : undefined}>
          <Recommendations data={{ ...data, professions: visible }} cardLayout careerAction={(career) => <SaveCareerButton career={career} />} />
          {!visible.length && <p>{t('No recommendations match these filters.', '没有符合筛选条件的推荐。')}</p>}
        </div>
      </section>
      <div className="my-matches-evidence"><CareerMatchDetails data={data} /></div>
    </>}
  </section>
}


function CareerExplorer() {
  const { locale, t } = useLocale()
  const resource = useDemoResource('/api/careers?view=picker')
  const [academic, setAcademic] = useState(false)
  const [query, setQuery] = useState('')
  const [visible, setVisible] = useState(24)
  const roles = resource.data ?? []
  const matches = query.trim() ? searchCareers(roles, query, locale, roles.length) : roles
  return <section className="my-matches-workspace">
    <Link className="my-matches-breadcrumbs" to="/career-match">{t('Back to Career Match', '返回职业匹配')}</Link>
    <h1>{t('Explore Careers', '探索职业')}</h1>
    <div className="connected-tools">
      <button aria-pressed={!academic} onClick={() => setAcademic(false)}>{t('Professions', '职业')}</button>
      <button aria-pressed={academic} onClick={() => setAcademic(true)}>{t('Academic fields', '大学专业领域')}</button>
    </div>
    {academic ? <AcademicExplorer /> : <>
    <label>{t('Search professions', '搜索职业')} <input value={query} onChange={(event) => {
      setQuery(event.target.value)
      setVisible(24)
    }} /></label>
    <RequestState {...resource} retry={resource.reload} />
    {resource.data && matches.length === 0 && <p>{t('No matching professions.', '没有匹配的职业。')}</p>}
    <ul className="my-matches-results">{matches.slice(0, visible).map((role) => {
      const { title, field } = careerText(role, locale)
      return <li className="my-matches-card" key={role.id}><h2>{title}</h2>{field && <p>{field}</p>}<SaveCareerButton career={role} /></li>
    })}</ul>
    {matches.length > visible && <button onClick={() => setVisible((count) => count + 24)}>{t('Load more', '加载更多')}</button>}
    </>}
  </section>
}

export default function CareerMatch({ view }) {
  if (!view) return <CareerMatchHome />
  const content = {
    explore: <CareerExplorer />, saved: <SavedCareers />, results: <CareerMatchResults />
  }
  return <CareerMatchHome>
    {content[view]}
  </CareerMatchHome>
}
