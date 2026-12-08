import { REQUIREMENT_CATEGORIES, REQUIREMENT_IMPORTANCE } from './sectionRelevance.js'
export const RECOMMENDATIONS_VERSION = 1
export const RECOMMENDATION_GROUPS = Object.freeze(['application_strategy','skill_development','cv_improvement','interview_preparation','eligibility_improvement','learning_resources','career_alignment'])
const groups = Object.freeze({ technical:'skill_development', soft:'skill_development', language:'learning_resources', documents:'application_strategy', application:'application_strategy', eligibility:'eligibility_improvement', education:'eligibility_improvement', qualification:'eligibility_improvement', certification:'eligibility_improvement', experience:'cv_improvement', responsibilities:'interview_preparation', research:'career_alignment' })
// Review suggestions are not personal findings. No profile data or external links.
export function buildRecommendations(requirements = []) {
  if (!Array.isArray(requirements) || requirements.length > 300) throw new TypeError('Invalid requirements')
  const ids = new Set()
  const items = requirements.map(r => {
    if (!r || typeof r.id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(r.id) || ids.has(r.id) || !Object.hasOwn(REQUIREMENT_CATEGORIES,r.category) || !Object.hasOwn(REQUIREMENT_IMPORTANCE,r.importance)) throw new TypeError('Invalid requirement')
    ids.add(r.id)
    return { requirementId:r.id, group:Object.hasOwn(groups,r.category)?groups[r.category]:'application_strategy', priority:r.importance==='required'?'high':r.importance==='preferred'?'normal':'unspecified', action:'review_requirement' }
  })
  return { schemaVersion:RECOMMENDATIONS_VERSION, scope:'general_review', items }
}
export function validateRecommendations(data, requirements) {
  try {
    const expected=buildRecommendations(requirements)
    if (!data || Object.keys(data).length!==3 || data.schemaVersion!==expected.schemaVersion || data.scope!==expected.scope || !Array.isArray(data.items) || data.items.length!==expected.items.length) return false
    const remaining=new Map(expected.items.map(item=>[item.requirementId,item]))
    return Array.from(data.items).every(item=>{
      const target=remaining.get(item?.requirementId)
      if (!target || Object.keys(item).length!==4 || !Object.keys(target).every(key=>Object.hasOwn(item,key)&&item[key]===target[key])) return false
      remaining.delete(item.requirementId)
      return true
    }) && remaining.size===0
  } catch { return false }
}
