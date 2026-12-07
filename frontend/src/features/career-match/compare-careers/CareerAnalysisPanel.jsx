import {useRef,useState,useEffect} from 'react';
import {PRIORITIES,createAnalysisService} from './careerAnalysisModel.js';
const service=createAnalysisService();
export default function CareerAnalysisPanel({result}) {
 const [priority,setPriority]=useState('technicalSkills');
 const [analysis,setAnalysis]=useState(null);
 const [status,setStatus]=useState('idle');
 const revision=useRef(0);
 useEffect(()=>()=>{revision.current+=1;},[]);
 function reset(){revision.current+=1;setAnalysis(null);setStatus('idle');}
 async function generate(){const token=++revision.current;setStatus('loading');setAnalysis(null);try{const value=await service.generate(result,priority);if(token===revision.current){setAnalysis(value);setStatus('success');}}catch{if(token===revision.current)setStatus('error');}}
 return <section className="comparison-dimension career-analysis" aria-labelledby="career-analysis-title"><h4 id="career-analysis-title">AI Analysis &amp; Recommendations</h4><p>Local evidence-based preview. AI generation requires a connected backend.</p><div className="comparison-result-filters"><label>Career priority<select value={priority} onChange={e=>{reset();setPriority(e.target.value);}}>{Object.entries(PRIORITIES).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label></div><div className="comparison-result-heading"><button type="button" disabled={status==='loading'} onClick={generate}>{status==='success'?'Regenerate Analysis':'Generate Analysis'}</button>{status==='loading'&&<button type="button" onClick={reset}>Cancel Analysis</button>}</div>{status==='loading'&&<p role="status">Processing comparison…</p>}{status==='error'&&<p role="alert">Analysis could not be generated. Please try again.</p>}{analysis&&<div className="career-analysis-output" role="status"><h5>Comparison Summary</h5><p>{analysis.summary}</p><h5>Career Insights</h5><ul>{analysis.evidence.map(c=><li key={c.id}>{c.name}: {c.available?'Data available':'Data unavailable'} ({c.source})</li>)}</ul>{analysis.overlap.map(d=><p key={d.key}>{d.key==='technicalSkills'?'Common technical skills':'Common soft skills'}: {d.items.join(', ')||'None in supplied lists'}</p>)}<h5>Recommendation</h5><p>{analysis.recommendation}</p><small>Local analysis · No AI-generated ranking</small></div>}</section>;
}
