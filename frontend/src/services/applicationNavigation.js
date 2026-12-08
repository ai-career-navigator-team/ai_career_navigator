export function buildTrackApplicationUrl(id) {
  return `/job-finder/my-opportunities?${new URLSearchParams({section:'applied',source:id})}`
}
export function resolveApplicationSource(params, sources, applications) {
  const ids=params.getAll('source')
  if(ids.length!==1||!ids[0]||ids[0].length>200) return {error:'Invalid saved opportunity selection.'}
  if(sources.error||applications.error) return {error:'Saved records are unavailable.'}
  const source=sources.items.find(item=>item.id===ids[0])
  if(!source) return {error:'Selected saved opportunity is unavailable.'}
  const existing=applications.items.find(item=>item.sourceId===source.id)
  return {source,existing,error:null}
}
export function importApplicationSource(blank, source) {
  const {title,organization,country,city,url,category,deadline,id}=source
  return {...blank,title,organization,country,city,url,category,deadline,sourceId:id}
}
