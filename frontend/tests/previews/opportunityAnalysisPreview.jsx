import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import OpportunityOverview from '../../src/components/opportunity-hub/analysis/OpportunityOverview'
import RequirementsAnalysis from '../../src/components/opportunity-hub/analysis/RequirementsAnalysis'
import { createSectionPreviewCase, previewCaseLabels } from '../fixtures/opportunity-analyzer/sectionPreviewCases'
import '../../src/index.css'
import '../../src/styles/opportunity-analyzer.css'
import './opportunityAnalysisPreview.css'

export function Preview() {
  const params = new URLSearchParams(window.location.search)
  const initialCase = params.get('case')
  const [scenario, setScenario] = useState(Object.hasOwn(previewCaseLabels, initialCase) ? initialCase : 'job')
  const [theme, setTheme] = useState(params.get('theme') === 'dark' ? 'dark' : 'light')
  const fixture = createSectionPreviewCase(scenario)

  return (
    <main className="opportunity-analysis-preview" data-theme={theme}>
      <div className="opportunity-analyzer">
        <header className="opportunity-analyzer-hero">
          <div>
            <p>DEVELOPMENT PREVIEW · SYNTHETIC TEST DATA</p>
            <h1>Opportunity Information <span>&amp; Requirements</span></h1>
            <p>These examples demonstrate rendering and validation. They are synthetic and do not represent real opportunities.</p>
          </div>
        </header>
        <div className="opportunity-analyzer-card opportunity-analysis-preview-controls">
          <div className="opportunity-analyzer-field">
            <label htmlFor="analysis-preview-case">Synthetic example</label>
            <select id="analysis-preview-case" value={scenario} onChange={event => setScenario(event.target.value)}>
              {Object.entries(previewCaseLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </div>
          <div className="opportunity-analyzer-field">
            <label htmlFor="analysis-preview-theme">Preview theme</label>
            <select id="analysis-preview-theme" value={theme} onChange={event => setTheme(event.target.value)}>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>
        </div>
        <OpportunityOverview section={fixture.overview} category={fixture.category} />
        <RequirementsAnalysis section={fixture.requirements} category={fixture.category} />
        {fixture.additional?.map(section => (
          <RequirementsAnalysis key={section.status} section={section} category={fixture.category} />
        ))}
      </div>
    </main>
  )
}

if (import.meta.env.DEV) createRoot(document.getElementById('root')).render(<Preview />)
