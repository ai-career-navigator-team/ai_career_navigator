import { createRoot } from 'react-dom/client'
import RiskCheck from '../../src/components/opportunity-hub/analysis/RiskCheck.jsx'
import { buildRiskReview } from '../../src/services/opportunity-analyzer/riskReview.js'
import '../../src/index.css'
import '../../src/styles/opportunity-analyzer.css'
import './opportunityAnalysisPreview.css'
export function Preview(){
 const params=new URLSearchParams(location.search)
 const scenario=params.get('case')
 const description=scenario==='empty'?'Applications are open.':'Advance payment. Guaranteed job. Send your password. Pay immediately.'
 const review=buildRiskReview(description)
 const section={sectionId:'risk',status:scenario==='partial'?'partial':'available',...review,warnings:[],limitations:['Synthetic development example. No external verification.']}
 if(scenario==='invalid') section.data.scope='safe'
 return <main className="opportunity-analysis-preview" data-theme={params.get('theme')==='dark'?'dark':'light'}><RiskCheck section={section} description={description} analysisId={scenario}/></main>
}
if(import.meta.env.DEV) createRoot(document.getElementById('root')).render(<Preview/>);
