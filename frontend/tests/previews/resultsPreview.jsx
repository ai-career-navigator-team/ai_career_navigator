import { createRoot } from 'react-dom/client'
import { buildUnassessedReview } from '../../src/services/opportunity-analyzer/gapEligibility.js'
import OpportunityResults from '../../src/components/opportunity-hub/analysis/OpportunityResults.jsx'
import { createTestAnalysisProvider } from '../fixtures/opportunity-analyzer/testProvider.js'
import { ANALYSIS_SECTION_REGISTRY } from '../../src/services/opportunity-analyzer/sections.js'
import '../../src/index.css'
import '../../src/styles/opportunity-analyzer.css'
import './opportunityAnalysisPreview.css'
export async function renderPreview(){
 const params=new URLSearchParams(location.search)
 const description='Synthetic development example. Applications are open. Advance payment.'
 const request={requestId:'results-preview',createdAt:new Date().toISOString(),category:null,outputLanguage:'en',requestedSections:params.get('case')==='complete'?['overview','requirements']:Object.keys(ANALYSIS_SECTION_REGISTRY),source:{originalDescription:description,normalizedDescription:description},metadata:{},personalization:{availabilityVerified:false,requestedSources:[],availableSources:[]}}
 const provider=createTestAnalysisProvider()
 const response=await provider.analyze(request)
 const result=params.get('case')==='empty'?null:response.result
 if(result && params.get('case')!=='complete') for(const id of ['skillGaps','eligibility']) {const section=result.sections[id];section.status='partial';section.data=buildUnassessedReview(id,result.sections.requirements.data.items)}
 if(result&&params.get('case')==='invalid') result.schemaVersion=99
 createRoot(document.getElementById('root')).render(<main className="opportunity-analysis-preview" data-theme={params.get('theme')==='dark'?'dark':'light'}><p>DEVELOPMENT PREVIEW · SYNTHETIC TEST DATA</p><OpportunityResults result={result} request={request} provider={provider} capabilities={provider.getCapabilities()}/></main>)
}
if(import.meta.env.DEV) void renderPreview()
