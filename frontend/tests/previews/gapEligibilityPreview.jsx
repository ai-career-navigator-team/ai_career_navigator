import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import GapEligibilityReview from '../../src/components/opportunity-hub/analysis/GapEligibilityReview.jsx'
import { createSectionPreviewCase, previewCaseLabels } from '../fixtures/opportunity-analyzer/sectionPreviewCases.js'
import { buildUnassessedReview } from '../../src/services/opportunity-analyzer/gapEligibility.js'
import '../../src/index.css'
import '../../src/styles/opportunity-analyzer.css'
import './opportunityAnalysisPreview.css'

export function Preview() {
  const params = new URLSearchParams(window.location.search)
  const [scenario,setScenario] = useState(Object.hasOwn(previewCaseLabels,params.get('case')) ? params.get('case') : 'job')
  const [theme,setTheme] = useState(params.get('theme') === 'dark' ? 'dark' : 'light')
  const {requirements} = createSectionPreviewCase(scenario)
  function review(kind) {
    const section = {sectionId:kind,status:'insufficient_information',data:null,evidence:[],warnings:[],limitations:['No authorized profile information in this synthetic example.']}
    if (['available','partial'].includes(requirements.status)) {
      try { section.data = buildUnassessedReview(kind,requirements.data.items); section.status = 'partial' } catch { section.status = 'failed' }
    }
    return section
  }
  return <main className="opportunity-analysis-preview" data-theme={theme}><div className="opportunity-analyzer">
    <header className="opportunity-analyzer-hero"><div><p>DEVELOPMENT PREVIEW · SYNTHETIC TEST DATA</p><h1>Skill Gap <span>&amp; Eligibility</span></h1><p>Explore identified criteria without making personal eligibility conclusions.</p></div></header>
    <div className="opportunity-analyzer-card opportunity-analysis-preview-controls">
      <div className="opportunity-analyzer-field"><label htmlFor="gap-case">Synthetic example</label><select id="gap-case" value={scenario} onChange={e=>setScenario(e.target.value)}>{Object.entries(previewCaseLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></div>
      <div className="opportunity-analyzer-field"><label htmlFor="gap-theme">Theme</label><select id="gap-theme" value={theme} onChange={e=>setTheme(e.target.value)}><option value="light">Light</option><option value="dark">Dark</option></select></div>
    </div>
    {['skillGaps','eligibility'].map(kind=><GapEligibilityReview key={kind} kind={kind} section={review(kind)} requirements={requirements}/>)}
  </div></main>
}
if (import.meta.env.DEV) createRoot(document.getElementById('root')).render(<Preview />)
