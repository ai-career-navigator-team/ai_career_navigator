import { useEffect, useRef } from 'react'
import { careerDetails } from './exploreDetails.js'
const labels={technicalSkills:'Technical Skills',softSkills:'Soft Skills',salary:'Salary',education:'Education',certifications:'Certifications',experience:'Experience',marketDemand:'Market Demand',careerGrowth:'Career Growth',responsibilities:'Responsibilities',dailyActivities:'Daily Activities',advantages:'Advantages',disadvantages:'Disadvantages'}
export default function CareerDetails({career,related,onSelect,onBack}){
 const heading=useRef(null)
 useEffect(()=>{heading.current?.focus()},[career.id])
 const details=careerDetails(career)
 return <section className="explore-workspace explore-detail" aria-label="Career details"><button type="button" onClick={onBack}>Back to catalog</button><h2 tabIndex={-1} ref={heading}>{career.name}</h2><p>{career.category}</p><p>{career.description}</p><p>Demonstration catalog. Detailed information requires a verified data provider.</p><h3>Career keywords</h3><ul className="explore-keywords">{career.keywords.map(k=><li key={k}>{k}</li>)}</ul><div className="explore-detail-grid">{Object.entries(labels).map(([key,label])=><section key={key}><h3>{label}</h3>{details.dimensions[key].status==='unavailable'?<p>Not available yet</p>:<p>Verified details will appear here.</p>}</section>)}</div><h3>Related Careers</h3><p>Based on the same career category.</p><div className="explore-actions">{related.map(c=><button type="button" key={c.id} onClick={()=>onSelect(c)}>{c.name}</button>)}{!related.length&&<p>No related careers in this catalog.</p>}</div></section>
}
