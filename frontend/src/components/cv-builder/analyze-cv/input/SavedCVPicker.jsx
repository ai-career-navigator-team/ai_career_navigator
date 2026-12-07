import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { cvRepository } from '../../../../services/cvRepository'
import { isCVWorkspaceActive } from '../../../../services/cvWorkspace'
import { CVDialog } from '../../my-cvs/CVManagementDialog'
import CVThumbnail from '../../my-cvs/CVThumbnail'
import { isEligibleSavedCV } from '../utils/analysisSnapshot'
import { isSelectableOptimizationCV, savedCVDate, savedCVLanguage, unavailableSavedCV } from '../utils/savedCVDetails'

export default function SavedCVPicker({ workspaceId, initialId, onSelect, onClose, onCreate, onUpload, onCheckingChange, onUnavailable, optimization = false }) {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [revision, setRevision] = useState(0)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('modified')
  const [pendingId, setPendingId] = useState(initialId)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')
  const active = useRef(true)
  const confirmation = useRef(false)

  useEffect(() => {
    active.current = true
    let cancelled = false
    async function load() {
      try {
        const items = await cvRepository.list(workspaceId)
        if (!cancelled && active.current && isCVWorkspaceActive(workspaceId)) setRecords(items)
      } catch {
        if (!cancelled && active.current) setFailed(true)
      } finally {
        if (!cancelled && active.current) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
      active.current = false
    }
  }, [revision, workspaceId])

  const isEligible = optimization ? isSelectableOptimizationCV : isEligibleSavedCV
  const unavailable = optimization ? 'This saved CV is no longer available. Choose another CV or upload a document.' : unavailableSavedCV
  const eligible = useMemo(() => records.filter(isEligible), [records, isEligible])
  const visible = eligible.filter(record => (record.title || 'Untitled CV').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  if (optimization) {
    const modified = record => Date.parse(record.updatedAt ?? record.createdAt) || 0
    visible.sort(sort === 'name'
      ? (left, right) => (left.title || '').localeCompare(right.title || '')
      : (left, right) => modified(right) - modified(left))
  }
  const pending = eligible.find(record => record.id === pendingId)

  function reload() {
    setFailed(false)
    setLoading(true)
    setRevision(value => value + 1)
  }

  function close() {
    active.current = false
    onClose()
  }

  async function confirm() {
    if (!pending || confirmation.current) return
    confirmation.current = true
    setConfirming(true)
    onCheckingChange(true)
    setError('')
    try {
      const record = await cvRepository.get(workspaceId, pending.id)
      if (!active.current || !isCVWorkspaceActive(workspaceId)) return
      if (isEligible(record)) {
        onSelect(record)
        return
      }
      onUnavailable(pending.id)
      setError(unavailable)
      setPendingId(null)
      reload()
    } catch {
      if (active.current) setError('Could not open the saved CV. Please try again.')
    } finally {
      confirmation.current = false
      if (active.current) {
        setConfirming(false)
        onCheckingChange(false)
      }
    }
  }

  return (
    <CVDialog label="Select a CV" className="analyze-cv-picker-dialog" onClose={close}>
      <header className="analyze-cv-picker-header">
        <div><h2>Select a CV</h2><p>{optimization ? 'Choose one of your saved CVs to optimize.' : 'Choose one of your saved CVs to analyze.'}</p></div>
        <button type="button" className="analyze-cv-button analyze-cv-icon-button" aria-label="Close selection" onClick={close}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <label className="analyze-cv-field">
        <span>Search CVs</span>
        <input type="search" placeholder="Search by CV name" value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      {optimization && (
        <label className="analyze-cv-field">
          <span>Sort CVs</span>
          <select value={sort} onChange={event => setSort(event.target.value)}>
            <option value="modified">Last modified</option>
            <option value="name">Name</option>
          </select>
        </label>
      )}
      <p role="status">{loading ? 'Loading saved CVs…' : failed ? '' : `${eligible.length} ${optimization ? '' : 'completed '}${eligible.length === 1 ? 'CV' : 'CVs'} · ${visible.length} matching`}</p>
      {pending && !visible.includes(pending) && <p role="status">Selected CV hidden by search: <strong dir="auto">{pending.title || 'Untitled CV'}</strong></p>}
      <p className="analyze-cv-upload-error" role="alert">{error}</p>

      {failed ? (
        <div className="analyze-cv-picker-empty">
          <p role="alert">Could not load saved CVs.</p>
          <button type="button" className="analyze-cv-button" onClick={reload}>Retry</button>
        </div>
      ) : !loading && (eligible.length === 0 ? (
        <div className="analyze-cv-picker-empty">
          <h3>No CVs yet</h3>
          <p>{optimization ? 'Upload a document or save a CV in CV Builder to get started.' : 'Create and complete your first CV or upload an existing document to get started.'}</p>
          {!optimization && records.some(record => record.status === 'draft') && <p>Drafts are listed in My CVs. A completed CV is required for analysis.</p>}
          <div className="analyze-cv-selected-actions">
            {onCreate && <button type="button" className="analyze-cv-button" onClick={onCreate}>Create CV</button>}
            <button type="button" className="analyze-cv-button" onClick={onUpload}>Upload CV</button>
          </div>
        </div>
      ) : visible.length === 0 ? (
        <div className="analyze-cv-picker-empty">
          <h3>No matching CVs</h3>
          <p>Try searching with a different CV name.</p>
          <button type="button" className="analyze-cv-button" onClick={() => setQuery('')}>Clear Search</button>
        </div>
      ) : (
        <div className="analyze-cv-picker-grid" role="group" aria-label={optimization ? "Saved CVs" : "Completed CVs"}>
          {visible.map(record => (
            <button key={record.id} type="button" className="analyze-cv-card analyze-cv-picker-card"
              aria-pressed={pendingId === record.id} onClick={() => setPendingId(record.id)} disabled={confirming}>
              <CVThumbnail cv={record} />
              <strong dir="auto">{record.title || 'Untitled CV'}</strong>
              <span>Updated {savedCVDate(record)}</span>
              {optimization && <span>{record.template || 'Template unavailable'}{savedCVLanguage(record) && ` · ${savedCVLanguage(record)}`}</span>}
              <span className="analyze-cv-picker-badge">
                {pendingId === record.id && <Check size={15} aria-hidden="true" />} {record.status === 'draft' ? 'Draft' : 'Completed'}
              </span>
            </button>
          ))}
        </div>
      ))}
      <footer className="analyze-cv-picker-footer">
        <button type="button" className="analyze-cv-button" onClick={close}>Cancel</button>
        <button type="button" className="analyze-cv-button analyze-cv-picker-confirm" onClick={confirm}
          disabled={!pending || confirming || loading || failed}>Select CV</button>
      </footer>
    </CVDialog>
  )
}
