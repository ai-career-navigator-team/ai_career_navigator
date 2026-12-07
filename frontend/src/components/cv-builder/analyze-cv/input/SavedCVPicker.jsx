import { useLocale } from '../../../../lib/locale'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { CVDialog } from '../../my-cvs/CVManagementDialog'
import CVThumbnail from '../../my-cvs/CVThumbnail'
import { isEligibleSavedCV } from '../utils/analysisSnapshot'
import { savedCVDate, unavailableSavedCV } from '../utils/savedCVDetails'

export default function SavedCVPicker({ repository, initialId, onSelect, onClose, onCreate, onUpload, onCheckingChange, onUnavailable }) {
  const { t } = useLocale()
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [revision, setRevision] = useState(0)
  const [query, setQuery] = useState('')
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
        const items = await repository.list()
        if (!cancelled && active.current) setRecords(items)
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
  }, [revision, repository])

  const eligible = useMemo(() => records.filter(isEligibleSavedCV), [records])
  const visible = eligible.filter(record => (record.title || t('Untitled CV', '未命名简历')).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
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
      const record = await repository.get(pending.id)
      if (!active.current) return
      if (isEligibleSavedCV(record)) {
        onSelect(record)
        return
      }
      onUnavailable(pending.id)
      setError(unavailableSavedCV)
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
    <CVDialog label={t('Select a CV', '选择简历')} className="analyze-cv-picker-dialog" onClose={close}>
      <header className="analyze-cv-picker-header">
        <div><h2>{t('Select a CV', '选择简历')}</h2><p>{t('Choose one of your saved CVs to analyze.', '选择一份已保存的简历进行分析。')}</p></div>
        <button type="button" className="analyze-cv-button analyze-cv-icon-button" aria-label={t('Close selection', '关闭简历选择')} onClick={close}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <label className="analyze-cv-field">
        <span>{t('Search CVs', '搜索简历')}</span>
        <input type="search" placeholder={t('Search by CV name', '按简历名称搜索')} value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <p role="status">{loading ? 'Loading saved CVs…' : failed ? '' : `${eligible.length} saved ${eligible.length === 1 ? 'CV' : 'CVs'} · ${visible.length} matching`}</p>
      {pending && !visible.includes(pending) && <p role="status">{t('Selected CV hidden by search', '所选简历不在搜索结果中')} · <strong dir="auto">{pending.title || t('Untitled CV', '未命名简历')}</strong></p>}
      <p className="analyze-cv-upload-error" role="alert">{error}</p>

      {failed ? (
        <div className="analyze-cv-picker-empty">
          <p role="alert">{t('Could not load saved CVs.', '无法加载已保存的简历。')}</p>
          <button type="button" className="analyze-cv-button" onClick={reload}>{t('Retry', '重试')}</button>
        </div>
      ) : !loading && (eligible.length === 0 ? (
        <div className="analyze-cv-picker-empty">
          <h3>{t('No CVs yet', '暂无简历')}</h3>
          <p>{t('Create and complete your first CV or upload an existing document to get started.', '创建并完成第一份简历，或上传已有文档。')}</p>
          <div className="analyze-cv-selected-actions">
            <button type="button" className="analyze-cv-button" onClick={onCreate}>{t('Create CV', '创建简历')}</button>
            <button type="button" className="analyze-cv-button" onClick={onUpload}>{t('Upload CV', '上传简历')}</button>
          </div>
        </div>
      ) : visible.length === 0 ? (
        <div className="analyze-cv-picker-empty">
          <h3>{t('No matching CVs', '没有符合条件的简历')}</h3>
          <p>{t('Try searching with a different CV name.', '请尝试搜索其他简历名称。')}</p>
          <button type="button" className="analyze-cv-button" onClick={() => setQuery('')}>{t('Clear Search', '清除搜索')}</button>
        </div>
      ) : (
        <div className="analyze-cv-picker-grid" role="group" aria-label={t('Saved CVs', '已保存的简历')}>
          {visible.map(record => (
            <button key={record.id} type="button" className="analyze-cv-card analyze-cv-picker-card"
              aria-pressed={pendingId === record.id} onClick={() => setPendingId(record.id)} disabled={confirming}>
              <CVThumbnail cv={record} />
              <strong dir="auto">{record.title || t('Untitled CV', '未命名简历')}</strong>
              <span>Updated {savedCVDate(record)}</span>
              <span className="analyze-cv-picker-badge">
                {pendingId === record.id && <Check size={15} aria-hidden="true" />} {record.status === 'draft' ? 'Draft' : 'Completed'}
              </span>
            </button>
          ))}
        </div>
      ))}
      <footer className="analyze-cv-picker-footer">
        <button type="button" className="analyze-cv-button" onClick={close}>{t('Cancel', '取消')}</button>
        <button type="button" className="analyze-cv-button analyze-cv-picker-confirm" onClick={confirm}
          disabled={!pending || confirming || loading || failed}>{t('Select CV', '选择简历')}</button>
      </footer>
    </CVDialog>
  )
}
