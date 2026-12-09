import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Target } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { RequestState } from '../components/career-demo/DemoPanel'
import useDemoResource from '../components/career-demo/useDemoResource'
import { ExternalLink, MutationStatus } from '../components/connected/ConnectedControls'
import { isUuid, pathId, useMutation } from '../components/connected/requests'
import { careerText, searchCareers } from '../lib/careers'
import { useLocale } from '../lib/locale'
import ResumeConsent from '../components/ai-assistant/ResumeConsent'
import ResumeGuidance from '../components/connected/ResumeGuidance'
import { emptyResumeSelection, resumeContext } from '../components/connected/resumeContext'
import CareerRoadmapHome from './CareerRoadmapHome'
import CareerRoadmapHeader from '../components/career-roadmap/CareerRoadmapHeader'
import careerRoadmapBackground from '../assets/career-roadmap-background.webp'
import '../styles/career-roadmap-generator.css'
import '../styles/career-path-setup.css'
import '../styles/career-roadmap-home.css'

const endpoint = '/api/roadmaps'

function RoadmapForm({ planType, generating }) {
  const { t, locale } = useLocale()
  const navigate = useNavigate()
  const pathMode = planType === 'career-path'
  const transition = planType === 'career-transition'
  const growth = planType === 'career-growth'
  const custom = planType === 'custom-roadmap'
  const [params] = useSearchParams()
  const fromCatalog = params.get('source') === 'catalog'
  const matches = useDemoResource(!generating && pathMode ? '/api/career-match' : null)
  const mutation = useMutation()
  const [sourceChoice, setSourceChoice] = useState(null)
  const [query, setQuery] = useState('')
  const [profession, setProfession] = useState('')
  const [minutes, setMinutes] = useState('180')
  const [currentCareer, setCurrentCareer] = useState('')
  const [review, setReview] = useState(null)
  const preview = useMutation()
  const [resume, setResume] = useState(emptyResumeSelection)
  const [created, setCreated] = useState(null)
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  const matched = matches.data?.professions ?? []
  const hasMatches = matched.length > 0
  const source = pathMode ? sourceChoice ?? (hasMatches && !fromCatalog ? 'top_match' : 'catalog') : 'catalog'
  const catalog = useDemoResource(!generating && source === 'catalog' ? '/api/careers?view=picker' : null)
  const entries = catalog.data ?? []
  const visible = query.trim() ? searchCareers(entries, query, locale, entries.length) : entries
  const careers = visible.filter(({ slug }) => !transition || slug !== currentCareer)
    .map((item) => ({ slug: item.slug, ...careerText(item, locale) }))
    .sort((left, right) => left.title.localeCompare(right.title, locale))
  const needsConsent = Boolean(resume.id && resume.consent !== true)
  const validTarget = source === 'catalog' ? careers.some(({ slug }) => slug === profession)
    : hasMatches && (source === 'top_match' || matched.some(({ slug }) => slug === profession))
  const canCreate = validTarget && (!transition || Boolean(currentCareer)) && !needsConsent
  const selected = entries.find(({ slug }) => slug === profession)
  const current = entries.find(({ slug }) => slug === currentCareer)
  const target = source === 'top_match' ? matched[0] : source === 'match' ? matched.find(({ slug }) => slug === profession) : selected
  const studyMinutes = Number(minutes)
  const studyTime = Number.isInteger(studyMinutes) && studyMinutes >= 30 && studyMinutes <= 2400
    ? new Intl.NumberFormat(locale, { style: 'unit', unit: 'minute', unitDisplay: 'long' }).format(studyMinutes)
    : null
  const summary = [
    ...(transition ? [[t('Current profession', '当前职业'), current && careerText(current, locale).title]] : []),
    [growth ? t('Current profession', '当前职业') : t('Target profession', '目标职业'),
      validTarget && target ? careerText(target, locale).title : null],
    [t('Study time per week', '每周学习时间'), studyTime]
  ]
  const matchesReview = review?.profession === profession && review?.currentCareer === currentCareer && review?.locale === locale
  const destination = (id) => '/roadmap/' + pathId(id) + (custom ? '?edit=1' : '')

  function previewRequirements() {
    if (!selected || (transition && !current)) return
    void preview.run(async (request) => {
      const result = await request('/api/skills/compare', { method: 'POST', body: {
        career_ids: current ? [current.id, selected.id] : [selected.id], language: locale, include_ai: false
      } })
      setReview({ profession, currentCareer, locale, careers: result.careers })
    })
  }

  const setupPath = '/roadmap/generator/' + planType + (fromCatalog ? '?source=catalog' : '')
  if (generating) return <section className="app-workspace-surface career-path-setup-form">
    {mutation.busy && <p role="status">{t('Creating and saving your roadmap…', '正在创建并保存路线图…')}</p>}
    {created ? <>
      <p role="status">{created.personalization?.status === 'ai' ? t('AI-personalized plan saved.', 'AI 个性化路线图已保存。')
        : t('Rule-based plan saved.', '已保存基于规则的路线图。')}</p>
      <ResumeGuidance guidance={created.guidance} />
      <Link to={destination(created.id)}>{t('Open your new roadmap', '打开新的路线图')}</Link>
    </> : !mutation.busy && <>
      <RequestState error={mutation.error} />
      <p>{t('Check your saved roadmaps or return to the generator to create a plan.',
        '请查看已保存的路线图，或返回生成器创建新的路线图。')}</p>
      <div className="connected-tools">
        <Link to="/roadmap/generated">{t('View saved roadmaps', '查看已保存的路线图')}</Link>
        <Link to={setupPath} replace>{t('Back to roadmap setup', '返回路线图设置')}</Link>
      </div>
    </>}
  </section>

  return <div className="app-workspace-surface career-path-setup-form" id="roadmap-generator">
      {pathMode && !hasMatches && !matches.loading && (!matches.error || matches.error.status === 404) &&
        <p>{t('You can create a roadmap from the career catalog now. Complete Career Test to use your matches.',
          '你现在可以从职业目录创建路线图。完成职业测评后可以使用匹配结果。')}{' '}
          <Link to="/career-test">{t('Open Career Test', '打开职业测评')}</Link></p>}
      {pathMode && matches.error?.status !== 404 && <RequestState {...matches} retry={matches.reload} />}
      <div className="career-path-setup-workspace">
      <form className="connected-form" onSubmit={(event) => {
        event.preventDefault()
        if (!canCreate) return
        void mutation.run(async (request) => {
          const context = resumeContext(resume)
          setResume(emptyResumeSelection)
          setCreated(null)
          const generationQuery = new URLSearchParams({ type: planType, ...(fromCatalog && { source: 'catalog' }) })
          navigate('/roadmap/generator/generating?' + generationQuery, { replace: true })
          const { roadmap } = await request(endpoint, { method: 'POST', body: {
            language: locale, weekly_study_minutes: Number(minutes), career_source: source,
            ...(source !== 'top_match' && { profession_slug: profession }), ...context
          } })
          if (!mounted.current) return
          if (!roadmap.resume_guidance) navigate(destination(roadmap.id), { replace: true })
          else {
            setCreated({ id: roadmap.id, guidance: roadmap.resume_guidance, personalization: roadmap.personalization })
          }
        })
      }}>
        {pathMode && !fromCatalog && <label>{t('Choose a career source', '选择职业来源')}
          <select value={source} disabled={mutation.busy} onChange={(event) => {
            setSourceChoice(event.target.value)
            setProfession('')
            setQuery('')
          }}>
            <option value="top_match" disabled={!hasMatches}>{t('Top career match', '最佳匹配职业')}</option>
            <option value="match" disabled={!hasMatches}>{t('Select from career matches', '从匹配职业中选择')}</option>
            <option value="catalog">{t('Search the career catalog', '搜索职业目录')}</option>
          </select>
        </label>}
        {transition && <label>{t('Current profession', '当前职业')}
          <select required value={currentCareer} disabled={!entries.length || mutation.busy || preview.busy}
            onChange={(event) => {
              setCurrentCareer(event.target.value)
              if (profession === event.target.value) setProfession('')
              setReview(null)
            }}>
            <option value="">{t('Choose your current profession', '选择当前职业')}</option>
            {[...entries].sort((a, b) => careerText(a, locale).title.localeCompare(careerText(b, locale).title, locale)).map((item) =>
              <option key={item.slug} value={item.slug}>{careerText(item, locale).title}</option>)}
          </select>
        </label>}
        {source === 'top_match' && hasMatches && <p>{careerText(matched[0], locale).title}</p>}
        {source === 'catalog' && <>
          <label>{t('Search professions', '搜索职业')}
            <input type="search" value={query} maxLength={120} disabled={mutation.busy || preview.busy} onChange={(event) => {
              setSourceChoice('catalog')
              setQuery(event.target.value)
              setProfession('')
            }} />
          </label>
          <RequestState {...catalog} retry={catalog.reload} />
          {catalog.data && careers.length === 0 && <p role="status">{t('No professions match your search.', '没有符合搜索条件的职业。')}</p>}
        </>}
        {source !== 'top_match' && <label>{growth ? t('Current profession', '当前职业') : t('Target profession', '目标职业')}
          <select required value={profession} disabled={mutation.busy || preview.busy || (source === 'catalog' && !careers.length)}
            onChange={(event) => {
              setSourceChoice(source)
              setProfession(event.target.value)
            }}>
            <option value="">{t('Choose a profession', '选择职业')}</option>
            {(source === 'catalog' ? careers : matched).map((item) =>
              <option key={item.slug} value={item.slug}>{source === 'catalog' ? item.title : careerText(item, locale).title}</option>)}
          </select>
        </label>}
        {(transition || growth) && <>
          <button className="career-path-secondary-button" type="button" onClick={previewRequirements}
            disabled={!validTarget || (transition && !current) || preview.busy || mutation.busy}>
            {preview.busy ? t('Loading skill review…', '正在加载技能对照…')
              : transition ? t('Compare role requirements', '比较职业要求') : t('Review my skill gaps', '查看我的技能差距')}
          </button>
          <RequestState error={preview.error} />
          {matchesReview && <section className="career-path-feedback" aria-label={t('Skill review', '技能对照')}>
            {review.careers.map((career) => <section key={career.id}>
              <h3>{career.id === selected.id ? careerText(selected, locale).title : careerText(current, locale).title}</h3>
              {growth && career.requirements.length > 0 && career.requirements.every(({ status }) => status === 'meets_target')
                && <p>{t('All recorded levels meet the catalog planning targets.', '已记录的技能水平均达到目录规划目标。')}</p>}
              {career.requirements.length ? <ul>{career.requirements.filter(({ status }) => !growth || status !== 'meets_target').slice(0, 8).map((skill) => <li key={skill.key}>
                {skill.name} · {skill.status === 'meets_target' ? t('At planning target', '达到规划目标')
                  : skill.status === 'below_target' ? t('Below planning target', '低于规划目标')
                    : t('No level recorded', '未记录等级')}
              </li>)}</ul> : <p>{t('No catalog skill requirements are available.', '目录暂无此职业的技能要求。')}</p>}
            </section>)}
          </section>}
        </>}
        <label>{t('Study minutes per week', '每周学习分钟数')}
          <input type="number" min="30" max="2400" step="1" required value={minutes} onChange={(event) => setMinutes(event.target.value)} />
        </label>
        <ResumeConsent schema="RoadmapCreate" selection={resume} onChange={setResume} disabled={mutation.busy} />
        {needsConsent && <p>{t('Confirm résumé consent or clear the résumé selection.', '请确认简历使用授权或清除简历选择。')}</p>}
        <button className="career-path-primary-button" disabled={mutation.busy || preview.busy || !canCreate}>
          {mutation.busy ? t('Creating roadmap…', '正在创建路线图…') : custom ? t('Create and edit milestones', '创建并编辑里程碑') : t('Create roadmap', '创建路线图')}
        </button>
      </form>
      <aside className="career-path-summary" aria-labelledby="roadmap-setup-summary">
        <div className="career-path-summary-heading">
          <Target size={19} aria-hidden="true" />
          <h2 id="roadmap-setup-summary">{t('Your roadmap setup', '你的路线图设置')}</h2>
        </div>
        <dl>
          {summary.map(([label, value]) => <div key={label} className={value ? 'has-value' : undefined}>
            <dt>{label}</dt><dd>{value || t('Not set', '未设置')}</dd>
          </div>)}
        </dl>
      </aside>
      </div>
  </div>
}

function RoadmapList({ progressView = false, generated = false }) {
  const { t, locale } = useLocale()
  const [status, setStatus] = useState('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('recent')
  const listPath = endpoint + '?status=' + (status === 'archived' ? 'archived' : status === 'active' ? 'active' : 'all')
  const plans = useDemoResource(listPath)
  const mutation = useMutation()
  const records = plans.data?.roadmaps ?? []
  const isComplete = plan => plan.progress.total_milestones > 0 &&
    plan.progress.completed_milestones === plan.progress.total_milestones
  const visible = records.filter(plan => (status !== 'completed' || isComplete(plan)) &&
    (!query.trim() || careerText(plan.profession, locale).title.toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale))))
  if (sort === 'title') visible.sort((left, right) => careerText(left.profession, locale).title.localeCompare(careerText(right.profession, locale).title, locale))
  const metrics = records.reduce((acc, { progress }) => ({
    completed: acc.completed + progress.completed_milestones,
    total: acc.total + progress.total_milestones,
    minutes: acc.minutes + progress.completed_estimated_minutes
  }), { completed: 0, total: 0, minutes: 0 })
  const hours = new Intl.NumberFormat(locale, { maximumFractionDigits: 1, style: 'unit', unit: 'hour' }).format(metrics.minutes / 60)
  return <>
    <Link id="roadmap-generator" to="/roadmap/generator">{t('Create a roadmap', '创建路线图')}</Link>
    <section className="app-workspace-surface" id="saved-roadmaps">
      <h2>{generated ? t('Generated roadmaps', '已生成的路线图')
        : progressView ? t('My Progress', '我的进度') : t('My Roadmaps', '我的路线图')}</h2>
      <nav className="connected-tools" aria-label={t('Roadmap workspace', '路线图工作区')}>
        <Link to="/roadmap/my-roadmaps">{t('My Roadmaps', '我的路线图')}</Link>
        <Link to="/roadmap/my-progress">{t('My Progress', '我的进度')}</Link>
      </nav>
      <div className="connected-tools">
        <label>{t('Search roadmaps', '搜索路线图')} <input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <label>{t('Status', '状态')} <select value={status} onChange={event => setStatus(event.target.value)}>
          <option value="all">{t('All', '全部')}</option><option value="active">{t('Active', '进行中')}</option>
          <option value="completed">{t('Completed', '已完成')}</option><option value="archived">{t('Archived', '已归档')}</option>
        </select></label>
        <label>{t('Sort by', '排序方式')} <select value={sort} onChange={event => setSort(event.target.value)}>
          <option value="recent">{t('Most recent', '最近创建')}</option><option value="title">{t('Profession name', '职业名称')}</option>
        </select></label>
      </div>
      <RequestState {...plans} retry={plans.reload} />
      {plans.data && visible.length === 0 && <p>{t('No matching roadmaps.', '没有符合条件的路线图。')}</p>}
      {plans.data?.roadmaps.length === 0 && <Link to="/roadmap/generator">{t('Create your first roadmap', '创建你的第一份路线图')}</Link>}
      {progressView && plans.data && <dl className="connected-tools">
        <div><dt>{t('Milestones on loaded roadmaps', '已加载路线图的里程碑')}</dt><dd>{metrics.completed}/{metrics.total}</dd></div>
        <div><dt>{t('Estimated study time completed', '已完成的预计学习时间')}</dt><dd>{hours}</dd></div>
      </dl>}
      <ul className="career-demo-results">{visible.map((plan) => <li key={plan.id}>
        <Link to={'/roadmap/' + pathId(plan.id)}>{careerText(plan.profession, locale).title}</Link>
        {' · '}{plan.progress.completed_milestones}/{plan.progress.total_milestones}
        {plan.archived_at && ' · ' + t('Archived', '已归档')}
        {isComplete(plan) && ' · ' + t('Completed', '已完成')}
        {!progressView && <div className="connected-tools">
          <Link to={'/roadmap/' + pathId(plan.id) + '?edit=1'}>{t('Edit roadmap', '编辑路线图')}</Link>
          <button disabled={mutation.busy} onClick={() => mutation.run(async (request) => {
            await request(endpoint + '/' + pathId(plan.id) + '/duplicate', { method: 'POST' })
            plans.reload()
          })}>{t('Duplicate roadmap', '复制路线图')}</button>
        </div>}
        {progressView && plan.progress.total_milestones > 0 && <div>
          <progress aria-label={t('Milestone progress', '里程碑进度')} value={plan.progress.completed_milestones} max={plan.progress.total_milestones} />
          <p>{t('Completed study minutes', '已完成学习分钟数')} · {plan.progress.completed_estimated_minutes}</p>
        </div>}
      </li>)}</ul>
      <RequestState error={mutation.error} />
      {plans.data?.next_offset != null && <button disabled={mutation.busy} onClick={() => mutation.run(async (request) => {
        const next = await request(listPath + '&offset=' + plans.data.next_offset)
        plans.setData({ ...next, roadmaps: [...plans.data.roadmaps, ...next.roadmaps] })
      })}>{t('Load more', '加载更多')}</button>}
    </section>
  </>
}

function MilestoneFields({ milestone }) {
  const { t } = useLocale()
  return <>
    <label>{t('Title', '标题')}<input name="title" required maxLength={120} defaultValue={milestone?.title} /></label>
    <label>{t('Action', '行动')}<textarea name="action" required maxLength={400} defaultValue={milestone?.action} /></label>
    <label>{t('Outcome', '成果')}<textarea name="outcome" required maxLength={240} defaultValue={milestone?.outcome} /></label>
    <label>{t('Estimated minutes', '预计分钟数')}<input type="number" name="minutes" min={5} max={2400} required defaultValue={milestone?.estimated_minutes ?? 30} /></label>
  </>
}

function milestoneValues(form) {
  const fields = new FormData(form)
  return { title: fields.get('title').trim(), action: fields.get('action').trim(), outcome: fields.get('outcome').trim(),
    estimated_minutes: Number(fields.get('minutes')) }
}

function RoadmapDetail({ id }) {
  const { t, locale } = useLocale()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const edit = params.get('edit') === '1'
  const path = endpoint + '/' + pathId(id)
  const resource = useDemoResource(path)
  const mutation = useMutation()
  const plan = resource.data?.roadmap

  function move(index, direction) {
    const ids = plan.milestones.map(milestone => milestone.id)
    const target = index + direction
    if (target < 0 || target >= ids.length) return
    const [selected] = ids.splice(index, 1)
    ids.splice(target, 0, selected)
    void mutation.run(async (request) => resource.setData(await request(path + '/milestones/order', {
      method: 'PUT', body: { milestone_ids: ids }
    })))
  }

  return <>
    <Link to="/roadmap">{t('Back to My Roadmaps', '返回我的路线图')}</Link>
    <RequestState {...resource} retry={resource.reload} />
    {plan && <>
      <header className="app-workspace-surface"><h1>{careerText(plan.profession, locale).title}</h1>
      <p>{plan.personalization?.status === 'ai' ? t('AI-personalized plan', 'AI 个性化计划')
        : t('Rule-based plan', '基于规则的计划')}</p>
      <p>{t('Completed milestones', '已完成里程碑')} {plan.progress.completed_milestones}/{plan.progress.total_milestones}</p>
      <div className="connected-tools">
        <Link to={edit ? '/roadmap/' + pathId(id) : '?edit=1'}>{edit ? t('Done editing', '完成编辑') : t('Edit roadmap structure', '编辑路线图结构')}</Link>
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
      {edit && plan.milestones.length < 12 && <details className="app-workspace-surface">
        <summary>{t('Add milestone', '添加里程碑')}</summary>
        <form className="connected-form" onSubmit={event => {
          event.preventDefault()
          const form = event.currentTarget
          const body = milestoneValues(form)
          void mutation.run(async (request) => {
            resource.setData(await request(path + '/milestones', { method: 'POST', body }))
            form.reset()
          })
        }}>
          <MilestoneFields /><button disabled={mutation.busy}>{t('Create milestone', '创建里程碑')}</button>
        </form>
      </details>}
      <ol className="roadmap-milestones">{plan.milestones.map((milestone, index) => <li className="app-workspace-surface" key={milestone.id}>
        <h3>{milestone.title}</h3>
        {milestone.objective && <p>{milestone.objective}</p>}
        <p>{milestone.action}</p><p>{milestone.outcome}</p>
        {edit && <div className="connected-tools">
          <button disabled={mutation.busy || index === 0} onClick={() => move(index, -1)}>{t('Move up', '上移')}</button>
          <button disabled={mutation.busy || index === plan.milestones.length - 1} onClick={() => move(index, 1)}>{t('Move down', '下移')}</button>
          <button disabled={mutation.busy} onClick={() => {
            if (window.confirm(t('Remove this milestone?', '移除此里程碑？'))) void mutation.run(async (request) =>
              resource.setData(await request(path + '/milestones/' + pathId(milestone.id), { method: 'DELETE' })))
          }}>{t('Remove milestone', '移除里程碑')}</button>
        </div>}
        <label><input type="checkbox" checked={Boolean(milestone.completed_at)} disabled={mutation.busy}
          onChange={(event) => {
            const completed = event.target.checked
            void mutation.run(async (request) => resource.setData(await request(path + '/milestones/' + pathId(milestone.id), {
              method: 'PATCH', body: { completed }
            })))
          }} /> {t('Mark milestone complete', '标记里程碑已完成')}</label>
        <details open={edit || undefined}>
          <summary>{t('Edit milestone', '编辑里程碑')}</summary>
          <form className="connected-form" key={milestone.updated_at} onSubmit={(event) => {
            event.preventDefault()
            const form = event.currentTarget
            void mutation.run(async (request) => resource.setData(await request(path + '/milestones/' + pathId(milestone.id), {
              method: 'PATCH', body: {
                ...milestoneValues(form), notes: new FormData(form).get('notes').trim() || null
              }
            })))
          }}>
            <MilestoneFields milestone={milestone} />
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

const planDescriptions = {
  'career-path': ['Choose a target from your matches or browse the career catalog.', '从匹配结果中选择目标，或浏览职业目录。'],
  'career-transition': ['Compare your current and target professions. The comparison stays on this screen; the saved plan focuses on your target and recorded skills.', '比较当前职业和目标职业。对照仅在此展示，保存的计划以目标职业和已记录技能为准。'],
  'career-growth': ['Choose your current profession and review gaps in your saved skill profile before planning what to learn next.', '选择当前职业，并在规划下一阶段学习前查看已保存技能档案中的差距。'],
  'custom-roadmap': ['Choose a profession and study budget, then edit the tasks, outcomes, and time estimates in the saved plan.', '选择职业和学习时间，然后在保存的计划中编辑任务、成果和预计时间。']
}

function RoadmapSetup({ planType, generating }) {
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
          <header className="career-path-setup-intro"><h1 id="career-path-setup-title">
            {generating ? t('Roadmap generation', '路线图生成') : t(...title)}
          </h1>
            {!generating && <p>{t(...planDescriptions[planType])}</p>}
          </header>
          <RoadmapForm key={planType} planType={planType} generating={generating} />
        </section>
      </div>
    </main>
  </div>
}

export default function MyRoadmap({ setup = false, generated = false, library = false, progress = false }) {
  const { id, planType } = useParams()
  const [params] = useSearchParams()
  if (setup) {
    const generating = planType === 'generating'
    const requestedType = params.get('type')
    const activeType = generating ? (Object.hasOwn(planTitles, requestedType) ? requestedType : 'career-path') : planType
    return <RoadmapSetup planType={activeType} generating={generating} />
  }
  const requestedId = params.get('id') ?? params.get('roadmapId')
  const roadmapId = generated ? (isUuid(requestedId) ? requestedId : null) : id
  const progressView = progress || params.get('view') === 'progress'
  return <CareerRoadmapHome detail={Boolean(roadmapId) || progressView || generated || library}>
    {roadmapId ? <RoadmapDetail key={roadmapId} id={roadmapId} />
      : <RoadmapList key={String(progressView)} progressView={progressView} generated={generated} />}
  </CareerRoadmapHome>
}
