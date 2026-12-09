import { OpportunityAnalysis, OrganizationSearch } from '../components/opportunity-hub/OpportunityTools'
import OpportunityWorkspace from '../components/opportunity-hub/OpportunityWorkspace'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import OpportunityHubHome from '../components/opportunity-hub/OpportunityHubHome'
import OpportunityHubLayout from '../components/opportunity-hub/OpportunityHubLayout'
import { RequestState } from '../components/career-demo/DemoPanel'
import useDemoResource from '../components/career-demo/useDemoResource'
import { ExternalLink, MutationStatus } from '../components/connected/ConnectedControls'
import { httpsLink, pathId, useMutation } from '../components/connected/requests'
import { careerText } from '../lib/careers'
import { useLocale } from '../lib/locale'
import { useSession } from '../session/session'
import '../styles/opportunity-hub.css'

const endpoint = '/api/jobs'
const statuses = {
  saved: ['Saved', '已保存'], applied: ['Applied', '已申请'], interviewing: ['Interviewing', '面试中'],
  offer: ['Offer', '已获录用'], rejected: ['Rejected', '未通过'], withdrawn: ['Withdrawn', '已撤回']
}

function SavedJob({ job, update, busy }) {
  const { t, locale } = useLocale()
  const [open, setOpen] = useState(false)
  const detail = useDemoResource(open ? endpoint + '/saved/' + pathId(job.id) : null)
  return <li>
    <h3><ExternalLink url={job.url}>{job.title}</ExternalLink></h3>
    <p>{[job.employer, job.location, t(...statuses[job.status])].filter(Boolean).join(' · ')}</p>
    {job.follow_up_on && <p>{t('Follow up on', '跟进日期')} · <time dateTime={job.follow_up_on}>
      {new Date(job.follow_up_on + 'T00:00:00').toLocaleDateString(locale)}</time></p>}
    {job.next_action && <p>{t('Next action', '后续行动')} · {job.next_action}</p>}
    <button onClick={() => setOpen((value) => !value)}>{open ? t('Hide application', '隐藏申请') : t('View application', '查看申请')}</button>
    {open && <>
      <form className="connected-form" key={job.updated_at} onSubmit={(event) => {
        event.preventDefault()
        const fields = new FormData(event.currentTarget)
        update(job, {
          status: fields.get('status'), notes: fields.get('notes').trim() || null, applied_on: fields.get('date') || null,
          follow_up_on: fields.get('follow_up_on') || null, next_action: fields.get('next_action').trim() || null
        }, detail.reload)
      }}>
        <label>{t('Application status', '申请状态')}<select name="status" defaultValue={job.status}>
          {Object.entries(statuses).map(([key, labels]) => <option key={key} value={key}>{t(...labels)}</option>)}
        </select></label>
        <label>{t('Application date', '申请日期')}<input name="date" type="date" defaultValue={job.applied_on ?? ''} /></label>
        <label>{t('Follow-up date', '跟进日期')}<input name="follow_up_on" type="date" defaultValue={job.follow_up_on ?? ''} /></label>
        <label>{t('Next action', '后续行动')}<textarea name="next_action" defaultValue={job.next_action ?? ''} maxLength={1000} /></label>
        <label>{t('Notes', '备注')}<textarea name="notes" defaultValue={job.notes ?? ''} maxLength={4000} /></label>
        <button disabled={busy}>{t('Save application', '保存申请')}</button>
      </form>
      <RequestState {...detail} retry={detail.reload} />
      {detail.data?.job.history?.length > 0 && <ul>{detail.data.job.history.map((entry, index) =>
        <li key={index}>{t(...statuses[entry.status])} · {new Date(entry.created_at).toLocaleString(locale)}</li>)}</ul>}
      <button disabled={busy} onClick={() => {
        if (window.confirm(t('Remove this saved job?', '删除此已保存职位？'))) update(job, null)
      }}>{t('Remove saved job', '删除已保存职位')}</button>
    </>}
  </li>
}

const activitySections = [
  ['saved', 'Saved', '已保存'], ['applied', 'Applied', '已申请'], ['interviews', 'Interviews', '面试'],
  ['contacts', 'Contacts', '联系人'], ['organizations', 'Organizations', '组织'],
  ['messages', 'Networking', '人脉拓展'], ['analyses', 'Analyses', '分析']
]
const recordSections = new Set(['contacts', 'organizations', 'messages', 'analyses'])
const vacancyKinds = new Map([['jobs', 'job'], ['internships', 'internship']])
const activityFilters = new Map([['saved', 'saved'], ['applied', 'applied'], ['interviews', 'interviewing']])
const destinationTitles = {
  explore: ['Explore Opportunities', '探索机会'], analyzer: ['Opportunity Analyzer', '机会分析'],
  organizations: ['Explore Organizations', '探索组织'], 'my-opportunities': ['My Opportunities', '我的机会']
}

export default function JobFinder() {
  const { destination } = useParams()
  const [params, setParams] = useSearchParams()
  return <JobWorkspace key={JSON.stringify([destination, params.toString()])} destination={destination} params={params} setParams={setParams} />
}

function JobWorkspace({ destination, params, setParams }) {
  const { t, locale } = useLocale()
  const { user } = useSession()
  const keyword = destination === 'explore' ? params.get('q')?.trim().slice(0, 120) ?? '' : ''
  const category = params.get('category')
  const exploring = destination === 'explore'
  const requestedKind = params.get('kind')
  const kind = exploring ? (['job', 'internship'].includes(requestedKind) ? requestedKind : vacancyKinds.get(category)) : undefined
  const slug = exploring ? params.get('profession_slug') ?? '' : ''
  const location = exploring ? params.get('location')?.trim().slice(0, 120) ?? '' : ''
  const initialSearch = { ...(slug ? { profession_slug: slug } : keyword ? { q: keyword } : {}),
    ...(kind && { kind }), ...(location && { location }) }
  const [query, setQuery] = useState(() => exploring && (Object.keys(initialSearch).length || params.has('search')) ? initialSearch : null)
  const activity = destination === 'my-opportunities' ? params.get('section') : null
  const filter = activityFilters.get(activity)
  const [board, setBoard] = useState(false)
  const savedPath = endpoint + '/saved' + (filter ? '?status=' + filter : '')
  const [profession, setProfession] = useState(slug)
  const careers = useDemoResource('/api/careers?view=picker')
  const professions = (careers.data ?? []).map((item) => ({ slug: item.slug, title: careerText(item, locale).title }))
    .sort((left, right) => left.title.localeCompare(right.title, locale))
  const search = useDemoResource(query ? endpoint + '/search?' + new URLSearchParams({ ...query, language: locale }) : null)
  const saved = useDemoResource(!user.is_guest && !recordSections.has(activity) ? savedPath : null)
  const mutation = useMutation()
  const vacancyPaging = useMutation()
  const savedPaging = useMutation()

  function save(fields, form) {
    void mutation.run(async (request) => {
      await request(endpoint + '/saved', { method: 'POST', body: fields })
      form?.reset()
      saved.reload()
    })
  }

  function update(job, body, reloadDetail) {
    void mutation.run(async (request) => {
      const response = await request(endpoint + '/saved/' + pathId(job.id), { method: body ? 'PATCH' : 'DELETE', body: body ?? undefined })
      saved.setData({ ...saved.data, jobs: body ? saved.data.jobs.map((entry) => entry.id === job.id ? response.job : entry)
        : saved.data.jobs.filter((entry) => entry.id !== job.id) })
      if (body) reloadDetail()
      if (filter || !body) saved.reload()
    })
  }

  function loadMoreSavedJobs() {
    void savedPaging.run(async (request) => {
      const next = await request(savedPath + (filter ? '&' : '?') + 'offset=' + saved.data.next_offset)
      saved.setData({ ...next, jobs: [...saved.data.jobs, ...next.jobs] })
    })
  }

  const analyzer = <><OpportunityAnalysis jobs={saved.data?.jobs ?? []} professions={professions}
    onLoadJobs={saved.data?.next_offset != null ? loadMoreSavedJobs : undefined} loadingJobs={savedPaging.busy} /><RequestState error={savedPaging.error} /></>
  const organizations = <OrganizationSearch />
  const searchForm = <>
    <form className="connected-form" onSubmit={(event) => {
      event.preventDefault()
      const form = Object.fromEntries(new FormData(event.currentTarget))
      const next = Object.fromEntries(Object.entries(form).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value))
      if (query && Object.keys(query).length === Object.keys(next).length && Object.entries(next).every(([key, value]) => query[key] === value)) {
        search.reload()
      } else if (exploring) {
        setParams(new URLSearchParams({ ...next, search: '1' }))
      } else {
        search.setData(null)
        setQuery(next)
      }
    }}>
      <label>{t('Keyword', '关键词')}<input name="q" type="search" defaultValue={keyword} maxLength={120} disabled={Boolean(profession)} /></label>
      <label>{t('Profession', '职业')}<select name="profession_slug" value={profession} disabled={!careers.data} onChange={(event) => setProfession(event.target.value)}>
        <option value="">{t('Use keyword search', '使用关键词搜索')}</option>
        {professions.map(({ slug, title }) => <option key={slug} value={slug}>{title}</option>)}
      </select></label>
      <label>{t('Location', '地点')}<input name="location" defaultValue={location} maxLength={120} /></label>
      <label>{t('Opportunity type', '机会类型')}<select name="kind" defaultValue={kind ?? ''}>
        <option value="">{t('All', '全部')}</option><option value="job">{t('Jobs', '工作')}</option>
        <option value="internship">{t('Internships', '实习')}</option>
      </select></label>
      <button disabled={search.loading || vacancyPaging.busy}>{search.loading ? t('Searching vacancies…', '正在搜索职位…') : t('Search vacancies', '搜索职位')}</button>
    </form>
  </>
  const searchResults = <>
    <RequestState {...careers} retry={careers.reload} />
    <RequestState {...search} retry={search.reload} />
    {search.data?.availability === 'not_configured' && <p>{t('Live vacancy search is unavailable. You can still track a job by its link.', '实时职位搜索暂不可用，你仍可通过链接跟踪职位。')}</p>}
    {search.data?.availability === 'available' && !search.data.vacancies.length && <p>{t('No vacancies match these filters.', '没有符合筛选条件的职位。')}</p>}
    <ul className="career-demo-results">{search.data?.vacancies.map((item) => <li key={item.provider + ':' + item.external_id}>
      <h3><ExternalLink url={item.url}>{item.title}</ExternalLink></h3>
      <p>{[item.employer, item.location, item.provider].filter(Boolean).join(' · ')}</p>
      {!user.is_guest && httpsLink(item.url) && <button disabled={mutation.busy} onClick={() => save({
        url: item.url, title: item.title, employer: item.employer, location: item.location
      })}>{t('Save vacancy', '保存职位')}</button>}
    </li>)}</ul>
    {search.data?.next_cursor && <button disabled={vacancyPaging.busy} onClick={() => vacancyPaging.run(async (request) => {
      const next = await request(endpoint + '/search?' + new URLSearchParams({ ...query, language: locale, cursor: search.data.next_cursor }))
      const unique = new Map([...search.data.vacancies, ...next.vacancies].map((item) => [item.provider + ':' + item.external_id, item]))
      search.setData({ ...next, vacancies: [...unique.values()] })
    })}>{t('Load more vacancies', '加载更多职位')}</button>}
    <RequestState error={vacancyPaging.error} />
  </>
  const savedActivity = <>
    <h2>{t('Saved jobs and applications', '已保存的职位与申请')}</h2>
    {user.is_guest ? <Link to="/signup">{t('Create an account to track jobs.', '创建账户以跟踪职位。')}</Link> : <>
      <form className="connected-form" onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const fields = new FormData(form)
        const url = httpsLink(fields.get('url'))
        if (!url) {
          const field = form.elements.namedItem('url')
          field.setCustomValidity(t('Enter an HTTPS link without credentials.', '请输入不含凭据的 HTTPS 链接。'))
          field.reportValidity()
          return
        }
        const title = fields.get('title').trim()
        if (!title) {
          const field = form.elements.namedItem('title')
          field.setCustomValidity(t('Enter a job title.', '请输入职位名称。'))
          field.reportValidity()
          return
        }
        save({ url, title }, form)
      }}>
        <label>{t('Job link (HTTPS)', '职位链接（HTTPS）')}<input name="url" type="url" pattern="https://.+" maxLength={2048} required
          onInput={(event) => event.currentTarget.setCustomValidity('')} /></label>
        <label>{t('Job title', '职位名称')}<input name="title" maxLength={200} required onInput={(event) => event.currentTarget.setCustomValidity('')} /></label>
        <button disabled={mutation.busy}>{t('Save job link', '保存职位链接')}</button>
      </form>
      <MutationStatus mutation={mutation} />
      <RequestState {...saved} retry={saved.reload} />
      {!filter && <div className="connected-tools" aria-label={t('Application layout', '申请布局')}>
        <button aria-pressed={!board} onClick={() => setBoard(false)}>{t('List view', '列表视图')}</button>
        <button aria-pressed={board} onClick={() => setBoard(true)}>{t('Application board', '申请看板')}</button>
      </div>}
      {saved.data?.jobs.length === 0 && <p>{filter ? t('No applications with this status.', '暂无此状态的申请。') : t('No saved jobs yet.', '暂无已保存职位。')}</p>}
      {board && !filter ? <div className="opportunity-application-board">
        {Object.entries(statuses).map(([status, labels]) => <section key={status}>
          <h3>{t(...labels)}</h3>
          <ul className="career-demo-results">{saved.data?.jobs.filter(job => job.status === status).map(job =>
            <SavedJob key={job.id} job={job} update={update} busy={mutation.busy} />)}</ul>
        </section>)}
      </div> : <ul className="career-demo-results">{saved.data?.jobs.map((job) => <SavedJob key={job.id} job={job} update={update} busy={mutation.busy} />)}</ul>}
      <RequestState error={savedPaging.error} />
      {saved.data?.next_offset != null && <button disabled={mutation.busy || savedPaging.busy} onClick={loadMoreSavedJobs}>{t('Load more saved jobs', '加载更多已保存职位')}</button>}
    </>}
  </>
  if (!destination) return <OpportunityHubHome analyzer={analyzer} organizations={organizations}
    search={searchForm} searchResults={searchResults} activity={savedActivity} />

  const title = Object.hasOwn(destinationTitles, destination) ? destinationTitles[destination] : null
  return <OpportunityHubLayout>
    <section className="opportunity-hub-destination career-demo" aria-labelledby="opportunity-hub-destination-title">
      <Link className="opportunity-hub-destination-back" to="/job-finder">
        <ArrowLeft size={17} aria-hidden="true" />{t('Back to Job and Internship Hub', '返回工作与实习中心')}
      </Link>
      <h1 id="opportunity-hub-destination-title">{title ? t(...title) : t('Section unavailable', '栏目不可用')}</h1>
      {destination === 'explore' && <>{searchForm}{searchResults}<MutationStatus mutation={mutation} /></>}
      {destination === 'analyzer' && analyzer}
      {destination === 'organizations' && organizations}
      {destination === 'my-opportunities' && <>
        <nav className="opportunity-hub-section-links" aria-label={t('Filter saved applications', '筛选已保存的申请')}>
          {activitySections.map(([key, en, zh]) => <Link key={key} to={'?section=' + key}
            aria-current={activity === key ? 'page' : undefined}>{t(en, zh)}</Link>)}
          <Link to="/job-finder/my-opportunities" aria-current={!activity ? 'page' : undefined}>{t('All', '全部')}</Link>
        </nav>
        {recordSections.has(activity) ? <OpportunityWorkspace key={activity} kind={activity} /> : savedActivity}
      </>}
    </section>
  </OpportunityHubLayout>
}
