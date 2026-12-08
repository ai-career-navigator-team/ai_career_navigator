import { useState } from 'react'
import AnalysisSection from './AnalysisSection.jsx'
import { validateRiskReview } from '../../../services/opportunity-analyzer/riskReview.js'
import './riskCheck.css'
const categories={financial:'Financial risks',scam_indicators:'Scam indicators',privacy:'Data & privacy',application:'Application risks'}
const concerns={review:'Review',heightened:'Heightened review'}
const actions={verify_fees:'Verify fees through official channels before paying.',verify_claims:'Verify promises independently with the organization.',protect_credentials:'Never share passwords or bank PINs.',pause_and_verify:'Pause before paying and independently verify the request.'}
function Review({data,evidence}) {
 const [query,setQuery]=useState('')
 const [category,setCategory]=useState('all')
 const [concern,setConcern]=useState('all')
 const items=data.items.filter(i=>(category==='all'||i.category===category)&&(concern==='all'||i.concern===concern)&&[categories[i.category],concerns[i.concern],actions[i.action],evidence[i.evidenceRef].text].join(' ').toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>Number(b.concern==='heightened')-Number(a.concern==='heightened'))
 return <div className="risk-review"><p>Limited English phrase review. Context and negation are not assessed. Mentions are not confirmed risks; no mentions does not mean safe.</p>
 <div className="risk-counts"><strong>{data.items.length} matched indicators</strong><strong>{data.items.filter(i=>i.concern==='heightened').length} heightened review</strong></div>
 <div className="risk-filters"><label>Search indicators<input value={query} onChange={e=>setQuery(e.target.value)}/></label><label>Category<select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">All categories</option>{Object.entries(categories).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><label>Concern<select value={concern} onChange={e=>setConcern(e.target.value)}><option value="all">All levels</option>{Object.entries(concerns).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><button type="button" onClick={()=>{setQuery('');setCategory('all');setConcern('all')}}>Clear filters</button></div>
 <p role="status">{items.length} indicators shown</p>{!items.length&&<p>{data.items.length?'No indicators match these filters.':'No supported phrases detected. Independently verify the opportunity.'}</p>}
 {items.map(i=><article className="risk-item" key={i.id}><h3>{categories[i.category]}</h3><strong>{concerns[i.concern]}</strong><p>Source wording: <q>{evidence[i.evidenceRef].text}</q></p><p>{actions[i.action]}</p></article>)}
 <h3>Safety recommendations</h3><p>Check the official organization website, application process, fees and contact details independently. Do not share credentials.</p></div>
}
export default function RiskCheck({section,description,analysisId}) {
 const active=['available','partial'].includes(section?.status)
 const supported=section?.sectionId==='risk'&&(!active||validateRiskReview(section.data,section.evidence,description))
 return <AnalysisSection title="Risk Check" section={section} supported={supported}>{active&&supported&&<Review key={analysisId} data={section.data} evidence={section.evidence}/>}</AnalysisSection>
}
