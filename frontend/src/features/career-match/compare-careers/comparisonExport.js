import {DIMENSION_LABELS} from './comparisonResultsModel.js';
import {restoreResult} from './comparisonLibraryModel.js';
export function reportLines(snapshot) {
 const result=restoreResult(snapshot);
 const lines=['AI Career - Career Comparison',result.careers.map(c=>c.name).join(' vs '),'Catalog-only information is demonstrative. Missing data is not a score.','All dimensions included; original currencies and periods retained.'];
 for(const c of result.careers)lines.push('',c.name+' | '+c.category,'Source: '+c.source,c.description);
 for(const d of result.dimensions){lines.push('',DIMENSION_LABELS[d.key]);for(const cell of d.cells){lines.push(result.careers.find(c=>c.id===cell.careerId).name+':');if(cell.status!=='available')lines.push('Not available');else if(d.key==='salary')for(const r of cell.value)lines.push(`${r.country} | ${r.experience} | ${r.currency} ${r.min} - ${r.max} / ${r.period}`,`Source: ${r.source} | ${r.asOf.slice(0,10)}`);else if(Array.isArray(cell.value))lines.push(...cell.value.map(v=>'- '+v));else lines.push(cell.value);}if(d.common!==null){lines.push('Common: '+(d.common.join(', ')||'None in supplied lists'));for(const x of d.exclusive)lines.push(result.careers.find(c=>c.id===x.careerId).name+' exclusive: '+(x.items.join(', ')||'None in supplied lists'));}}
 return lines;
}
export function printComparison(snapshot) {
 const lines=reportLines(snapshot);
 const win=window.open('','_blank');if(!win)throw new Error('Allow pop-ups to export the comparison.');
 try{win.opener=null;const doc=win.document;doc.title='AI Career - Career Comparison';const style=doc.createElement('style');style.textContent='@page{size:A4;margin:18mm}body{font:12pt/1.5 system-ui,sans-serif;color:#111;background:white}h1{font-size:22pt}p{white-space:pre-wrap;overflow-wrap:anywhere;margin:4pt 0;orphans:2;widows:2}@media print{button{display:none}}';doc.head.append(style);const h=doc.createElement('h1');h.textContent=lines.shift();doc.body.append(h);const button=doc.createElement('button');button.textContent='Print / Save as PDF';button.onclick=()=>win.print();doc.body.append(button);for(const line of lines){const p=doc.createElement('p');p.textContent=line||' ';doc.body.append(p);}win.focus();win.print();}catch(error){win.close();throw error;}
}
