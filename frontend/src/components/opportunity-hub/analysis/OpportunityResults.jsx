import { useId } from 'react'
import { buildResultsView } from '../../../services/opportunity-analyzer/resultsView.js'
import { getSectionCategoryLabel } from '../../../services/opportunity-analyzer/sectionRelevance.js'
import OpportunityOverview from './OpportunityOverview.jsx'
import RequirementsAnalysis from './RequirementsAnalysis.jsx'
import ProfileCompatibility from './ProfileCompatibility.jsx'
import GapEligibilityReview from './GapEligibilityReview.jsx'
import AIRecommendations from './AIRecommendations.jsx'
import ApplicationActionPlan from './ApplicationActionPlan.jsx'
import RiskCheck from './RiskCheck.jsx'
import '../../../styles/opportunity-analysis-sections.css'
import './opportunityResults.css'
function Sections({result,request,prefix}) {
 const s=result.sections
 const components={overview:<OpportunityOverview section={s.overview} category={result.category}/>,requirements:<RequirementsAnalysis section={s.requirements} category={result.category}/>,compatibility:<ProfileCompatibility section={s.compatibility} requirements={s.requirements} requestedSources={request.personalization.requestedSources}/>,skillGaps:<GapEligibilityReview kind="skillGaps" section={s.skillGaps} requirements={s.requirements}/>,eligibility:<GapEligibilityReview kind="eligibility" section={s.eligibility} requirements={s.requirements}/>,recommendations:<AIRecommendations section={s.recommendations} requirements={s.requirements}/>,actionPlan:<ApplicationActionPlan section={s.actionPlan} requirements={s.requirements} recommendations={s.recommendations} analysisId={result.analysisId}/>,risk:<RiskCheck section={s.risk} description={request.source.originalDescription} analysisId={result.analysisId}/>}
 return Object.keys(components).map(id=><div key={id} id={`${prefix}-${id}`} className="results-detail">{components[id]}</div>)
}
const labels = {available:'Available',partial:'Partial',not_requested:'Not requested',insufficient_information:'Insufficient information',unavailable:'Unavailable',failed:'Failed'}
export default function OpportunityResults({result,request,provider,capabilities,onAgain,onSave}) {
  const prefix = useId()
  const view = buildResultsView(result,request,provider,capabilities)
  if (view.status==='empty' || view.status==='invalid') return <div className="opportunity-analyzer"><section className="opportunity-analyzer-card" role="status"><h1>Analysis Results</h1><p>{view.status==='empty'?'No analysis results yet.':'Results could not be validated.'}</p></section></div>
  return <div id={`${prefix}-top`} className="opportunity-analyzer opportunity-results">
    <header className="opportunity-analyzer-hero"><div><p>OPPORTUNITY ANALYSIS</p><h1>Your Next Opportunity.</h1><p>Understand your results and prepare your next move.</p></div></header>
    <section className="opportunity-analyzer-card results-summary" aria-label="Analysis summary">
      <h2>Analysis Overview</h2><p>{getSectionCategoryLabel(view.result.category)} · {view.status==='completed'?'Completed':'Partial analysis'}</p>
      <div className="results-metrics"><div><strong>{view.requested}</strong><span>Requested sections</span></div><div><strong>{view.available}</strong><span>Available sections</span></div><div><strong>{view.partial}</strong><span>Partial sections</span></div><div><strong>Not assessed</strong><span>Profile compatibility</span></div></div>
      <p>Section availability is not a measure of suitability or opportunity safety.</p>
      {['warnings','limitations','missingInformation'].map(key=>view.result[key].length>0&&<div key={key}><h3>{key==='missingInformation'?'Missing information':key==='warnings'?'Warnings':'Limitations'}</h3><ul>{view.result[key].map((text,index)=><li key={index}>{text}</li>)}</ul></div>)}
    </section>
    <section className="opportunity-analyzer-card results-summary"><h2>Analysis Sections</h2><ul className="results-section-list">{view.sections.map(item=><li key={item.id}><a href={`#${prefix}-${item.id}`}>{item.label}</a><span>{labels[item.status]}</span></li>)}</ul></section>
    <Sections key={view.result.analysisId} result={view.result} request={request} prefix={prefix}/>
    <div className="opportunity-analyzer-card results-summary"><button type="button" disabled={!onAgain} onClick={onAgain}>New Analysis</button><button type="button" disabled={!onSave} onClick={onSave}>Save Analysis</button>{!onSave && <p>Saving requires a configured history store.</p>}<a href={`#${prefix}-top`}>Back to results summary</a></div>
  </div>
}
