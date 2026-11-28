import { useEffect, useRef } from 'react'
import { CircleAlert, CircleCheck, TrendingUp } from 'lucide-react'
import { findingTypes } from '../analysisScoreCatalog'
import { getFindingCounts } from '../analysisResultValidation'
import AnalysisDocumentSummary from './AnalysisDocumentSummary'
import ScoreBreakdown from './ScoreBreakdown'
import ScoreOverview from './ScoreOverview'

const findingIcons = [CircleCheck, TrendingUp, CircleAlert]

export default function AnalysisResults({ result, workspaceId, onAgain }) {
  const heading = useRef(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [])
  const counts = getFindingCounts(result.findings)

  return (
    <div className="analysis-results">
      <header className="analysis-results-header">
        <div>
          <h1 ref={heading} tabIndex={-1}>CV Analysis Results</h1>
          <p>Understand your performance. Improve your potential.</p>
        </div>
        <button type="button" className="analyze-cv-button" onClick={onAgain}>Analyze Again</button>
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
      <AnalysisDocumentSummary context={result.context} completedAt={result.completedAt} workspaceId={workspaceId} />
      <ScoreOverview overall={result.overall} />
      <section>
        <h2>Findings Summary</h2>
        <div className="analysis-findings-grid">
          {findingTypes.map(({ id, label }, index) => {
            const Icon = findingIcons[index]
            return (
              <article key={id} className="analysis-findings-card" data-kind={id}>
                <Icon size={20} aria-hidden="true" />
                <div><h3>{label}</h3><p>{counts?.[id] ?? 'Count unavailable'}</p></div>
              </article>
            )
          })}
        </div>
      </section>
      <ScoreBreakdown categories={result.categories} />
      <section className="analyze-cv-card analysis-results-summary">
        <h2>AI Summary</h2>
        <p dir="auto">{result.summary ?? 'Summary unavailable.'}</p>
      </section>
      <footer className="analysis-results-actions">
        <p>Saving analyses and improving CVs from results are coming later.</p>
        <button type="button" className="analyze-cv-button" disabled>Save Analysis</button>
        <button type="button" className="analyze-cv-button" disabled>Improve My CV</button>
      </footer>
    </div>
  )
}
