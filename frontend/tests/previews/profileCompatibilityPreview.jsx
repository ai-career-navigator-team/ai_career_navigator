import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import ProfileCompatibility from '../../src/components/opportunity-hub/analysis/ProfileCompatibility'
import { calculateCompatibility } from '../../src/services/opportunity-analyzer/compatibility.js'
import '../../src/index.css'
import '../../src/styles/opportunity-analyzer.css'
import './opportunityAnalysisPreview.css'
const cases = ['strong','moderate','mismatch','partial','no-consent','unavailable','revoked','conflict','invalid']
function fixture(scenario) {
  const descriptions = ['SQL experience','Relevant education','Communication skills','English proficiency']
  const categories = ['technical','education','soft','language']
  const items = descriptions.map((description,index) => ({ id: `r${index}`, description, category: categories[index], importance: index < 2 ? 'required' : 'preferred', provenance: 'explicit_source', certainty: 'explicit', evidenceRefs: [index] }))
  const requirements = { status:'available', data:{schemaVersion:1,items}, evidence: descriptions.map(text => ({type:'description',certainty:'explicit',text})) }
  const evidence = descriptions.map(text => ({type:'authorized_profile',sourceId:'skills',certainty:'explicit',text:`Synthetic profile statement: ${text}`}))
  const requestedSources = scenario === 'no-consent' ? [] : ['skills']
  const trustedSources = {skills:{authorized:true,available:scenario !== 'unavailable',verified:true,revoked:scenario === 'revoked'}}
  const blocked = ['no-consent','unavailable','revoked'].includes(scenario)
  const trustedEvidence = blocked ? [] : evidence.map(entry => ({...entry,authorized:true,available:true}))
  const statuses = scenario === 'partial' ? ['matched','unknown','unknown','unknown'] : scenario === 'conflict' ? ['unknown','matched','matched','matched'] : scenario === 'mismatch' ? ['not_matched','not_matched','matched','matched'] : scenario === 'moderate' ? ['matched','partial_match','not_matched','matched'] : ['matched','matched','matched','matched']
  const comparisons = items.map((item,index) => ({requirementId:item.id,status:statuses[index],explanation:statuses[index] === 'unknown' ? 'Insufficient or conflicting synthetic evidence.' : 'Illustrative comparison only.',profileEvidenceRefs:statuses[index] === 'unknown' ? [] : [index]}))
  const data = {schemaVersion:1,comparisons,summary:calculateCompatibility(items,comparisons)}
  if (scenario === 'invalid') data.summary.score = 101
  return {requirements,requestedSources,trustedSources,trustedEvidence,section:{sectionId:'compatibility',status:blocked?'insufficient_information':['partial','conflict'].includes(scenario)?'partial':'available',data:blocked?null:data,evidence:blocked?[]:evidence,warnings:[],limitations:[]}}
}
export function Preview(){const params=new URLSearchParams(window.location.search);const [scenario,setScenario]=useState(cases.includes(params.get('case'))?params.get('case'):'strong');const [theme,setTheme]=useState(params.get('theme')==='dark'?'dark':'light');return <main className="opportunity-analysis-preview" data-theme={theme}><div className="opportunity-analyzer"><header className="opportunity-analyzer-hero"><div><p>DEVELOPMENT PREVIEW · SYNTHETIC TEST DATA</p><h1>Profile Compatibility</h1><p>Illustrative comparisons only. No personal records accessed.</p></div></header><div className="opportunity-analyzer-card opportunity-analysis-preview-controls"><label>Scenario<select value={scenario} onChange={e=>setScenario(e.target.value)}>{cases.map(value=><option key={value}>{value}</option>)}</select></label><label>Theme<select value={theme} onChange={e=>setTheme(e.target.value)}><option>light</option><option>dark</option></select></label></div><ProfileCompatibility key={scenario} {...fixture(scenario)}/></div></main>}
if(import.meta.env.DEV) createRoot(document.getElementById('root')).render(<Preview />)
