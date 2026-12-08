export const APPLICATION_STAGES = Object.freeze(['Preparing','Applied','Interview','Offer','Rejected','Withdrawn'])
export function summarizeApplications(items) {
  const groups = Object.fromEntries(APPLICATION_STAGES.map(stage => [stage, items.filter(item => item.status === stage)]))
  return {groups,total:APPLICATION_STAGES.reduce((n,stage)=>n+groups[stage].length,0),inProgress:groups.Preparing.length+groups.Applied.length+groups.Interview.length,interviews:groups.Interview.length,offers:groups.Offer.length}
}

export const APPLICATION_KEY='opportunity-hub.applications.v1'
export {categories} from './savedOpportunities.js'
import {categories} from './savedOpportunities.js'
function clean(x){
 if(!x||typeof x.id!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(x.id)||!APPLICATION_STAGES.includes(x.status)||!categories.includes(x.category))return null
 const r={id:x.id,status:x.status,category:x.category}
 for(const k of ['title','organization','country','city','url','applicationDate','sourceId']){const v=x[k]??'';if(typeof v!=='string'||v.length>(k==='url'?2048:160)||/[\p{Cc}\p{Cf}]/u.test(v))return null;r[k]=v.trim()}
 if(!r.title||r.sourceId&&!/^[a-zA-Z0-9-]{1,80}$/.test(r.sourceId))return null
 if(r.applicationDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(r.applicationDate)||!Number.isFinite(Date.parse(r.applicationDate))||new Date(r.applicationDate).toISOString().slice(0,10)!==r.applicationDate))return null
 if(r.url){try{const u=new URL(r.url);if(!r.url.startsWith('https://')||/[\s\\]/u.test(r.url)||u.username||u.password||!u.hostname.includes('.')||u.href.length>2048)return null;r.url=u.href}catch{return null}}
 return r
}
export function readApplications(storage){try{const raw=storage.getItem(APPLICATION_KEY);if(raw===null)return {items:[],error:null};if(raw.length>1000000)throw Error();const d=JSON.parse(raw);if(d.version!==1||!Array.isArray(d.items)||d.items.length>200)throw Error();const items=d.items.map(clean);if(items.some(x=>!x)||new Set(items.map(x=>x.id)).size!==items.length)throw Error();return {items,error:null}}catch{return {items:[],error:'Applications unavailable. Existing data is preserved.'}}}
export function changeApplications(storage,a){const state=readApplications(storage);if(state.error)return state;const fail=error=>({...state,error});let items=state.items;const old=items.find(x=>x.id===a?.id);if(a?.type==='add'||a?.type==='edit'){const x=clean({...a.input,id:a.id});if(!x)return fail('Invalid application details.');if(a.type==='add'){if(old||items.length>=200)return fail('Duplicate ID or collection full.');items=[x,...items]}else{if(!old||JSON.stringify(old)!==JSON.stringify(a.expected))return fail('Record changed. Reopen it.');items=items.map(y=>y.id===x.id?x:y)}}else if(a?.type==='remove'&&old&&JSON.stringify(old)===JSON.stringify(a.expected)){items=items.filter(x=>x.id!==old.id)}else return fail('Invalid or stale action.');try{const raw=JSON.stringify({version:1,items});if(raw.length>1000000)throw Error();storage.setItem(APPLICATION_KEY,raw);return {items,error:null}}catch{return fail('Changes could not be saved.')}}
