import {
  ArrowLeft, ClipboardCheck, FileSearch, History, ListChecks, ScanSearch,
  ShieldAlert, Sparkles, Target, TextSearch, UserRoundCheck
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { createAnalysisEngine } from '../../services/opportunity-analyzer/engine.js'
import { getDefaultAnalysisProvider, getProviderCapabilities } from '../../services/opportunity-analyzer/provider.js'
import { isAnalysisActive } from '../../services/opportunity-analyzer/lifecycle.js'
import OpportunityResults from './analysis/OpportunityResults.jsx'
import AnalysisHistory from './analysis/AnalysisHistory.jsx'
import { ANALYZER_SECTIONS } from '../../services/opportunityAnalyzerConfiguration'
import OpportunityAnalyzerSetup from './OpportunityAnalyzerSetup'
import OpportunityHubLayout from './OpportunityHubLayout'
import '../../styles/opportunity-analyzer.css'

const plannedFeatures = [
  [FileSearch, ANALYZER_SECTIONS.overview, 'Understand the opportunity, organization, location and important details.'],
  [ListChecks, ANALYZER_SECTIONS.requirements, 'Identify required qualifications, experience, skills and languages.'],
  [UserRoundCheck, ANALYZER_SECTIONS.compatibility, 'Understand how the opportunity aligns with your professional profile.'],
  [Target, ANALYZER_SECTIONS.skillGaps, 'Discover skills and qualifications that may need improvement.'],
  [ClipboardCheck, ANALYZER_SECTIONS.eligibility, 'Understand mandatory requirements and eligibility conditions.'],
  [Sparkles, ANALYZER_SECTIONS.recommendations, 'Receive personalized guidance for improving your application.'],
  [TextSearch, ANALYZER_SECTIONS.actionPlan, 'Prepare documents, tasks and next steps for your application.'],
  [ShieldAlert, ANALYZER_SECTIONS.risk, 'Identify potential warning signs and information that requires further verification.']
]

export default function OpportunityAnalyzer({ provider = getDefaultAnalysisProvider(), availability = null, historyStore = null } = {}) {
  const engine = useRef(null)
  const [snapshot, setSnapshot] = useState(null)
  const state = snapshot?.provider === provider ? snapshot.state : { status: 'idle' }
  const [showHistory, setShowHistory] = useState(false)
  const [historyRevision, setHistoryRevision] = useState(0)
  const [saveMessage, setSaveMessage] = useState('')
  useEffect(() => {
    const instance = createAnalysisEngine({ provider })
    engine.current = instance
    const unsubscribe = instance.subscribe(state => setSnapshot({ provider, state }))
    return () => { unsubscribe(); instance.dispose(); engine.current = null }
  }, [provider])
  const capabilities = getProviderCapabilities(provider)
  const busy = isAnalysisActive(state.status)
  function saveAnalysis() {
    if (!historyStore || !state.result || !state.request) return
    if (!window.confirm('Save this analysis and its source text in this browser? It is not encrypted or synced.')) return
    try {
      historyStore.save({ title: state.request.metadata?.title || 'Saved opportunity', request: state.request, result: state.result }, true)
      setHistoryRevision(value => value + 1)
      setSaveMessage('Analysis saved.')
    } catch { setSaveMessage('Analysis could not be saved.') }
  }
  return (
    <OpportunityHubLayout title="Opportunity Analyzer">
      <div className="opportunity-analyzer">
        <Link className="opportunity-hub-destination-back" to="/job-finder">
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Job and Internship Hub
        </Link>

        <header className="opportunity-analyzer-hero">
          <div>
            <p>AI CAREER · OPPORTUNITY ANALYZER</p>
            <h1>Know Your Opportunity. <span>Make Your Next Move.</span></h1>
            <p>Understand requirements, discover your potential and make more informed career decisions.</p>
          </div>
          <ScanSearch size={108} strokeWidth={1.15} aria-hidden="true" />
        </header>

        <OpportunityAnalyzerSetup provider={provider} availability={availability} busy={busy}
          onAnalyze={draft => { setSaveMessage(''); void engine.current?.start(draft) }}
          onCancel={() => engine.current?.cancel()} />
        {busy && <p role="status">Analysis in progress…</p>}
        {state.error && <p role="status">{state.error.message}</p>}
        {state.result && state.request && <OpportunityResults result={state.result} request={state.request}
          provider={provider} capabilities={capabilities} onAgain={() => { engine.current?.reset(); setSaveMessage('') }}
          onSave={historyStore ? saveAnalysis : undefined} />}
        {saveMessage && <p role="status">{saveMessage}</p>}
        {historyStore && <><button type="button" onClick={() => setShowHistory(value => !value)}>{showHistory ? 'Hide saved analyses' : 'History & Saved Analyses'}</button>
          {showHistory && <AnalysisHistory key={historyRevision} store={historyStore} provider={provider} capabilities={capabilities} />}</>}

        <section className="opportunity-analyzer-features" aria-labelledby="analyzer-features-title">
          <h2 id="analyzer-features-title">What You Can Discover</h2>
          <p>Planned capabilities for future analysis.</p>
          <ul>
            {plannedFeatures.map(([Icon, title, detail]) => (
              <li key={title} className="opportunity-analyzer-card">
                <Icon size={22} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{detail}</p>
              </li>
            ))}
          </ul>
        </section>

        {!historyStore && <section className="opportunity-analyzer-card opportunity-analyzer-history" aria-labelledby="analyzer-history-title">
          <h2 id="analyzer-history-title"><History size={22} aria-hidden="true" /> Recent Analyses</h2>
          <div className="opportunity-analyzer-empty">
            <h3>Analysis history unavailable</h3>
            <p>Analysis history is not connected yet.</p>
          </div>
        </section>}
      </div>
    </OpportunityHubLayout>
  )
}
