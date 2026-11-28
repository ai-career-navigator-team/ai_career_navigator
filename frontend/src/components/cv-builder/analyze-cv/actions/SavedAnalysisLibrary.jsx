import { useEffect, useRef, useState } from 'react'
import { CVDialog } from '../../my-cvs/CVManagementDialog'
import { scoreClassification } from '../analysisScoreCatalog'
import { isCVWorkspaceActive } from '../../../../services/cvWorkspace'

export default function SavedAnalysisLibrary({ kind, repository, workspaceId, simulated, onBack, onView, onAgain }) {
  const analyses = kind === 'analyses'
  const title = analyses ? 'Saved Analyses' : 'Saved Suggestions'
  const heading = useRef(null)
  const focus = useRef(null)
  const [load, setLoad] = useState({ status: 'loading', records: [] })
  const [refresh, setRefresh] = useState(0)
  const [query, setQuery] = useState('')
  const [priority, setPriority] = useState('')
  const [section, setSection] = useState('')
  const [dialog, setDialog] = useState(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const mounted = useRef(false)

  useEffect(() => {
    mounted.current = true
    heading.current?.focus()
    return () => { mounted.current = false }
  }, [])
  useEffect(() => {
    let current = true
    repository[analyses ? 'listAnalyses' : 'listSuggestions'](workspaceId).then(
      result => { if (current && isCVWorkspaceActive(workspaceId)) setLoad({ status: 'ready', ...result }) },
      () => { if (current) setLoad({ status: 'error', records: [] }) }
    )
    return () => { current = false }
  }, [analyses, repository, workspaceId, refresh])

  const sections = new Map(load.records.flatMap(row => row.sections ?? []).map(item => [item.id, item.label]))
  const visible = load.records.filter(row => {
    const name = analyses ? row.report.context.document.name : row.recommendation.title
    return name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()) &&
      (!priority || row.recommendation.priority === priority) &&
      (!section || row.sections.some(item => item.id === section))
  })
  const latest = load.records[0]?.report?.overall
  const date = value => new Date(value).toLocaleString()

  function close() {
    setDialog(null)
    requestAnimationFrame(() => { if (focus.current?.isConnected) focus.current.focus(); else heading.current?.focus() })
  }
  function show(event, type, row) {
    focus.current = event.currentTarget
    setNotice('')
    setDialog({ type, row })
  }
  async function copy(row) {
    const item = row.recommendation
    try {
      await navigator.clipboard.writeText(item.edited ?? item.suggested ?? item.explanation)
      if (mounted.current && isCVWorkspaceActive(workspaceId)) setNotice('Copied to clipboard.')
    } catch {
      if (mounted.current) setNotice('Unable to copy. Select the text to copy it manually.')
    }
  }
  async function remove() {
    if (busy) return
    setBusy(true)
    try {
      await repository[analyses ? 'removeAnalysis' : 'removeSuggestion'](workspaceId, dialog.row.id)
      if (!mounted.current || !isCVWorkspaceActive(workspaceId)) return
      setLoad(previous => ({ ...previous, records: previous.records.filter(row => row.id !== dialog.row.id) }))
      setNotice(analyses ? 'Analysis deleted.' : 'Suggestion removed.')
      setDialog(null)
      requestAnimationFrame(() => heading.current?.focus())
    } catch { if (mounted.current) setNotice('Unable to remove this item. Try again.') }
    finally { if (mounted.current) setBusy(false) }
  }

  return (
    <section className="analysis-library">
      <div className="analysis-result-heading"><div><h1 ref={heading} tabIndex={-1}>{title}</h1>
        <p>{simulated ? 'Simulated saves are kept only in memory for this view.' :
          'Saved items are local to this browser workspace. Items do not sync. Signing out or revoking the workspace removes access. Delete items here while the workspace is active.'}</p>
      </div><button className="analyze-cv-button" type="button" onClick={onBack}>Back to Analyze CV</button></div>
      {load.status === 'loading' && <p role="status">Loading saved items…</p>}
      {load.status === 'error' && <div><p role="alert">Saved items could not be loaded.</p>
        <button className="analyze-cv-button" type="button" onClick={() => {
          setLoad({ status: 'loading', records: [] }); setRefresh(value => value + 1)
        }}>Retry</button></div>}
      {load.status === 'ready' && <>
        {load.malformed > 0 && <p role="alert">Some saved items could not be opened because their data is invalid.</p>}
        <p>{load.records.length} saved {analyses ? 'analyses' : 'suggestions'}
          {analyses && load.records.length > 0 && <> · Latest Score {latest?.availability === 'available'
            ? Math.round(latest.score) + ' / 100' : 'Unavailable'}</>}</p>
        <div className="analysis-action-buttons">
          <label>Search {title.toLowerCase()} <input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
          {!analyses && <>
            <label>Priority <select value={priority} onChange={event => setPriority(event.target.value)}>
              <option value="">All</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option>
            </select></label>
            {sections.size > 0 && <label>Section <select value={section} onChange={event => setSection(event.target.value)}>
              <option value="">All sections</option>
              {[...sections].map(([id, label]) => <option value={id} key={id}>{label}</option>)}
            </select></label>}
          </>}
        </div>
        {!visible.length && <p>{load.records.length ? 'No matching saved items.' : analyses ? 'No saved analyses yet.' : 'No saved suggestions yet.'}</p>}
        {visible.map(row => {
          const document = row.report?.context.document ?? row.source
          const score = row.report?.overall
          return <article className="analyze-cv-card" key={row.id}>
            <h2 dir="auto">{analyses ? document.name : row.recommendation.title}</h2>
            {!analyses && <p dir="auto">{document.name} · {row.recommendation.priority ?? 'Priority unavailable'}</p>}
            <p>Saved {date(row.savedAt)}{document.revision ? ' · Analyzed revision ' + document.revision : ' · Analyzed revision unavailable'}</p>
            {analyses && <p>{score.availability === 'available'
              ? Math.round(score.score) + ' / 100 · ' + scoreClassification(score.score).label : 'Overall score unavailable'}
              {row.report.status === 'partial' && ' · Partial analysis'}</p>}
            <div className="analysis-action-buttons">
              {analyses ? <>
                <button className="analyze-cv-button" type="button" onClick={event => onView(row, event.currentTarget)}>View Results</button>
                <button className="analyze-cv-button" type="button" onClick={event => onAgain(row.report, event.currentTarget)}>Analyze Again</button>
              </> : <>
                <button className="analyze-cv-button" type="button" onClick={event => show(event, 'view', row)}>View Suggestion</button>
                <button className="analyze-cv-button" type="button" onClick={() => copy(row)}>Copy</button>
              </>}
              <button className="analyze-cv-button" type="button" onClick={event => show(event, 'delete', row)}>{analyses ? 'Delete' : 'Remove'}</button>
            </div>
          </article>
        })}
      </>}
      <p role="status">{notice}</p>
      {dialog && <CVDialog label={dialog.type === 'delete' ? 'Confirm removal' : 'Saved Suggestion'}
        onClose={close} canClose={!busy} className="analysis-action-dialog">
        {dialog.type === 'delete' ? <>
          <h2>{analyses ? 'Delete saved analysis?' : 'Remove saved suggestion?'}</h2>
          <p>{analyses ? 'The original CV and independently saved suggestions will remain.' : 'This removes only the saved suggestion.'}</p>
          <div className="analysis-action-buttons">
            <button className="analyze-cv-button" type="button" disabled={busy} onClick={remove}>{analyses ? 'Delete Analysis' : 'Remove Suggestion'}</button>
            <button className="analyze-cv-button" type="button" disabled={busy} onClick={close}>Cancel</button>
          </div>
        </> : <>
          <h2 dir="auto">{dialog.row.recommendation.title}</h2>
          <p dir="auto">{dialog.row.recommendation.explanation}</p>
          {dialog.row.recommendation.original && <div className="analysis-recommendation-before"><h3>Before</h3><p dir="auto">{dialog.row.recommendation.original}</p></div>}
          {dialog.row.recommendation.suggested && <div className="analysis-recommendation-after"><h3>Original suggestion</h3><p dir="auto">{dialog.row.recommendation.suggested}</p></div>}
          {dialog.row.recommendation.edited && <div className="analysis-recommendation-after"><h3>Reviewed text</h3><p dir="auto">{dialog.row.recommendation.edited}</p></div>}
          <div className="analysis-action-buttons">
            <button className="analyze-cv-button" type="button" onClick={() => copy(dialog.row)}>Copy</button>
            <button className="analyze-cv-button" type="button" onClick={close}>Close</button>
          </div>
        </>}
        <p role="status">{notice}</p>
      </CVDialog>}
    </section>
  )
}
