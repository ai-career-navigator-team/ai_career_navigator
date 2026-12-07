import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import ApplicationActionPlan from '../../src/components/opportunity-hub/analysis/ApplicationActionPlan.jsx'
import { createSectionPreviewCase, previewCaseLabels } from '../fixtures/opportunity-analyzer/sectionPreviewCases.js'
import { buildActionPlan } from '../../src/services/opportunity-analyzer/actionPlan.js'
import { buildRecommendations } from '../../src/services/opportunity-analyzer/recommendations.js'
import '../../src/index.css'
import '../../src/styles/opportunity-analyzer.css'
import './opportunityAnalysisPreview.css'
export function Preview(){
 const params=new URLSearchParams(window.location.search)
 const [scenario,setScenario]=useState(Object.hasOwn(previewCaseLabels,params.get('case'))?params.get('case'):'job')
 const [theme,setTheme]=useState(params.get('theme')==='dark'?'dark':'light')
 const {requirements}=createSectionPreviewCase(scenario)
 const items=['available','partial'].includes(requirements.status)?requirements.data.items:[]
 const recommendations={status:'available',data:buildRecommendations(items)}
 const section={sectionId:'actionPlan',status:requirements.status==='partial'?'partial':'available',data:buildActionPlan(items,recommendations.data),evidence:[],warnings:[],limitations:['Synthetic example. No personal assessment.']}
 return <main className="opportunity-analysis-preview" data-theme={theme}><div className="opportunity-analyzer"><header className="opportunity-analyzer-hero"><div><p>DEVELOPMENT PREVIEW · SYNTHETIC TEST DATA</p><h1>Application <span>Action Plan</span></h1></div></header><div className="opportunity-analyzer-card opportunity-analysis-preview-controls"><div className="opportunity-analyzer-field"><label htmlFor="plan-case">Example</label><select id="plan-case" value={scenario} onChange={e=>setScenario(e.target.value)}>{Object.entries(previewCaseLabels).map(([key,name])=><option key={key} value={key}>{name}</option>)}</select></div><div className="opportunity-analyzer-field"><label htmlFor="plan-theme">Theme</label><select id="plan-theme" value={theme} onChange={e=>setTheme(e.target.value)}><option value="light">Light</option><option value="dark">Dark</option></select></div></div><ApplicationActionPlan analysisId={scenario} section={section} requirements={requirements} recommendations={recommendations}/></div></main>
}
if(import.meta.env.DEV) createRoot(document.getElementById('root')).render(<Preview/> )
