import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { RequestState } from '../components/career-demo/DemoPanel'
import useDemoResource from '../components/career-demo/useDemoResource'
import { ExternalLink, MutationStatus } from '../components/connected/ConnectedControls'
import { pathId, useMutation } from '../components/connected/requests'
import { careerText, searchCareers } from '../lib/careers'
import { useLocale } from '../lib/locale'
import ResumeConsent from '../components/ai-assistant/ResumeConsent'
import ResumeGuidance from '../components/connected/ResumeGuidance'
import { emptyResumeSelection, resumeContext } from '../components/connected/resumeContext'
import CareerRoadmapHome from './CareerRoadmapHome'
import CareerRoadmapHeader from '../components/career-roadmap/CareerRoadmapHeader'
import careerRoadmapBackground from '../assets/career-roadmap-background.png'
import '../styles/career-roadmap-generator.css'
import '../styles/career-path-setup.css'
import '../styles/career-roadmap-home.css'

const endpoint = '/api/roadmaps'

function RoadmapForm() {
  const { t, locale } = useLocale()
  const navigate = useNavigate()
  const matches = useDemoResource('/api/career-match')
  const mutation = useMutation()
  const [sourceChoice, setSourceChoice] = useState(null)
  const [query, setQuery] = useState('')
  const [profession, setProfession] = useState('')
  const [minutes, setMinutes] = useState('180')
  const [resume, setResume] = useState(emptyResumeSelection)
  const [created, setCreated] = useState(null)

  const matched = matches.data?.professions ?? []
  const hasMatches = matched.length > 0
  const source = sourceChoice ?? (hasMatches ? 'top_match' : 'catalog')
  const catalog = useDemoResource(source === 'catalog' ? '/api/careers?view=picker' : null)
  const entries = catalog.data ?? []
  const visible = query.trim() ? searchCareers(entries, query, locale, entries.length) : entries
  const careers = visible.map((item) => ({ slug: item.slug, ...careerText(item, locale) }))
    .sort((left, right) => left.title.localeCompare(right.title, locale))
  const canCreate = source === 'catalog' ? careers.some(({ slug }) => slug === profession)
    : hasMatches && (source === 'top_match' || matched.some(({ slug }) => slug === profession))

  return <div className="app-workspace-surface career-path-setup-form" id="roadmap-generator">
      {!hasMatches && !matches.loading && (!matches.error || matches.error.status === 404) &&
        <p>{t('You can create a roadmap from the career catalog now. Complete Career Test to use your matches.',
          '你现在可以从职业目录创建路线图。完成职业测评后可以使用匹配结果。')}{' '}
          <Link to="/career-test">{t('Open Career Test', '打开职业测评')}</Link></p>}
      {matches.error?.status !== 404 && <RequestState {...matches} retry={matches.reload} />}
      <form className="connected-form" onSubmit={(event) => {
        event.preventDefault()
        if (!canCreate) return
        void mutation.run(async (request) => {
          const context = resumeContext(resume)
          setResume(emptyResumeSelection)
          setCreated(null)
          const { roadmap } = await request(endpoint, { method: 'POST', body: {
            language: locale, weekly_study_minutes: Number(minutes), career_source: source,
            ...(source !== 'top_match' && { profession_slug: profession }), ...context
          } })
          if (!roadmap.resume_guidance) navigate('/roadmap/' + roadmap.id)
          else {
            setCreated({ id: roadmap.id, guidance: roadmap.resume_guidance })
          }
        })
      }}>
        <label>{t('Choose a career source', '选择职业来源')}
          <select value={source} disabled={mutation.busy} onChange={(event) => {
            setSourceChoice(event.target.value)
            setProfession('')
            setQuery('')
          }}>
            <option value="top_match" disabled={!hasMatches}>{t('Top career match', '最佳匹配职业')}</option>
            <option value="match" disabled={!hasMatches}>{t('Select from career matches', '从匹配职业中选择')}</option>
            <option value="catalog">{t('Search the career catalog', '搜索职业目录')}</option>
          </select>
        </label>
        {source === 'top_match' && hasMatches && <p>{careerText(matched[0], locale).title}</p>}
        {source === 'catalog' && <>
          <label>{t('Search professions', '搜索职业')}
            <input type="search" value={query} maxLength={120} disabled={mutation.busy} onChange={(event) => {
              setSourceChoice('catalog')
              setQuery(event.target.value)
              setProfession('')
            }} />
          </label>
          <RequestState {...catalog} retry={catalog.reload} />
          {catalog.data && careers.length === 0 && <p role="status">{t('No professions match your search.', '没有符合搜索条件的职业。')}</p>}
        </>}
        {source !== 'top_match' && <label>{t('Profession', '职业')}
          <select required value={profession} disabled={mutation.busy || (source === 'catalog' && !careers.length)}
            onChange={(event) => {
              setSourceChoice(source)
              setProfession(event.target.value)
            }}>
            <option value="">{t('Choose a profession', '选择职业')}</option>
            {(source === 'catalog' ? careers : matched).map((item) =>
              <option key={item.slug} value={item.slug}>{source === 'catalog' ? item.title : careerText(item, locale).title}</option>)}
          </select>
        </label>}
        <label>{t('Study minutes per week', '每周学习分钟数')}
          <input type="number" min="30" max="2400" step="1" required value={minutes} onChange={(event) => setMinutes(event.target.value)} />
        </label>
        <ResumeConsent schema="RoadmapCreate" selection={resume} onChange={setResume} disabled={mutation.busy} />
        <button disabled={mutation.busy || !canCreate}>{t('Create roadmap', '创建路线图')}</button>
      </form>
      {created && <>
        <ResumeGuidance guidance={created.guidance} />
        <Link to={'/roadmap/' + created.id}>{t('Open your new roadmap', '打开新的路线图')}</Link>
      </>}
      <MutationStatus mutation={mutation} />
  </div>
}

function RoadmapList() {
  const { t } = useLocale()
  const plans = useDemoResource(endpoint + '?status=all')
  const mutation = useMutation()
  return <>
    <Link id="roadmap-generator" to="/roadmap/generator">{t('Create a roadmap', '创建路线图')}</Link>
    <section className="app-workspace-surface" id="saved-roadmaps">
      <h2>{t('My Roadmaps', '我的路线图')}</h2>
      <RequestState {...plans} retry={plans.reload} />
      {plans.data?.roadmaps.length === 0 && <p>{t('No saved roadmaps yet.', '暂无已保存的路线图。')}</p>}
      {plans.data?.roadmaps.length === 0 && <Link to="/roadmap/generator">{t('Create your first roadmap', '创建你的第一份路线图')}</Link>}
      <ul className="career-demo-results">{plans.data?.roadmaps.map((plan) => <li key={plan.id}>
        <Link to={'/roadmap/' + plan.id}>{plan.profession.title}</Link>
        {' · '}{plan.progress.completed_milestones}/{plan.progress.total_milestones}
        {plan.archived_at && ' · ' + t('Archived', '已归档')}
      </li>)}</ul>
      {plans.data?.next_offset != null && <button disabled={mutation.busy} onClick={() => mutation.run(async (request) => {
        const next = await request(endpoint + '?status=all&offset=' + plans.data.next_offset)
        plans.setData({ ...next, roadmaps: [...plans.data.roadmaps, ...next.roadmaps] })
      })}>{t('Load more', '加载更多')}</button>}
    </section>
  </>
}

function RoadmapDetail({ id }) {
  const { t } = useLocale()
  const navigate = useNavigate()
  const path = endpoint + '/' + pathId(id)
  const resource = useDemoResource(path)
  const mutation = useMutation()
  const plan = resource.data?.roadmap

  return <>
    <Link to="/roadmap">{t('Back to My Roadmaps', '返回我的路线图')}</Link>
    <RequestState {...resource} retry={resource.reload} />
    {plan && <>
      <header className="app-workspace-surface"><h1>{plan.profession.title}</h1>
      <p>{plan.personalization?.status === 'ai' ? t('AI-personalized plan', 'AI 个性化计划')
        : t('Rule-based plan', '基于规则的计划')}</p>
      <p>{t('Completed milestones', '已完成里程碑')} {plan.progress.completed_milestones}/{plan.progress.total_milestones}</p>
      <div className="connected-tools">
        <button disabled={mutation.busy} onClick={() => mutation.run(async (request) => {
          const { roadmap } = await request(path, { method: 'PATCH', body: { archived: !plan.archived_at } })
          resource.setData({ roadmap: { ...plan, archived_at: roadmap.archived_at } })
        })}>{plan.archived_at ? t('Restore roadmap', '恢复路线图') : t('Archive roadmap', '归档路线图')}</button>
        <button disabled={mutation.busy} onClick={() => {
          if (window.confirm(t('Delete this roadmap?', '删除此路线图？'))) void mutation.run(async (request) => {
            await request(path, { method: 'DELETE' })
            navigate('/roadmap')
          })
        }}>{t('Delete roadmap', '删除路线图')}</button>
      </div>
      </header>
      <ol className="roadmap-milestones">{plan.milestones.map((milestone) => <li className="app-workspace-surface" key={milestone.id}>
        <h3>{milestone.title}</h3>
        {milestone.objective && <p>{milestone.objective}</p>}
        <p>{milestone.action}</p><p>{milestone.outcome}</p>
        <label><input type="checkbox" checked={Boolean(milestone.completed_at)} disabled={mutation.busy}
          onChange={(event) => {
            const completed = event.target.checked
            void mutation.run(async (request) => resource.setData(await request(path + '/milestones/' + pathId(milestone.id), {
              method: 'PATCH', body: { completed }
            })))
          }} /> {t('Mark milestone complete', '标记里程碑已完成')}</label>
        <details>
          <summary>{t('Edit milestone', '编辑里程碑')}</summary>
          <form className="connected-form" key={milestone.updated_at} onSubmit={(event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            void mutation.run(async (request) => resource.setData(await request(path + '/milestones/' + pathId(milestone.id), {
              method: 'PATCH', body: {
                title: form.get('title').trim(), action: form.get('action').trim(), outcome: form.get('outcome').trim(),
                estimated_minutes: Number(form.get('minutes')), notes: form.get('notes').trim() || null
              }
            })))
          }}>
            <label>{t('Title', '标题')}<input name="title" required maxLength={120} defaultValue={milestone.title} /></label>
            <label>{t('Action', '行动')}<textarea name="action" required maxLength={400} defaultValue={milestone.action} /></label>
            <label>{t('Outcome', '成果')}<textarea name="outcome" required maxLength={240} defaultValue={milestone.outcome} /></label>
            <label>{t('Estimated minutes', '预计分钟数')}<input type="number" name="minutes" min={5} max={2400} required defaultValue={milestone.estimated_minutes} /></label>
            <label>{t('Notes', '备注')}<textarea name="notes" maxLength={1000} defaultValue={milestone.notes ?? ''} /></label>
            <button disabled={mutation.busy}>{t('Save milestone', '保存里程碑')}</button>
          </form>
        </details>
        <ul>{milestone.resources?.map((item) => <li key={item.id}><ExternalLink url={item.url}>{item.title}</ExternalLink></li>)}
          {milestone.challenges?.map((item) => <li key={item.id}><Link to={'/learning-hub/' + pathId(item.id)}>{item.title}</Link></li>)}</ul>
      </li>)}</ol>
    </>}
    <MutationStatus mutation={mutation} />
  </>
}

const planTitles = {
  'career-path': ['Career Path', '职业路径'],
  'career-transition': ['Career Transition', '转行'],
  'career-growth': ['Career Growth', '职业成长'],
  'custom-roadmap': ['Custom Roadmap', '自定义路线图']
}

function RoadmapSetup({ planType }) {
  const { t } = useLocale()
  const title = Object.hasOwn(planTitles, planType) ? planTitles[planType] : null
  if (!title) return <Navigate to="/roadmap/generator" replace />
  return <div className="career-path-setup-page">
    <CareerRoadmapHeader />
    <main className="career-path-setup-main">
      <div className="career-path-setup-layout">
        <div className="career-path-setup-artwork" aria-hidden="true"><img src={careerRoadmapBackground} alt="" /></div>
        <section className="career-path-setup-content" aria-labelledby="career-path-setup-title">
          <div className="career-path-setup-navigation">
            <Link className="career-roadmap-generator-back" to="/roadmap/generator">
              <ArrowLeft size={17} aria-hidden="true" />{t('Back', '返回')}
            </Link>
            <nav aria-label={t('Breadcrumb', '页面路径')}><ol className="career-roadmap-generator-breadcrumb">
              <li><Link to="/roadmap">{t('Career Roadmap', '职业路线图')}</Link></li>
              <li><Link to="/roadmap/generator">{t('AI Roadmap Generator', 'AI 路线图生成器')}</Link></li>
              <li aria-current="page">{t(...title)}</li>
            </ol></nav>
          </div>
          <header className="career-path-setup-intro"><h1 id="career-path-setup-title">{t(...title)}</h1>
            <p>{t('Choose a target profession and set your weekly study time.', '选择目标职业并设置每周学习时间。')}</p>
          </header>
          <RoadmapForm key={planType} />
        </section>
      </div>
    </main>
  </div>
}

export default function MyRoadmap({ setup = false }) {
  const { id, planType } = useParams()
  if (setup) return <RoadmapSetup planType={planType} />
  return <CareerRoadmapHome detail={Boolean(id)}>
    {id ? <RoadmapDetail key={id} id={id} /> : <RoadmapList />}
  </CareerRoadmapHome>
}
