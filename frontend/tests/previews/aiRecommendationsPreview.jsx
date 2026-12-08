import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import AIRecommendations from '../../src/components/opportunity-hub/analysis/AIRecommendations.jsx'
import { createRecommendationPreviewCase, recommendationPreviewLabels } from '../fixtures/opportunity-analyzer/recommendationPreviewCases.js'
import '../../src/index.css'
import '../../src/styles/opportunity-analyzer.css'
import './opportunityAnalysisPreview.css'

export function Preview() {
  const params = new URLSearchParams(window.location.search)
  const initialScenario = params.get('case')
  const [scenario, setScenario] = useState(Object.hasOwn(recommendationPreviewLabels, initialScenario) ? initialScenario : 'multiple')
  const [theme, setTheme] = useState(params.get('theme') === 'dark' ? 'dark' : 'light')

  return (
    <main className="opportunity-analysis-preview" data-theme={theme}>
      <div className="opportunity-analyzer">
        <header className="opportunity-analyzer-hero">
          <div>
            <p>DEVELOPMENT PREVIEW · SYNTHETIC TEST DATA</p>
            <h1>AI Recommendations</h1>
            <p>Illustrative guidance derived from synthetic opportunity requirements.</p>
          </div>
        </header>
        <div className="opportunity-analyzer-card opportunity-analysis-preview-controls">
          <div className="opportunity-analyzer-field">
            <label htmlFor="recommendation-preview-case">Synthetic example</label>
            <select id="recommendation-preview-case" value={scenario} onChange={event => setScenario(event.target.value)}>
              {Object.entries(recommendationPreviewLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <div className="opportunity-analyzer-field">
            <label htmlFor="recommendation-preview-theme">Preview theme</label>
            <select id="recommendation-preview-theme" value={theme} onChange={event => setTheme(event.target.value)}>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>
        </div>
        <AIRecommendations key={scenario} {...createRecommendationPreviewCase(scenario)} />
      </div>
    </main>
  )
}

if (import.meta.env.DEV) createRoot(document.getElementById('root')).render(<Preview />)
