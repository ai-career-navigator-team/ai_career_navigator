export const ORGANIZATION_TABS = Object.freeze([['overview','Overview'],['opportunities','Opportunities'],['contacts','People & Contacts'],['notes','Notes']].map(([id,label]) => Object.freeze({id,label})))
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(id)
export function organizationDetailsUrl(id, tab='overview') {
  if (!validId(id) || !ORGANIZATION_TABS.some(item=>item.id===tab)) return null
  return '/job-finder/organization?' + new URLSearchParams({id,tab})
}
export function readOrganizationDetails(params, state) {
  if (state.error) return {error:state.error,item:null,tab:null}
  const ids=params.getAll('id'), tabs=params.getAll('tab'), tab=tabs[0] ?? 'overview'
  if (ids.length!==1 || !validId(ids[0]) || tabs.length>1 || !ORGANIZATION_TABS.some(item=>item.id===tab)) return {error:'Invalid organization link.',item:null,tab:null}
  const item=state.items.find(record=>record.id===ids[0])
  return item ? {item,tab,error:null} : {item:null,tab:null,error:'Organization not found on this browser.'}
}
