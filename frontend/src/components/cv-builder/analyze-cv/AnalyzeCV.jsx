import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, ChevronRight, ScanText } from 'lucide-react'
import { useUser } from '../../../context/UserContext'
import useCVExitProtection from '../create-cv/useCVExitProtection'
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

export default function AnalyzeCV({ savedCVId, onBack, onHome, onCreate }) {
  const heading = useRef(null)
  const demoButton = useRef(null)
  const sourceActions = useRef(null)
  const { cvWorkspace: workspaceId } = useUser()
  const { search } = useLocation()
  const showFeedbackFixtures = import.meta.env.DEV && new URLSearchParams(search).get('feedbackFixtures') === '1'
  const demoEnabled = import.meta.env.DEV && new URLSearchParams(search).get('analysisDemo') === '1'
  const showSectionFixtures = import.meta.env.DEV && new URLSearchParams(search).get('sectionFixtures') === '1'
  const showRecommendationFixtures = import.meta.env.DEV && new URLSearchParams(search).get('recommendationFixtures') === '1'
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
  const result = demoEnabled ? state.result : null
  const setupVisible = state.status === 'setup' || state.status === 'cancelled'
  const canLeave = useCVExitProtection(isAnalysisActive(state.status) || recommendationDirty, false,
    recommendationDirty ? 'Leave this analysis and discard your temporary suggestion changes?' :
      'Leave this analysis demonstration? Your progress will be lost.')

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
    <section className="analyze-cv" aria-label="Analyze CV">
      <header className="analyze-cv-header">
        <nav className="create-cv-breadcrumb" aria-label="Breadcrumb">
          <Link to="/" className="create-cv-breadcrumb-button">Home</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <button type="button" className="create-cv-breadcrumb-button" onClick={goHome}>CV Builder</button>
          <ChevronRight size={14} aria-hidden="true" />
          {result ? <>
            <button type="button" className="create-cv-breadcrumb-button" onClick={returnToSetup}>Analyze CV</button>
            <ChevronRight size={14} aria-hidden="true" /><span aria-current="page">Results</span>
          </> : <span aria-current="page">Analyze CV</span>}
        </nav>
        <div hidden={!setupVisible}>
          <h1 id="analyze-cv-title" ref={heading} tabIndex={-1}>Analyze CV</h1>
          <p>Discover your CV's strengths and unlock its full potential.</p>
        </div>
      </header>

      <div className="analyze-cv-setup" hidden={!setupVisible}>
        <CVSourcePicker savedCVId={savedCVId} onCreate={onCreate} onStatusChange={setDocumentStatus}
          selection={selection} onSelectionChange={setSelection} sourceActions={sourceActions} />
        <AnalysisSettings settings={settings} errors={settingsErrors} onChange={patch => setSettings(previous => ({ ...previous, ...patch }))} />
        <AnalysisCategories />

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
                  ...(showRecommendationFixtures ? recommendationScenarios : [])].map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            <button ref={demoButton} type="button" className="analyze-cv-button" onClick={start}
              disabled={readiness !== 'ready' || !workspaceId}>Run analysis demo</button>
            {state.status === 'cancelled' && <p role="status">Demo cancelled. Your CV and settings are preserved.</p>}
          </div>
        )}
      </div>
      {result && <AnalysisResults key={result.operationId} result={result} workspaceId={workspaceId} onAgain={returnToSetup}
        onRecommendationDirty={setRecommendationDirty} />}
      {demoEnabled && !setupVisible && !result && (
        <AnalysisProgress state={state} selection={selection} onCancel={() => {
          cancel()
          restoreSetupFocus()
        }} onBack={returnToSetup} onRetry={start} onRecover={recover} />
      )}
    </section>
  )
}
