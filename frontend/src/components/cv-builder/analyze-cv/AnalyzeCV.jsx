import { useEffect, useEffectEvent, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, ChevronRight, ScanText } from 'lucide-react'
import { useNotifications } from '../../../context/useNotifications'
import { useUser } from '../../../context/UserContext'
import useCVExitProtection from '../create-cv/useCVExitProtection'
import CreateCV from '../create-cv/CreateCV'
import { isCVWorkspaceActive } from '../../../services/cvWorkspace'
import { cvRepository } from '../../../services/cvRepository'
import { isAuthoritativeAnalysis, notifyAnalysisCompleted, saveAnalysisAndNotify } from './actions/analysisNotifications'
import { analysisRepository } from './actions/analysisRepository'
import { prepareEditableCopy } from './actions/editableCopy'
import { AgainDialog } from './actions/AnalysisActions'
import SavedAnalysisLibrary from './actions/SavedAnalysisLibrary'
import { createAnalysisSnapshot, isEligibleSavedCV } from './utils/analysisSnapshot'
import { resolveAnalyzedSavedCV, resolveHistoricalSource, validateAnalysisSource } from './utils/validateAnalysisSource'
import AnalysisResults from './results/AnalysisResults'
import AnalysisProgress from './progress/AnalysisProgress'
import { isAnalysisActive } from './analysisReducer'
import useAnalysisLifecycle from './useAnalysisLifecycle'
import AnalysisCategories from './AnalysisCategories'
import AnalysisSettings from './input/AnalysisSettings'
import CVSourcePicker from './input/CVSourcePicker'
import { getAnalysisReadiness } from './utils/analysisReadiness'
import { validateAnalysisSettings } from './utils/analysisSettingsValidation'
import '../../../styles/analyze-cv.css'

const demoScenarios = import.meta.env.DEV ? [
  ['success', 'Successful demo'],
  ['queued', 'Extended queue'],
  ['indeterminate', 'Indeterminate progress'],
  ['stages', 'Stage-based progress'],
  ['processing', 'Processing failure'],
  ['unreadable', 'Unreadable document'],
  ['network', 'Network failure'],
  ['timeout', 'Timeout'],
  ['partial', 'Partial completion'],
  ['malformed', 'Malformed result'],
  ['late', 'Late response after cancellation or workspace revocation']
] : []

const sectionTestScenarios = import.meta.env.DEV ? [
  ['sections-optional', 'Missing and not applicable sections fixture'],
  ['sections-partial', 'Partial section coverage fixture'],
  ['sections-unavailable', 'Unavailable section analysis fixture'],
  ['sections-empty', 'Empty section analysis fixture'],
  ['sections-custom', 'Custom and multilingual sections fixture'],
  ['sections-invalid-score', 'Invalid section score fixture'],
  ['sections-duplicate', 'Duplicate section identifiers fixture'],
  ['sections-invalid-reference', 'Invalid section finding reference fixture'],
  ['sections-contradictory', 'Contradictory section states fixture']
] : []

const feedbackTestScenarios = import.meta.env.DEV ? [
  ['feedback-empty', 'Empty feedback fixture'],
  ['feedback-no-critical', 'No critical issues fixture'],
  ['feedback-unavailable', 'Unavailable feedback fixture'],
  ['feedback-malformed', 'Malformed findings fixture']
] : []

const recommendationScenarios = import.meta.env.DEV ? [
  ['recommendations-application', 'Isolated synthetic suggestion application'],
  ['recommendations-custom', 'Multilingual recommendations fixture'],
  ['recommendations-empty', 'Empty recommendations fixture'],
  ['recommendations-unavailable', 'Unavailable recommendations fixture'],
  ['recommendations-partial', 'Partial recommendations fixture'],
  ['recommendations-malformed', 'Malformed recommendations fixture'],
  ['recommendations-duplicate', 'Duplicate recommendations fixture'],
  ['recommendations-invalid-reference', 'Invalid recommendation reference fixture'],
  ['recommendations-invalid-priority', 'Invalid recommendation priority fixture']
] : []

const ignoreDirty = () => {}
const discard = 'Leave this analysis and discard your temporary suggestion changes?'
function AnalysisNavigationGuard({ active, dirty }) {
  useCVExitProtection(active || dirty, false, dirty ? discard : 'Leave this analysis demonstration? Your progress will be lost.')
  return null
}

export default function AnalyzeCV({ savedCVId, onBack, onHome, onCreate, profile, onCopySaved, initialReport, notificationView, onOptimize }) {
  const heading = useRef(null)
  const currentResults = useRef(null)
  const historicalResults = useRef(null)
  const activeResult = useRef(null)
  const { publish } = useNotifications()
  const demoButton = useRef(null)
  const sourceActions = useRef(null)
  const { cvWorkspace: workspaceId } = useUser()
  const { search } = useLocation()
  const showFeedbackFixtures = import.meta.env.DEV && new URLSearchParams(search).get('feedbackFixtures') === '1'
  const demoEnabled = import.meta.env.DEV && new URLSearchParams(search).get('analysisDemo') === '1'
  const showSectionFixtures = import.meta.env.DEV && new URLSearchParams(search).get('sectionFixtures') === '1'
  const showRecommendationFixtures = import.meta.env.DEV && new URLSearchParams(search).get('recommendationFixtures') === '1'
  const showActionFixtures = demoEnabled && new URLSearchParams(search).get('actionFixtures') === '1'
  const simulateCopyFailure = showActionFixtures && new URLSearchParams(search).get('actionCopyFailure') === '1'
  const [actionDemo, setActionDemo] = useState(null)
  const [library, setLibrary] = useState(null)
  const [historical, setHistorical] = useState(initialReport ?? null)
  const [editor, setEditor] = useState(null)
  const [again, setAgain] = useState(null)
  const [againError, setAgainError] = useState('')
  const [againBusy, setAgainBusy] = useState(false)
  const [editorNotice, setEditorNotice] = useState('')
  const pending = useRef(null)
  const libraryTrigger = useRef(null)
  const reportTrigger = useRef(null)
  const againTrigger = useRef(null)
  const [recommendationDirty, setRecommendationDirty] = useState(false)
  const [scenario, setScenario] = useState('success')
  const [selection, setSelection] = useState(null)
  const [documentStatus, setDocumentStatus] = useState(savedCVId ? 'pending' : 'missing')
  const [settings, setSettings] = useState({
    jobTitle: '', industry: '', specialization: '', customIndustry: '',
    customSpecialization: '', careerLevel: '', targetMarket: ''
  })

  const settingsErrors = validateAnalysisSettings(settings)
  const readiness = getAnalysisReadiness(documentStatus, settingsErrors)
  const { state, start, cancel, reset } = useAnalysisLifecycle({
    workspaceId, enabled: demoEnabled, readiness, selection, settings, scenario,
    onDocumentRejected: () => sourceActions.current?.invalidate()
  })
  const result = state.result?.provenance === 'live' || demoEnabled ? state.result : null
  const setupVisible = state.status === 'setup' || state.status === 'cancelled'
  const simulated = showActionFixtures && Boolean(actionDemo)
  const repository = simulated ? actionDemo.repository : analysisRepository
  const visibleHistory = Boolean(historical)
  const guard = useRef(null)

  useLayoutEffect(() => {
    activeResult.current = result
    return () => { activeResult.current = null }
  }, [result])

  function notificationScope(report) {
    return { workspaceId, authorize: isCVWorkspaceActive, publish,
      isCurrent: () => activeResult.current === report }
  }

  const publishCompletion = useEffectEvent(report => notifyAnalysisCompleted(report, notificationScope(report)))
  useEffect(() => {
    if (result && result.operationId === state.id) publishCompletion(result)
  }, [result, state.id, workspaceId])

  useImperativeHandle(notificationView, () => ({
    getCurrent(id) {
      return isAuthoritativeAnalysis(activeResult.current, id) ? activeResult.current : null
    },
    openCurrent(id) {
      if (!isCVWorkspaceActive(workspaceId) || !isAuthoritativeAnalysis(activeResult.current, id)) return false
      setLibrary(null)
      setHistorical(null)
      setEditor(null)
      requestAnimationFrame(() => currentResults.current?.querySelector('h1')?.focus())
      return true
    },
    openSaved(record) {
      setLibrary(null)
      setEditor(null)
      setHistorical(record)
      requestAnimationFrame(() => historicalResults.current?.querySelector('h1')?.focus())
    }
  }), [workspaceId])


  useEffect(() => {
    guard.current = {}
    const token = guard.current
    if (import.meta.env.DEV && showActionFixtures) {
      import('./development/actionDemo').then(({ createActionDemo }) => {
        if (guard.current === token && isCVWorkspaceActive(workspaceId)) setActionDemo(createActionDemo(isCVWorkspaceActive, simulateCopyFailure))
      })
    }
    return () => { guard.current = null; pending.current = null }
  }, [workspaceId, showActionFixtures, simulateCopyFailure])

  function canLeave() {
    return recommendationDirty ? window.confirm(discard) : !isAnalysisActive(state.status) ||
      window.confirm('Leave this analysis demonstration? Your progress will be lost.')
  }

  function goHome() {
    if (canLeave()) onHome()
  }

  function restoreSetupFocus() {
    requestAnimationFrame(() => {
      const target = demoButton.current?.disabled ? heading.current : demoButton.current
      target?.focus()
    })
  }

  function returnToSetup() {
    if (result && !canLeave()) return
    setRecommendationDirty(false)
    reset()
    restoreSetupFocus()
  }

  function openLibrary(kind, trigger) {
    if (!library && !historical) libraryTrigger.current = trigger
    setHistorical(null)
    setLibrary(kind)
  }

  function closeLibrary() {
    setLibrary(null)
    setHistorical(null)
    requestAnimationFrame(() => libraryTrigger.current?.focus())
  }

  function openAgain(report, trigger) {
    againTrigger.current = trigger
    setAgain(report)
    setAgainError('')
  }

  function closeAgain() {
    if (pending.current) return
    setAgain(null)
    requestAnimationFrame(() => againTrigger.current?.focus())
  }

  async function chooseAgain(mode) {
    if (pending.current || !again || !isCVWorkspaceActive(workspaceId)) return
    const report = again
    const token = {}
    pending.current = token
    setAgainBusy(true)
    setAgainError('')
    const document = report.context.document
    const original = report.context.selection
    let selected = null
    try {
      if (mode === 'same') {
        if (original && !(await validateAnalysisSource(original, workspaceId))) selected = original
        else if (!original && report.provenance === 'live') {
          const record = await resolveHistoricalSource(document, workspaceId)
          if (record) selected = { source: 'saved', record }
        }
        if (!selected) throw new Error()
      } else if (mode === 'updated' && document.source === 'saved' && (original || report.provenance === 'live')) {
        const record = await cvRepository.get(workspaceId, document.id)
        if (isEligibleSavedCV(record)) selected = { source: 'saved', record }
      }
      if (pending.current !== token || !isCVWorkspaceActive(workspaceId) || !canLeave()) return
      if (selected) sourceActions.current?.reset(selected)
      else sourceActions.current?.reset(null)
      setSettings(report.context.settings)
      setAgain(null)
      setHistorical(null)
      setLibrary(null)
      setRecommendationDirty(false)
      reset()
      restoreSetupFocus()
      if (!selected && mode !== 'same') requestAnimationFrame(() => sourceActions.current?.selectSaved())
    } catch {
      if (pending.current === token) setAgainError('The analyzed document is no longer available. Choose an updated or different CV.')
    } finally {
      if (pending.current === token) { pending.current = null; setAgainBusy(false) }
    }
  }

  function actionsFor(report, isHistory = false) {
    const fixture = simulated && report.provenance === 'demo' ? report.context.syntheticApplication : null
    const live = report.provenance === 'live'
    const source = fixture?.source
    const copyDocument = source ? { source: 'saved', name: source.title, id: source.id, revision: source.updatedAt } : report.context.document
    const saveAllowed = !isHistory && (live || simulated && report.provenance === 'demo')
    // Simulated history uses a synthetic document label, never real source identifiers.
    const storedReport = live ? report : { ...report, context: { ...report.context, document: {
      source: 'upload', name: 'Synthetic analysis report', format: 'pdf'
    } } }
    async function resolveApplication() {
      if (fixture) return fixture
      if (!live || isHistory || copyDocument.source !== 'saved' || !copyDocument.revision) return null
      const { record } = await resolveAnalyzedSavedCV(report.context.selection?.record, workspaceId)
      return record ? { source: record, snapshot: createAnalysisSnapshot(record) } : null
    }
    return {
      resolveApplication: live && !isHistory && copyDocument.source === 'saved' ? resolveApplication : undefined,
      openOptimization: live && onOptimize && copyDocument.source === 'saved' && copyDocument.revision
        ? async () => {
          const token = guard.current
          const record = await cvRepository.get(workspaceId, copyDocument.id)
          if (!token || guard.current !== token || !isCVWorkspaceActive(workspaceId) ||
              !isEligibleSavedCV(record) || (record.updatedAt ?? record.createdAt) !== copyDocument.revision) {
            throw new Error('Source revision unavailable.')
          }
          if (canLeave()) onOptimize(record)
        } : undefined,
      historical: isHistory, simulated: !live && simulated, copyDocument,
      back: () => { if (canLeave()) onBack() }, openAgain, openLibrary,
      saveAnalysis: saveAllowed ? () => live
        ? saveAnalysisAndNotify(analysisRepository, storedReport, notificationScope(report))
        : repository.saveAnalysis(workspaceId, storedReport) : undefined,
      saveSuggestion: saveAllowed ? (id, edited) => repository.saveSuggestion(workspaceId, storedReport, id, edited) : undefined,
      openCopy: !isHistory && (source || live && copyDocument.source === 'saved' && copyDocument.revision) ? async (title, workingCopy) => {
        const token = guard.current
        const resolved = await resolveApplication()
        if (!token || guard.current !== token || !isCVWorkspaceActive(workspaceId)) throw new Error()
        const document = prepareEditableCopy({
          result: { ...report, context: { ...report.context, document: copyDocument } }, source: resolved?.source,
          snapshot: resolved?.snapshot, workingCopy, title, workspaceId,
          authorized: isCVWorkspaceActive, simulated: Boolean(source)
        })
        if (!document) throw new Error()
        setEditorNotice('')
        setEditor({ document, sourceId: copyDocument.id, revision: copyDocument.revision, demo: Boolean(source) })
        requestAnimationFrame(() => {
          window.scrollTo(0, 0)
          window.document.querySelector('.create-cv-breadcrumb-button')?.focus({ preventScroll: true })
        })
      } : undefined
    }
  }

  function closeEditor() {
    setEditor(null)
    requestAnimationFrame(() => document.querySelector('.analysis-next .analysis-use-suggestion')?.focus())
  }

  async function saveCopy(record) {
    if (!editor || record.id !== editor.document.id || !isCVWorkspaceActive(workspaceId)) throw new Error()
    if (editor.demo) {
      await actionDemo.saveCopy(workspaceId, record)
      setEditorNotice('Simulated copy saved in memory.')
    } else {
      const token = guard.current
      const saved = await cvRepository.saveAnalysisCopy(workspaceId, editor.sourceId, editor.revision, record)
      if (!token || guard.current !== token || !isCVWorkspaceActive(workspaceId)) return
      onCopySaved(saved)
      setEditorNotice('Editable copy saved in My CVs.')
    }
    closeEditor()
  }

  function recover(action) {
    reset()
    if (action === 'Upload Another CV') sourceActions.current?.browse()
    else sourceActions.current?.selectSaved()
  }


  useEffect(() => {
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [])

  return (
    <>
    {editor ? <div>
      {editor.demo && <p className="analysis-results-notice">Simulated editor · Saves stay in memory.</p>}
      <CreateCV key={editor.document.id} newDocument={editor.document} protectSourceChanges={recommendationDirty} profile={profile} onBack={closeEditor} onSave={saveCopy} />
    </div> : <AnalysisNavigationGuard active={isAnalysisActive(state.status)} dirty={recommendationDirty} />}
    <section hidden={Boolean(editor)} className="analyze-cv" aria-label="Analyze CV">
      <header className="analyze-cv-header">
        <nav className="create-cv-breadcrumb" aria-label="Breadcrumb">
          <Link to="/" className="create-cv-breadcrumb-button">Home</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <button type="button" className="create-cv-breadcrumb-button" onClick={goHome}>CV Builder</button>
          <ChevronRight size={14} aria-hidden="true" />
          {library || visibleHistory ? <>
            <button type="button" className="create-cv-breadcrumb-button" onClick={closeLibrary}>Analyze CV</button>
            <ChevronRight size={14} aria-hidden="true" /><span aria-current="page">{visibleHistory ? 'Saved Results' : library === 'suggestions' ? 'Saved Suggestions' : 'Saved Analyses'}</span>
          </> : result ? <>
            <button type="button" className="create-cv-breadcrumb-button" onClick={returnToSetup}>Analyze CV</button>
            <ChevronRight size={14} aria-hidden="true" /><span aria-current="page">Results</span>
          </> : <span aria-current="page">Analyze CV</span>}
        </nav>
        <div hidden={!setupVisible || Boolean(library || historical)}>
          <h1 id="analyze-cv-title" ref={heading} tabIndex={-1}>Analyze CV</h1>
          <p>Discover your CV's strengths and unlock its full potential.</p>
        </div>
      </header>

      <div className="analyze-cv-setup" hidden={!setupVisible || Boolean(library || historical)}>
        <CVSourcePicker savedCVId={savedCVId} onCreate={onCreate} onStatusChange={setDocumentStatus}
          selection={selection} onSelectionChange={setSelection} sourceActions={sourceActions} />
        <AnalysisSettings settings={settings} errors={settingsErrors} onChange={patch => setSettings(previous => ({ ...previous, ...patch }))} />
        <AnalysisCategories />
        <div className="analysis-action-buttons">
          <button className="analyze-cv-button" type="button" onClick={event => openLibrary('analyses', event.currentTarget)}>Saved Analyses</button>
          <button className="analyze-cv-button" type="button" onClick={event => openLibrary('suggestions', event.currentTarget)}>Saved Suggestions</button>
        </div>

        <footer className="analyze-cv-actions" data-analysis-readiness={readiness}>
          <button type="button" className="analyze-cv-button" onClick={onBack}>
            <ArrowLeft size={18} aria-hidden="true" /> Back to CV Builder
          </button>
          <button type="button" className="analyze-cv-button analyze-cv-primary" disabled>
            <ScanText size={18} aria-hidden="true" /> Analyze My CV
          </button>
        </footer>
        {demoEnabled && (
          <div className="analyze-cv-card analyze-cv-demo-controls">
            <strong className="analyze-cv-demo-label">Demo / Simulated Analysis</strong>
            <p>Development only. Runs synthetic processing steps without analyzing or transmitting your CV.</p>
            <label className="analyze-cv-field">
              <span>Demo scenario</span>
              <select value={scenario} onChange={event => setScenario(event.target.value)}>
                {[...demoScenarios, ...(showFeedbackFixtures ? feedbackTestScenarios : []),
                  ...(showSectionFixtures ? sectionTestScenarios : []),
                  ...(showRecommendationFixtures || showActionFixtures ? recommendationScenarios : [])].map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <button ref={demoButton} type="button" className="analyze-cv-button" onClick={start}
              disabled={readiness !== 'ready' || !workspaceId}>Run analysis demo</button>
            {state.status === 'cancelled' && <p role="status">Demo cancelled. Your CV and settings are preserved.</p>}
          </div>
        )}
      </div>
      {result && <div ref={currentResults} hidden={Boolean(library || historical)}>
        <p role="status">{editorNotice}</p>
        <AnalysisResults key={result.operationId} result={result} workspaceId={workspaceId} actions={actionsFor(result)}
          onRecommendationDirty={setRecommendationDirty} />
      </div>}
      {library && <div hidden={visibleHistory}><SavedAnalysisLibrary key={library} kind={library} repository={repository} workspaceId={workspaceId} simulated={simulated}
        onBack={closeLibrary} onAgain={openAgain} onView={(row, trigger) => {
          reportTrigger.current = trigger
          setHistorical(row)
        }} /></div>}
      {visibleHistory && <div ref={historicalResults}>
        <button className="analyze-cv-button" type="button" onClick={() => {
          setHistorical(null)
          setLibrary('analyses')
          requestAnimationFrame(() => reportTrigger.current?.focus())
        }}>Back to Saved Analyses</button>
        <p className="analysis-results-notice">Saved report · Read-only</p>
        <AnalysisResults key={historical.id} result={historical.report} workspaceId={workspaceId}
          actions={actionsFor(historical.report, true)} onRecommendationDirty={ignoreDirty} />
      </div>}
      {again && <AgainDialog onClose={closeAgain} onChoose={chooseAgain} busy={againBusy} error={againError}
        canReuse={Boolean(again.context.selection || again.provenance === 'live' && again.context.document.revision)} />}
      {demoEnabled && !setupVisible && !result && (
        <AnalysisProgress state={state} selection={selection} onCancel={() => {
          cancel()
          restoreSetupFocus()
        }} onBack={returnToSetup} onRetry={start} onRecover={recover} />
      )}
    </section>
    </>
  )
}
