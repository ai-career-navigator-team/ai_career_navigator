import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, BookmarkCheck, BriefcaseBusiness, CheckSquare, Compass, LayoutGrid, List, Search, X } from 'lucide-react'
import { careerText } from '../../../lib/careers'
import { useLocale } from '../../../lib/locale'
import { useSession } from '../../../session/session'
import useDemoResource from '../../../components/career-demo/useDemoResource'
import { RequestState } from '../../../components/career-demo/DemoPanel'
import ProfessionAnalysis from '../../../components/career-match/ProfessionAnalysis'
import { useMutation } from '../../../components/connected/requests'

const endpoint = '/api/careers/saved'
const comparisonLimit = 3
const initial = { query: '', field: '', band: '', sort: 'highest' }
const bands = {
  strong: ['Strong Match', '高度匹配'], good: ['Good Match', '良好匹配'],
  moderate: ['Moderate Match', '中等匹配'], low: ['Low Match', '低匹配'],
  unavailable: ['Score unavailable', '评分暂无']
}
const score = ({ match_percent: value }) => Number.isFinite(value) && value >= 0 && value <= 100 ? value : null
const band = role => score(role) == null ? 'unavailable' : score(role) >= 85 ? 'strong' : score(role) >= 70 ? 'good'
  : score(role) >= 55 ? 'moderate' : 'low'

function CareerDetails({ role, language, onClose }) {
  const dialog = useRef(null)
  const { t } = useLocale()
  const { title, summary, field } = careerText(role, language)
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  return <dialog ref={dialog} className="my-matches-details-dialog" aria-labelledby="match-detail-title" onCancel={event => {
    event.preventDefault()
    onClose()
  }}>
    <header className="my-matches-intro">
      <div><h2 id="match-detail-title" lang={language}>{title}</h2><p>{field}</p></div>
      <button type="button" onClick={onClose} aria-label={t('Close details', '关闭详情')}><X size={20} /></button>
    </header>
    <div lang={language}>
      {summary && <p>{summary}</p>}
      {role.reason && <p>{role.reason}</p>}
      {role.ai_explanation && <p>{role.ai_explanation}</p>}
      <ProfessionAnalysis career={role} />
    </div>
  </dialog>
}

function CareerComparison({ roles, language, onClose }) {
  const dialog = useRef(null)
  const { t } = useLocale()
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  function close() {
    dialog.current.close()
    onClose()
  }
  return <dialog ref={dialog} className="my-matches-details-dialog my-matches-comparison-dialog"
    aria-labelledby="match-comparison-title" onCancel={event => {
      event.preventDefault()
      close()
    }}>
    <header className="my-matches-intro">
      <h2 id="match-comparison-title">{t('Compare Careers', '比较职业')}</h2>
      <button type="button" onClick={close} aria-label={t('Close comparison', '关闭比较')}><X size={20} aria-hidden="true" /></button>
    </header>
    <ul className="my-matches-comparison-grid">
      {roles.map(role => {
        const { title, field, summary } = careerText(role, language)
        const value = score(role)
        return <li key={role.id}>
          <h3 lang={language}>{title}</h3>
          {field && <p lang={language}>{field}</p>}
          <strong>{value == null ? t('Score unavailable', '评分暂无')
            : t(`Relative match score: ${value}`, `相对匹配分：${value}`)}</strong>
          {summary && <p lang={language}>{summary}</p>}
          {role.reason && <p lang={language}>{role.reason}</p>}
        </li>
      })}
    </ul>
  </dialog>
}

export default function MatchCards({ data }) {
  const { t } = useLocale()
  const { user } = useSession()
  const saved = useDemoResource(user.is_guest ? null : endpoint)
  const dashboard = useDemoResource(user.is_guest ? null : '/api/dashboard')
  const mutation = useMutation()
  const [filters, setFilters] = useState(initial)
  const [view, setView] = useState('grid')
  const [details, setDetails] = useState(null)
  const [comparisonIds, setComparisonIds] = useState([])
  const [comparing, setComparing] = useState(false)
  const opener = useRef(null)
  const roles = data.professions
  const comparison = comparisonIds.map(id => roles.find(role => role.id === id)).filter(Boolean)
  const rows = roles.map(role => ({ role, ...careerText(role, data.language) }))
  const fields = [...new Set(rows.map(({ field }) => field).filter(Boolean))]
  const normalize = value => value.normalize('NFKC').toLowerCase().trim()
  const visible = rows.filter(({ role, title, summary, field }) =>
    (!filters.field || filters.field === field) && (!filters.band || filters.band === band(role)) &&
    [title, summary, field, role.slug, ...(role.market_pulse?.key_skills ?? [])].some(value =>
      typeof value === 'string' && normalize(value).includes(normalize(filters.query))))
  visible.sort((left, right) => filters.sort === 'alphabetical'
    ? left.title.localeCompare(right.title, data.language)
    : filters.sort === 'lowest' ? (score(left.role) ?? 101) - (score(right.role) ?? 101)
      : (score(right.role) ?? -1) - (score(left.role) ?? -1))
  const favorites = new Set(saved.data?.saved_careers.map(({ career }) => career.slug))
  const update = (key, value) => setFilters(previous => ({ ...previous, [key]: value }))
  const clear = () => setFilters(initial)

  function toggleComparison(id) {
    const available = comparison.map(role => role.id)
    if (available.includes(id)) setComparisonIds(available.filter(value => value !== id))
    else if (available.length < comparisonLimit) setComparisonIds([...available, id])
  }

  async function toggle(role) {
    await mutation.run(async request => {
      await request(endpoint + '/' + encodeURIComponent(role.slug), { method: favorites.has(role.slug) ? 'DELETE' : 'PUT' })
      saved.reload()
      dashboard.reload()
    })
  }

  return <>
    <section className="my-matches-stats" aria-label={t('Match summary', '匹配概览')}>
      {[
        [Compass, roles.length, t('Career Matches', '职业匹配')],
        [CheckSquare, roles.filter(role => band(role) === 'strong').length, t('Strong Matches', '高度匹配')],
        [BookmarkCheck, dashboard.data?.statistics.saved_careers ?? '—', t('Saved Careers', '已收藏职业')]
      ].map(([Icon, value, label]) => <article className="my-matches-stat" key={label}>
        <span className="my-matches-stat__icon"><Icon size={18} aria-hidden="true" /></span>
        <div><span className="my-matches-stat__value">{value}</span><span className="my-matches-stat__label">{label}</span></div>
      </article>)}
    </section>
    <RequestState error={mutation.error ?? saved.error} retry={saved.reload} />
    {!user.is_guest && saved.data?.next_offset != null && <button type="button" className="my-matches-clear" disabled={mutation.busy}
      onClick={() => mutation.run(async request => {
        const page = await request(endpoint + '?offset=' + saved.data.next_offset)
        saved.setData({ ...page, saved_careers: [...saved.data.saved_careers, ...page.saved_careers] })
      })}>{t('Load more saved careers', '加载更多收藏职业')}</button>}
    <section className="my-matches-controls" aria-label={t('Search and filter careers', '搜索和筛选职业')}>
      <label className="my-matches-search"><Search size={18} aria-hidden="true" />
        <span className="sr-only">{t('Search careers', '搜索职业')}</span>
        <input type="search" value={filters.query} onChange={event => update('query', event.target.value)}
          placeholder={t('Search careers, categories or skills', '搜索职业、类别或技能')} /></label>
      <label className="my-matches-select"><span className="sr-only">{t('Career category', '职业类别')}</span>
        <select value={filters.field} onChange={event => update('field', event.target.value)}>
          <option value="">{t('All categories', '所有类别')}</option>
          {fields.map(field => <option key={field}>{field}</option>)}
        </select></label>
      <label className="my-matches-select"><span className="sr-only">{t('Match level', '匹配等级')}</span>
        <select value={filters.band} onChange={event => update('band', event.target.value)}>
          <option value="">{t('All match levels', '所有匹配等级')}</option>
          {Object.entries(bands).map(([key, labels]) => <option key={key} value={key}>{t(...labels)}</option>)}
        </select></label>
      <label className="my-matches-select my-matches-select--sort"><span className="sr-only">{t('Sort careers', '职业排序')}</span>
        <select value={filters.sort} onChange={event => update('sort', event.target.value)}>
          <option value="highest">{t('Highest match', '匹配度最高')}</option>
          <option value="lowest">{t('Lowest match', '匹配度最低')}</option>
          <option value="alphabetical">{t('Alphabetical', '按名称')}</option>
        </select></label>
      <button type="button" className="my-matches-clear" onClick={clear}>{t('Clear filters', '清除筛选')}</button>
      <div className="my-matches-view-toggle">
        <button type="button" aria-label={t('Grid view', '网格视图')} aria-pressed={view === 'grid'} onClick={() => setView('grid')}><LayoutGrid size={18} /></button>
        <button type="button" aria-label={t('List view', '列表视图')} aria-pressed={view === 'list'} onClick={() => setView('list')}><List size={18} /></button>
      </div>
    </section>
    {roles.length > 1 && <section className="my-matches-panel my-matches-comparison" aria-label={t('Career comparison', '职业比较')}>
      <p role="status">{t(
        `${comparison.length} of ${comparisonLimit} careers selected. Choose at least two to compare.`,
        `已选 ${comparison.length} 个职业，最多 ${comparisonLimit} 个。至少选择两个进行比较。`
      )}</p>
      {comparison.length > 0 && <ul>
        {comparison.map(role => {
          const { title } = careerText(role, data.language)
          return <li key={role.id}><button type="button" onClick={() => toggleComparison(role.id)}
            aria-label={t(`Remove ${title} from comparison`, `从比较中移除 ${title}`)}>
            <span lang={data.language}>{title}</span> <X size={14} aria-hidden="true" />
          </button></li>
        })}
      </ul>}
      <button type="button" disabled={comparison.length < 2} onClick={() => setComparing(true)}>
        {t('Compare selected careers', '比较所选职业')}
      </button>
    </section>}
    <p className="my-matches-results-summary" aria-live="polite">{t(`Showing ${visible.length} of ${roles.length} careers`, `显示 ${roles.length} 个职业中的 ${visible.length} 个`)}</p>
    <section className={`my-matches-results my-matches-results--${view}`} lang={data.language}>
      {visible.map(({ role, title, summary, field }) => {
        const value = score(role)
        const level = band(role)
        const favorited = favorites.has(role.slug)
        const selected = comparison.some(item => item.id === role.id)
        return <article className="my-matches-card" key={role.id} data-career-id={role.id}>
          <div className="my-matches-card__top">
            <span className="my-matches-card__icon"><BriefcaseBusiness size={22} aria-hidden="true" /></span>
            {field && <span className="my-matches-card__category">{field}</span>}
            {!user.is_guest && role.slug && <button type="button" className="my-matches-card__bookmark"
              aria-label={favorited ? t('Remove saved career', '移除收藏职业') : t('Save career', '收藏职业')}
              aria-pressed={favorited} disabled={mutation.busy || !saved.data || (!favorited && saved.data.next_offset != null)}
              onClick={() => toggle(role)}>{favorited ? <BookmarkCheck size={20} /> : <Bookmark size={20} />}</button>}
          </div>
          <h2 className="my-matches-card__title">{title}</h2>
          <p className="my-matches-card__description">{summary}</p>
          <div className="my-matches-card__match">
            <div className="my-matches-card__match-copy">
              <span className="my-matches-card__match-label">{t('Relative match score', '相对匹配分')}</span>
              <span className={`my-matches-card__level my-matches-card__level--${level}`}>{t(...bands[level])}</span>
            </div>
            <strong className="my-matches-card__score">{value ?? '—'}</strong>
          </div>
          {value != null && <div className="my-matches-card__progress" role="progressbar" aria-label={t('Relative match score', '相对匹配分')}
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}>
            <span className="my-matches-card__progress-fill" style={{ width: value + '%' }} /></div>}
          <div className="my-matches-card__actions"><button className="my-matches-card__details" type="button" onClick={event => {
            opener.current = event.currentTarget
            setDetails(role)
          }}>{t('View Details', '查看详情')}</button>
            {roles.length > 1 && <button type="button" aria-pressed={selected}
              aria-label={t(`Compare ${title}`, `比较 ${title}`)}
              disabled={!selected && comparison.length >= comparisonLimit}
              onClick={() => toggleComparison(role.id)}>{t('Compare', '比较')}</button>}
          </div>
        </article>
      })}
    </section>
    {!visible.length && <section className="my-matches-state"><p>{t('No recommendations match these filters.', '没有符合筛选条件的推荐。')}</p></section>}
    {!user.is_guest && <Link to="/career-match/saved">{t('Open Saved Careers', '打开收藏职业')}</Link>}
    {details && <CareerDetails role={details} language={data.language} onClose={() => {
      setDetails(null)
      requestAnimationFrame(() => opener.current?.focus())
    }} />}
    {comparing && comparison.length >= 2 && <CareerComparison roles={comparison} language={data.language}
      onClose={() => setComparing(false)} />}
  </>
}
