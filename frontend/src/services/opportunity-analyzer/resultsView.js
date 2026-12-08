import { validateAnalysisResponse } from './response.js'
import { ANALYSIS_SECTION_REGISTRY } from './sections.js'
export function buildResultsView(result, request, provider, capabilities) {
  if (!result) return { status: 'empty' }
  const checked = validateAnalysisResponse({ok:true,result,error:null}, request, provider, capabilities)
  if (!checked.ok) return { status: 'invalid' }
  const value = checked.result
  const sections = Object.values(ANALYSIS_SECTION_REGISTRY).map(({id,label}) => ({id,label,status:value.sections[id].status}))
  const requested = sections.filter(item => item.status !== 'not_requested')
  return {status:value.status,result:value,sections,requested:requested.length,available:requested.filter(item=>item.status==='available').length,partial:requested.filter(item=>item.status==='partial').length}
}
