import { buildResultsView } from './resultsView.js'
import { validateProviderCapabilities } from './provider.js'
export const HISTORY_LIMIT = 20
const MAX_SIZE = 2000000
export function createAnalysisHistory(storage, scope, provider, capabilities) {
  if (!/^[a-zA-Z0-9_-]{1,100}$/.test(scope) || !validateProviderCapabilities(capabilities)) throw new TypeError('Invalid history context')
  const key = `opportunity-analysis-history-v1:${scope}`
  function validate(entry) {
    if (!entry || typeof entry.title !== 'string' || !entry.title.trim() || entry.title.length > 120 || !Number.isFinite(Date.parse(entry.savedAt))) throw new Error('Invalid saved analysis')
    const {request,result} = entry
    if (request?.personalization?.availabilityVerified !== false || request.personalization.availableSources?.length !== 0) throw new Error('Personalized results cannot be stored locally')
    const view = buildResultsView(result,request,provider,capabilities)
    if (!['completed','partial'].includes(view.status)) throw new Error('Invalid saved result')
    return {title:entry.title,savedAt:entry.savedAt,request:structuredClone(request),result:view.result}
  }
  function list() {
    const raw = storage.getItem(key)
    if (raw === null) return []
    if (raw.length > MAX_SIZE) throw new Error('History size limit exceeded')
    const data = JSON.parse(raw)
    if (data.version !== 1 || !Array.isArray(data.entries) || data.entries.length > HISTORY_LIMIT) throw new Error('Unsupported history')
    const entries = data.entries.map(validate)
    if (new Set(entries.map(e=>e.result.analysisId)).size !== entries.length) throw new Error('Duplicate history')
    return entries
  }
  function write(entries) {
    const raw = JSON.stringify({version:1,entries})
    if (entries.length > HISTORY_LIMIT || raw.length > MAX_SIZE) throw new Error('History full; delete an analysis first')
    storage.setItem(key,raw)
    return entries
  }
  return {list, save({title,request,result},consent) {
    if (consent !== true) throw new Error('Explicit consent required')
    const entry = validate({title:title.trim(),request,result,savedAt:new Date().toISOString()})
    return write([entry,...list().filter(e=>e.result.analysisId!==result.analysisId)])
  }, rename(id,title) {
    return write(list().map(e=>e.result.analysisId===id?validate({...e,title:title.trim()}):e))
  }, remove(id) { return write(list().filter(e=>e.result.analysisId!==id)) }, clear() {storage.removeItem(key);return []} }
}
export function filterHistory(entries,{query='',category='',status='',date=''}={}) {
  const q=query.trim().toLowerCase()
  return entries.filter(e=>(!q||[e.title,e.request.metadata?.organization].some(v=>typeof v==='string'&&v.toLowerCase().includes(q)))&&(!category||e.result.category===category)&&(!status||e.result.status===status)&&(!date||e.savedAt.slice(0,10)===date))
}
