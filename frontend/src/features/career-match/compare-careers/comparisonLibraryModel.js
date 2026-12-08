import {compareCareers} from './careerComparisonEngine.js';
export function profileScope(profile={}) { return profile.email?.trim().toLowerCase() ? 'email:'+profile.email.trim().toLowerCase() : profile.username?.trim() ? 'username:'+profile.username.trim().toLowerCase() : 'guest'; }
export function restoreResult(result) {
 if(result?.schemaVersion!==1 || !Array.isArray(result.careers)) throw new TypeError('Invalid snapshot');
 const catalog=result.careers; const details=catalog.filter(c=>c.source!=='catalog-only').map(c=>({careerId:c.id,source:c.source,dimensions:Object.fromEntries(Object.entries(c.dimensions).map(([k,v])=>[k,v.value]))}));
 return compareCareers(result.careerIds,{catalog,details});
}
export function makeRecord(result,id,date) { const snapshot=restoreResult(result); return {id,date,name:snapshot.careers.map(c=>c.name).join(' vs '),saved:false,inHistory:true,result:snapshot}; }
export function decode(raw) { if(!raw)return []; const data=JSON.parse(raw); if(data.version!==1||!Array.isArray(data.records))throw new Error('Invalid library'); const ids=new Set(); return data.records.map(r=>{if(typeof r.id!=='string'||!r.id||ids.has(r.id)||typeof r.name!=='string'||!r.name.trim()||!Number.isFinite(Date.parse(r.date))||typeof r.saved!=='boolean'||typeof r.inHistory!=='boolean')throw new Error('Invalid record'); ids.add(r.id);return {...r,result:restoreResult(r.result)};}); }
export function updateRecords(records,id,action,name='') { return records.map(r=>r.id!==id?r:action==='save'?{...r,saved:true}:action==='unsave'?{...r,saved:false}:action==='delete'?{...r,inHistory:false}:action==='rename'&&name.trim()?{...r,name:name.trim().slice(0,160)}:r).filter(r=>r.saved||r.inHistory); }
export function clearHistory(records){return records.filter(r=>r.saved).map(r=>({...r,inHistory:false}));}
