import { readApplications } from './applicationTracker.js'
import { readOpportunities } from './savedOpportunities.js'
import { readOrganizations } from './savedOrganizations.js'
import { readContacts } from './savedContacts.js'
import { readDrafts } from './networkingDrafts.js'

export function readRecentActivity(storage,store) {
  const items=[]
  let unavailable=false
  const add=(section,key,label,title,at)=>{
    if(typeof at!=='string'||!Number.isFinite(Date.parse(at)))return
    items.push({key:section+':'+key,label,title,at,to:'/job-finder/my-opportunities?section='+section})
  }
  const read=(reader,fn)=>{try{const state=reader(storage);if(state.error){unavailable=true;return}state.items.forEach(fn)}catch{unavailable=true}}
  read(readOpportunities,x=>add('saved',x.id,'Opportunity saved',x.title,x.savedAt))
  read(readOrganizations,x=>add('organizations',x.id,'Organization saved',x.name,x.savedAt))
  read(readContacts,x=>add('contacts',x.id,'Contact saved',x.name,x.savedAt))
  read(readDrafts,x=>add('messages',x.id,'Networking draft saved',x.organization||x.recipient||'Message draft',x.updatedAt))
  read(readApplications,x=>x.history.forEach((e,i)=>add('applied',x.id+':'+i,'Application: '+e.status,x.title,e.at)))
  try{if(store){store.list().forEach(x=>add('analyses',x.result.analysisId,'Analysis saved',x.title,x.savedAt))}else unavailable=true}catch{unavailable=true}
  return {items:items.sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)||a.key.localeCompare(b.key)).slice(0,10),unavailable}
}
