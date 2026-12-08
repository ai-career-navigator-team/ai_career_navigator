import { useState, useId } from 'react'
import AnalysisSection, { ClaimProvenance } from './AnalysisSection.jsx'
import { validateRequirementsPayload } from '../../../services/opportunity-analyzer/sectionPayloads.js'
import { validateActionPlan, sortActionTasks, actionPlanProgress } from '../../../services/opportunity-analyzer/actionPlan.js'
import './applicationActionPlan.css'
const active = s => ['available','partial'].includes(s?.status)
const labels = ['Research & Verification','Preparation','Application']
const label = s => s.replaceAll('_',' ').replace(/^./, c => c.toUpperCase())
export default function ApplicationActionPlan({section, requirements, recommendations, analysisId}) {
  return <Plan key={analysisId} section={section} requirements={requirements} recommendations={recommendations}/>
}
function Plan({section, requirements, recommendations}) {
  const [completed,setCompleted] = useState([])
  const [filter,setFilter] = useState('all')
  const [query,setQuery] = useState('')
  const id = useId()
  let supported = false, tasks = [], byId = new Map()
  try {
    const items = active(requirements) ? requirements.data.items : []
    supported = section?.sectionId === 'actionPlan' && Array.isArray(section.evidence) && section.evidence.length === 0 && (active(section) ? (!active(requirements) || validateRequirementsPayload(requirements.data,requirements.evidence)) && validateActionPlan(section.data,items,active(recommendations)?recommendations.data:null) : section.data === null)
    if (supported && active(section)) { tasks = sortActionTasks(section.data.items); byId = new Map(items.map(r=>[r.id,r])) }
  } catch { supported = false }
  const progress = actionPlanProgress(tasks,completed)
  const visible = tasks.filter(t => (filter==='all'||(filter==='completed'?completed.includes(t.id):!completed.includes(t.id))) && byId.get(t.requirementId).description.toLowerCase().includes(query.trim().toLowerCase()))
  return <AnalysisSection title="Application Action Plan" section={section} supported={supported}>
    <div className="application-plan">
      <p>General preparation checklist based on supplied requirements. Review the official opportunity before applying. Completion is tracked only during this view.</p>
      <div className="application-plan-counts">{[['Total',progress.total],['Completed',progress.completed],['Pending',progress.pending]].map(([name,value])=><div key={name}><strong>{value}</strong><span>{name}</span></div>)}</div>
      <label htmlFor={`${id}-progress`}>Review progress: {progress.percentage}%</label><progress id={`${id}-progress`} max="100" value={progress.percentage}/>
      <div className="application-plan-controls"><div className="opportunity-analyzer-field"><label htmlFor={`${id}-search`}>Search tasks</label><input id={`${id}-search`} value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="opportunity-analyzer-field"><label htmlFor={`${id}-filter`}>Task status</label><select id={`${id}-filter`} value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All tasks</option><option value="pending">Pending</option><option value="completed">Completed</option></select></div><button type="button" onClick={()=>{setQuery('');setFilter('all')}}>Clear filters</button></div>
      <p role="status">{visible.length} tasks shown · {progress.completed} completed</p>
      {!tasks.length ? <p>No review tasks identified. This does not establish application readiness.</p> : !visible.length ? <p>No tasks match your filters.</p> : labels.map((phase,index)=>{const group=visible.filter(t=>t.phase===index);return group.length>0 && <section key={phase}><h3>{phase}</h3><ul className="application-plan-list">{group.map(t=>{const r=byId.get(t.requirementId);return <li key={t.id}><label className="application-plan-task"><input type="checkbox" checked={completed.includes(t.id)} onChange={e=>setCompleted(old=>e.target.checked?[...new Set([...old,t.id])]:old.filter(x=>x!==t.id))}/><strong>Review: {r.description}</strong></label><p>{label(t.category)} · Priority: {label(t.priority)}</p><ClaimProvenance claim={r}/>{t.recommendationId!==null&&<p>Linked requirement recommendation</p>}{r.evidenceRefs.length>0&&<details><summary>Requirement evidence</summary><ul>{r.evidenceRefs.map(ref=><li key={ref}>{requirements.evidence[ref].text}</li>)}</ul></details>}</li>})}</ul></section>})}
      <button type="button" disabled={!progress.completed} onClick={()=>setCompleted([])}>Reset completion</button>
    </div>
  </AnalysisSection>
}
