import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ScanText } from 'lucide-react'
import { apiErrorText, useLocale } from '../../lib/locale'
import { useSession } from '../../session/session'
import useCVExitProtection from './create-cv/useCVExitProtection'
import AnalysisCategories from './analyze-cv/AnalysisCategories'
import AnalysisSettings from './analyze-cv/input/AnalysisSettings'
import CVSourcePicker from './analyze-cv/input/CVSourcePicker'
import AnalysisProgress from './analyze-cv/progress/AnalysisProgress'
import AnalysisResults from './analyze-cv/results/AnalysisResults'
import { AgainDialog } from './analyze-cv/actions/AnalysisActions'
import { printAnalysisReport } from './analyze-cv/actions/printAnalysisReport'
import SavedAnalysisLibrary from './analyze-cv/actions/SavedAnalysisLibrary'
import { resolveAnalyzedSavedCV } from './analyze-cv/utils/validateAnalysisSource'
import { validateAnalysisSettings } from './analyze-cv/utils/analysisSettingsValidation'
import { analysisEndpoint, analysisOptions, displayAnalysis, requestAnalysis } from './analyze-cv/analysisApi'
import '../../styles/analyze-cv.css'

const initialSettings = { jobTitle: '', industry: '', specialization: '', customIndustry: '',
  customSpecialization: '', careerLevel: '', targetMarket: '' }

export default function ScoredCVAnalysis({ repository, selected, onBack, onCreate, onCopy }) {
  const { t, locale } = useLocale()
  const { request, user } = useSession()
  const [selection, setSelection] = useState(null)
  const [sourceId, setSourceId] = useState(selected?.id)
  const [documentStatus, setDocumentStatus] = useState('missing')
  const [settings, setSettings] = useState(initialSettings)
  const [consent, setConsent] = useState(false)
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState(null)
  const [report, setReport] = useState(null)
  const [library, setLibrary] = useState(false)
  const [again, setAgain] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [printFailed, setPrintFailed] = useState(false)
  const changeSelection = useCallback(next => {
    setSelection(next)
    setConsent(false)
  }, [])
  const active = useRef(null)
  const sourceActions = useRef(null)
  const errors = validateAnalysisSettings(settings)
  const ready = documentStatus === 'valid' && !Object.keys(errors).length
  const canLeave = useCVExitProtection(dirty || Boolean(progress), false)

  useEffect(() => () => active.current?.abort(), [])
  const saved = useMemo(() => ({
    async listAnalyses() {
      const records = []
      let offset = 0
      do {
        const result = await request(analysisEndpoint + '?offset=' + offset)
        records.push(...result.reports.map(row => ({
          id: row.id, savedAt: row.created_at,
          report: displayAnalysis({ ...row, report: { overall: row.overall, settings: row.settings,
            source: { mode: row.resume_id ? 'saved_resume' : 'upload' } } }, null, t),
        })))
        offset = result.next_offset
      } while (offset != null)
      return { records }
    },
    removeAnalysis(_, id) {
      return request(analysisEndpoint + '/' + encodeURIComponent(id), { method: 'DELETE' })
    },
  }), [request, t])

  async function analyze() {
    if (!ready || active.current) return
    const controller = new AbortController()
    active.current = controller
    const options = analysisOptions(settings, locale, consent)
    setConsent(false)
    setError(null)
    setProgress({ id: crypto.randomUUID(), status: 'running', progress: null })
    try {
      if (selection.source === 'saved' && !(await resolveAnalyzedSavedCV(selection.record, repository)).record) {
        sourceActions.current?.invalidate()
        throw Object.assign(new Error(), { status: 409 })
      }
      if (!controller.signal.aborted) {
        const result = await requestAnalysis(request, selection, options, controller.signal)
        if (!controller.signal.aborted) setReport({ response: result, selection })
      }
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure)
    } finally {
      if (active.current === controller) {
        active.current = null
        setProgress(null)
      }
    }
  }

  function cancel() {
    active.current?.abort()
    active.current = null
    setProgress(null)
  }

  function showSetup() {
    if (!canLeave()) return
    setDirty(false)
    setReport(null)
    setLibrary(false)
    setError(null)
    setAgain(false)
  }

  async function openSaved(row) {
    try {
      const response = await request(analysisEndpoint + '/' + encodeURIComponent(row.id))
      setDirty(false)
      setReport({ response, selection: null })
      setLibrary(false)
    } catch (failure) {
      setError(failure)
    }
  }

  const display = report && displayAnalysis(report.response, report.selection, t)
  return <section className="analyze-cv">
    {display && !library && <div className="connected-tools">
      <button onClick={() => {
        try { printAnalysisReport(display, t, locale); setPrintFailed(false) }
        catch { setPrintFailed(true) }
      }}>{t('Print analysis report', '打印分析报告')}</button>
      {printFailed && <p role="alert">{t('The report could not be opened. Check whether your browser blocks pop-ups.', '无法打开报告。请检查浏览器是否屏蔽了弹出窗口。')}</p>}
    </div>}
    {error && <p role="alert">{error.status === 409 ? t('This résumé changed. Select the current saved version.', '简历已更新。请选择当前保存的版本。')
      : [413, 415, 422].includes(error.status) ? t('Choose a readable PDF or DOCX up to 5 MiB.', '请选择可读取的 PDF 或 DOCX，最大 5 MiB。') : apiErrorText(error, t)}</p>}
    {again && <AgainDialog canReuse={Boolean(report?.selection)} onClose={() => setAgain(false)} onChoose={kind => {
      if (!canLeave()) return
      if (kind !== 'same') { setSourceId(undefined); changeSelection(null) }
      showSetup()
      if (kind === 'updated') requestAnimationFrame(() => sourceActions.current?.selectSaved())
    }} />}
    {library ? <SavedAnalysisLibrary kind="analyses" repository={saved}
      onBack={() => { setError(null); setLibrary(false) }} onView={openSaved} onAgain={() => { setSourceId(undefined); changeSelection(null); showSetup() }} />
      : report ? <AnalysisResults key={report.response.id ?? 'preview'} result={display} workspaceId={user.id}
        onRecommendationDirty={setDirty} actions={{
          repository, historical: Boolean(report.response.id),
          back: () => { if (canLeave()) onBack() }, openAgain: () => setAgain(true),
          openLibrary: () => { if (canLeave()) { setDirty(false); setLibrary(true) } },
          ...(report.selection?.source === 'saved' && onCopy && { openCopy: async (title) => {
            const { record } = await resolveAnalyzedSavedCV(report.selection.record, repository)
            if (!record) throw new Error('source_changed')
            onCopy({ ...record, id: undefined, sourceResumeId: record.id, createdAt: undefined, title, status: 'draft' })
          } }),
          ...(!report.response.id && { saveAnalysis: async () => {
            const { resume_id, report: content, save_token } = report.response
            const response = await request(analysisEndpoint + '/save', { method: 'POST', body: { resume_id, report: content, save_token } })
            setReport({ ...report, response })
          } })
        }} />
      : <>
        <div hidden={Boolean(progress)}>
          <header className="analyze-cv-header">
            <div><h1>{t('Analyze CV', '分析简历')}</h1>
              <p>{t('Get a detailed review of your CV and find opportunities to improve it.', '全面检查简历，发现改进机会。')}</p></div>
            <button className="analyze-cv-button" type="button" onClick={() => setLibrary(true)}>{t('Saved Analyses', '已保存的分析')}</button>
          </header>
          <CVSourcePicker repository={repository} savedCVId={sourceId} selection={selection} onSelectionChange={changeSelection}
            onStatusChange={setDocumentStatus} onCreate={onCreate} sourceActions={sourceActions} />
          <AnalysisSettings settings={settings} errors={errors} onChange={changes => { setSettings(value => ({...value, ...changes})); setConsent(false) }} />
          <AnalysisCategories />
          <label className="analyze-cv-support"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} />{' '}
            {t('Allow AI to analyze redacted excerpts for this request. Local checks are available without consent.',
              '允许 AI 分析本次请求中的脱敏摘录。未授权时仍可进行本地检查。')}</label>
          <footer className="analyze-cv-actions">
            <button className="analyze-cv-button" type="button" onClick={onBack}><ArrowLeft size={18} />{t('Back to CV Builder', '返回简历制作')}</button>
            <button className="analyze-cv-button analyze-cv-primary" type="button" disabled={!ready} onClick={analyze}><ScanText size={18} />{t('Analyze My CV', '分析我的简历')}</button>
          </footer>
        </div>
        {progress && <AnalysisProgress state={progress} selection={selection} onCancel={cancel} />}
      </>}
  </section>
}
