import { Activity, ArrowLeft } from 'lucide-react'
import { AcademicExplorer, SavedCareers, SaveCareerButton } from '../components/career-match/CareerLibrary'
import CareerMatchHome from '../features/career-match/CareerMatchHome'
import { careerText, searchCareers } from '../lib/careers'
import '../features/career-match/my-matches/my-matches.css'
import ResumeConsent from '../components/ai-assistant/ResumeConsent'
import ResumeGuidance from '../components/connected/ResumeGuidance'
import { emptyResumeSelection, resumeContext } from '../components/connected/resumeContext'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import MatchCards from '../features/career-match/my-matches/MatchCards'
import { RequestState } from '../components/career-demo/DemoPanel'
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
