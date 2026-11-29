import { useEffect, useMemo, useRef, useState } from 'react'
import { CircleAlert, CircleCheck, TrendingUp } from 'lucide-react'
import { findingTypes } from '../analysisScoreCatalog'
import { getFindingCounts } from '../analysisResultValidation'
import AnalysisDocumentSummary from './AnalysisDocumentSummary'
import ScoreBreakdown from './ScoreBreakdown'
import ScoreOverview from './ScoreOverview'
import DetailedFeedback from './feedback/DetailedFeedback'
import AIRecommendations from './recommendations/AIRecommendations'
import AnalysisActions from '../actions/AnalysisActions'
import SectionAnalysis from './sections/SectionAnalysis'

const findingIcons = [CircleCheck, TrendingUp, CircleAlert]

export default function AnalysisResults({ result, workspaceId, actions, onRecommendationDirty }) {
  const heading = useRef(null)
  const tabRefs = useRef({})
  const findingRefs = useRef(new Map())
  const [workingCopy, setWorkingCopy] = useState(null)
  const [activeFeedback, setActiveFeedback] = useState('strength')

  const [recommendationPriority, setRecommendationPriority] = useState('all')
  const [recommendationSection, setRecommendationSection] = useState('')
  const [sectionJump, setSectionJump] = useState(null)
  const [expandedFeedback, setExpandedFeedback] = useState(() => new Set())

  function toggleFeedback(findingId) {
    setExpandedFeedback(previous => {
      const next = new Set(previous)
      if (next.has(findingId)) next.delete(findingId)
      else next.add(findingId)
      return next
    })
  }

  function openFeedback(type, findingId, reveal = false) {
    if (reveal) setExpandedFeedback(previous => new Set(previous).add(findingId))
    setActiveFeedback(type)
    requestAnimationFrame(() => {
      const target = findingRefs.current.get(findingId) ?? tabRefs.current[type]
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    })
  }
  useEffect(() => {
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [])
  const counts = useMemo(() => getFindingCounts(result.findings), [result.findings])

  return (
    <div className="analysis-results">
      <header className="analysis-results-header">
        <div>
          <h1 ref={heading} tabIndex={-1}>CV Analysis Results</h1>
          <p>Understand your performance. Improve your potential.</p>
        </div>
      </header>
      {result.provenance === 'demo' && (
        <aside className="analysis-results-demo">
          <strong className="analyze-cv-demo-label">Demo / Simulated Analysis</strong>
          <p>These synthetic scores and findings do not evaluate the selected CV.</p>
        </aside>
      )}
      {result.status === 'partial' && <p className="analysis-results-notice" role="status">
        <strong>Partial Results.</strong> Some evaluations are unavailable. Use Analyze Again to return to setup and retry.
      </p>}
      <AnalysisDocumentSummary context={result.context} completedAt={result.completedAt} workspaceId={workspaceId} historical={actions.historical} simulated={actions.simulated} />
      <ScoreOverview overall={result.overall} />
      <section>
        <h2>Findings Summary</h2>
        <div className="analysis-findings-grid">
          {findingTypes.map(({ id, label }, index) => {
            const Icon = findingIcons[index]
            return (
              <article key={id} className="analysis-findings-card" data-kind={id}>
                <Icon size={20} aria-hidden="true" />
                <div>
                  <h3><button type="button" className="analysis-findings-jump" onClick={() => openFeedback(id)}
                    aria-label={'View ' + label + ' in Detailed Feedback'}>{label}</button></h3>
                  <p>{counts?.[id] ?? 'Count unavailable'}</p>
                </div>
              </article>
            )
          })}
        </div>
      </section>
      <ScoreBreakdown categories={result.categories} findings={result.findings?.records ?? []}
        activeFeedback={activeFeedback} onOpenFeedback={openFeedback} />
      <DetailedFeedback findings={result.findings} counts={counts} active={activeFeedback}
        onChange={setActiveFeedback} tabRefs={tabRefs} findingRefs={findingRefs}
        expanded={expandedFeedback} onToggle={toggleFeedback} />
      <SectionAnalysis sections={result.sections} findings={result.findings}
        onOpenFeedback={(type, id) => openFeedback(type, id, true)}
        recommendations={result.recommendations?.records}
        onOpenRecommendations={id => {
          setRecommendationSection(id)
          setRecommendationPriority('all')
          setSectionJump({ id })
        }} />
      <AIRecommendations result={result} workspaceId={workspaceId} sectionJump={sectionJump}
        priority={recommendationPriority} setPriority={setRecommendationPriority}
        section={recommendationSection} setSection={setRecommendationSection}
        openFeedback={openFeedback} onDirty={onRecommendationDirty}
        workingCopy={workingCopy} setWorkingCopy={setWorkingCopy} historical={actions.historical} onSaveSuggestion={actions.saveSuggestion} resolveApplication={actions.resolveApplication} />
      <section className="analyze-cv-card analysis-results-summary">
        <h2>AI Summary</h2>
        <p dir="auto">{result.summary ?? 'Summary unavailable.'}</p>
      </section>
      <AnalysisActions result={result} actions={actions} workingCopy={workingCopy} />
    </div>
  )
}
