import { Link, useNavigate, useParams } from 'react-router-dom'
import { useState } from 'react'
import { RequestState } from '../components/career-demo/DemoPanel'
import useDemoResource from '../components/career-demo/useDemoResource'
import { ExternalLink, MutationStatus } from '../components/connected/ConnectedControls'
import { pathId, useMutation } from '../components/connected/requests'
import { careerText } from '../lib/careers'
import { useLocale } from '../lib/locale'
import ResumeConsent from '../components/ai-assistant/ResumeConsent'
import ResumeGuidance from '../components/connected/ResumeGuidance'
import { emptyResumeSelection, resumeContext } from '../components/connected/resumeContext'
import CareerRoadmapHome from './CareerRoadmapHome'
import '../styles/career-roadmap-home.css'

const endpoint = '/api/roadmaps'

function RoadmapList() {
  const { t, locale } = useLocale()
  const navigate = useNavigate()
  const matches = useDemoResource('/api/career-match')
  const plans = useDemoResource(endpoint + '?status=all')
  const mutation = useMutation()
  const [profession, setProfession] = useState('')
  const [minutes, setMinutes] = useState('180')
  const [resume, setResume] = useState(emptyResumeSelection)
  const [created, setCreated] = useState(null)

  return <>
    <section className="app-workspace-surface" id="roadmap-generator">
      <h2>{t('Create a roadmap', '创建路线图')}</h2>
      {matches.error?.status === 404 ? <Link to="/career-test">{t('Complete Career Test to create a roadmap.', '完成职业测评后创建路线图。')}</Link>
        : <RequestState {...matches} retry={matches.reload} />}
      {matches.data?.professions.length > 0 && <form className="connected-form" onSubmit={(event) => {
        event.preventDefault()
        void mutation.run(async (request) => {
          const context = resumeContext(resume)
          setResume(emptyResumeSelection)
          setCreated(null)
          const { roadmap } = await request(endpoint, { method: 'POST', body: {
            language: locale, weekly_study_minutes: Number(minutes), ...(profession && { profession_slug: profession }),
            ...context
          } })
          if (!roadmap.resume_guidance) navigate('/roadmap/' + roadmap.id)
          else {
            setCreated({ id: roadmap.id, guidance: roadmap.resume_guidance })
            plans.reload()
          }
        })
      }}>
        <label>{t('Matched profession', '匹配职业')}
          <select value={profession} onChange={(event) => setProfession(event.target.value)}>
            <option value="">{t('Top career match', '最佳匹配职业')}</option>
            {matches.data.professions.map((item) => <option key={item.slug} value={item.slug}>{careerText(item, locale).title}</option>)}
          </select>
        </label>
        <label>{t('Study minutes per week', '每周学习分钟数')}
          <input type="number" min="30" max="2400" step="1" required value={minutes} onChange={(event) => setMinutes(event.target.value)} />
        </label>
        <ResumeConsent schema="RoadmapCreate" selection={resume} onChange={setResume} disabled={mutation.busy} />
        <button disabled={mutation.busy}>{t('Create roadmap', '创建路线图')}</button>
      </form>}
      {created && <>
        <ResumeGuidance guidance={created.guidance} />
        <Link to={'/roadmap/' + created.id}>{t('Open your new roadmap', '打开新的路线图')}</Link>
      </>}
      <MutationStatus mutation={mutation} />
    </section>
    <section className="app-workspace-surface" id="saved-roadmaps">
      <h2>{t('My Roadmaps', '我的路线图')}</h2>
      <RequestState {...plans} retry={plans.reload} />
      {plans.data?.roadmaps.length === 0 && <p>{t('No saved roadmaps yet.', '暂无已保存的路线图。')}</p>}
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

export default function MyRoadmap() {
  const { id } = useParams()
  return <CareerRoadmapHome detail={Boolean(id)}>
    {id ? <RoadmapDetail key={id} id={id} /> : <RoadmapList />}
  </CareerRoadmapHome>
}
