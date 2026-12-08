import { useEffect, useRef, useState } from 'react'
import { assessmentRepository } from '../../../services/assessment/assessmentRepository'
import { publishArchiveChange, subscribeArchiveChange } from '../../../services/careerGuidance/careerGuidanceArchiveEvents'
import { archiveEntry, filterArchive } from '../../../services/careerGuidance/careerGuidanceArchive'

export default function CareerGuidanceSaved({ guidance, demonstration, workspaceId }) {
  const [items, setItems] = useState([])
  const [status, setStatus] = useState(demonstration ? 'ready' : 'loading')
  const [reload, setReload] = useState(0)
  const [query, setQuery] = useState('')
  const [savedOnly, setSavedOnly] = useState(false)
  const [sort, setSort] = useState('newest')
  const [title, setTitle] = useState('My career plan')
  const [selected, setSelected] = useState(null)
  const [rename, setRename] = useState('')
  const [confirm, setConfirm] = useState(false)
  const active = useRef(null)
  const ready = ['ready', 'partial'].includes(guidance.status)
  const currentId = JSON.stringify([guidance.guidanceId, guidance.createdAt])
  useEffect(() => {
    const controller = new AbortController()
    active.current = controller
    queueMicrotask(async () => {
      try {
        let records = demonstration ? [] : await assessmentRepository.readGuidanceArchive(workspaceId, controller.signal)
        if (ready && !records.some(item => item.id === currentId && item.sourceAssessmentId === guidance.sourceAssessmentId)) {
          const entry = archiveEntry(guidance, null, 'My career plan', false)
          if (!demonstration) {
            try {
              await assessmentRepository.writeGuidanceArchive(workspaceId, entry.sourceAssessmentId, entry, null, controller.signal)
              publishArchiveChange(workspaceId)
            } catch (error) {
              const latest = await assessmentRepository.readGuidanceArchive(workspaceId, controller.signal)
              if (!latest.some(item => item.id === currentId && item.sourceAssessmentId === guidance.sourceAssessmentId)) throw error
              if (!controller.signal.aborted) { setItems(latest); setStatus('ready') }
              return
            }
          }
          records = [...records, entry]
        }
        if (!controller.signal.aborted) { setItems(records); setStatus('ready') }
      } catch { if (!controller.signal.aborted) setStatus('failed') }
    })
    return () => controller.abort()
  }, [workspaceId, demonstration, guidance, ready, currentId, reload])
  useEffect(() => {
    if (demonstration || !workspaceId) return
    function refresh() {
      active.current?.abort()
      setSelected(null); setConfirm(false); setRename('')
      setStatus('loading'); setReload(value => value + 1)
    }
    return subscribeArchiveChange(workspaceId, refresh)
  }, [workspaceId, demonstration])
  async function change(plan, name, saved) {
    if (status !== 'ready') return
    setStatus('saving')
    const signal = active.current.signal
    if (signal.aborted) return
    try {
      const entry = archiveEntry(plan.guidance, plan, name, saved)
      if (!demonstration) {
        await assessmentRepository.writeGuidanceArchive(workspaceId, entry.sourceAssessmentId, entry, plan.revision, signal)
        publishArchiveChange(workspaceId)
      }
      if (!signal.aborted) {
        setItems(previous => previous.map(item => item.id === plan.id && item.sourceAssessmentId === plan.sourceAssessmentId ? entry : item))
        setStatus('ready'); setConfirm(false)
      }
    } catch { if (!signal.aborted) setStatus('failed') }
  }
  const current = items.find(item => item.id === currentId && item.sourceAssessmentId === guidance.sourceAssessmentId)
  const opened = items.find(item => JSON.stringify([item.sourceAssessmentId,item.id]) === selected)
  return <section className="career-guidance-archive guidance-extra guidance-saved" aria-label="My guidance archive">
    <h2>My Guidance Archive</h2>
    <p>{demonstration ? 'Temporary development preview.' : 'History and saved plans are stored on this device.'}</p>
    {status === 'failed' ? <div role="alert"><p>Archive could not be loaded or saved.</p><button onClick={() => { setSelected(null); setConfirm(false); setStatus('loading'); setReload(value => value + 1) }}>Reload archive</button></div> : status !== 'ready' ? <p role="status">{status === 'saving' ? 'Saving archive…' : 'Loading archive…'}</p> : <>
      {current && !current.saved && <form onSubmit={event => { event.preventDefault(); void change(current,title,true) }}><label>Plan name<input value={title} maxLength={120} required onChange={event => setTitle(event.target.value)} /></label><button disabled={!title.trim()}>Save Guidance Plan</button></form>}
      <label>Search plans<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <label>Show<select value={savedOnly ? 'saved' : 'history'} onChange={event => setSavedOnly(event.target.value === 'saved')}><option value="history">Guidance History</option><option value="saved">My Saved Plans</option></select></label>
      <label>Sort plans<select value={sort} onChange={event => setSort(event.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="title">Name</option></select></label>
      <ul className="career-guidance-core-list">{filterArchive(items,query,savedOnly,sort).map(item => <li key={JSON.stringify([item.sourceAssessmentId,item.id])}><strong dir="auto">{item.title}</strong><p>{item.createdAt.slice(0,10)} · {item.saved ? 'Saved' : 'History'}</p><button onClick={() => { setSelected(JSON.stringify([item.sourceAssessmentId,item.id])); setRename(item.title); setConfirm(false) }}>View plan</button></li>)}</ul>
      {!filterArchive(items,query,savedOnly,sort).length && <p>No matching plans.</p>}
      {opened && <div className="guidance-extra"><h3 dir="auto">{opened.title}</h3><p>Archived guidance snapshot (read only). Personal progress is not included.</p><p dir="auto">{opened.guidance.summary}</p>{Object.entries(opened.guidance.cards ?? {}).filter(([key]) => !['history','savedPlans'].includes(key)).map(([key,card]) => <details key={key}><summary>{key.replace(/([A-Z])/g,' $1')}</summary>{card.availability === 'empty' ? <p>No entries yet</p> : card.entries?.map(entry => <p key={entry.id} dir="auto">{entry.title}{entry.description && ` — ${entry.description}`}</p>) ?? <p>Unavailable</p>}</details>)}
        <label>Rename plan<input value={rename} maxLength={120} onChange={event => setRename(event.target.value)} /></label><button disabled={!rename.trim()} onClick={() => change(opened,rename,true)}>{opened.saved ? 'Rename saved plan' : 'Save this plan'}</button>
        {opened.saved && (confirm ? <><p>Remove from saved plans? Guidance history will remain.</p><button onClick={() => change(opened,opened.title,false)}>Confirm removal</button><button onClick={() => setConfirm(false)}>Cancel</button></> : <button onClick={() => setConfirm(true)}>Remove saved plan</button>)}<button onClick={() => setSelected(null)}>Close plan</button></div>}
    </>}
  </section>
}
