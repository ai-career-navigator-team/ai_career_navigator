import { buildRecommendations, validateRecommendations } from './recommendations.js'
export const ACTION_PLAN_VERSION = 1
const categories = Object.freeze({technical:'skill_preparation',soft:'skill_preparation',language:'skill_preparation',documents:'document_preparation',experience:'cv_preparation',qualification:'eligibility_verification',education:'eligibility_verification',certification:'eligibility_verification',eligibility:'eligibility_verification',mobility:'eligibility_verification',application:'application_submission',registration:'application_submission'})
const phases = Object.freeze({opportunity_research:0,eligibility_verification:0,document_preparation:1,cv_preparation:1,skill_preparation:1,application_submission:2})
const priorities = Object.freeze({high:0,normal:1,unspecified:2})
export function buildActionPlan(requirements = [], recommendations = null) {
  const review = buildRecommendations(requirements)
  if (recommendations !== null && !validateRecommendations(recommendations, requirements)) throw new TypeError('Invalid recommendations')
  const items = requirements.map((r,i) => {
    const category = Object.hasOwn(categories,r.category) ? categories[r.category] : 'opportunity_research'
    return { id:`review-${r.id}`, category, phase:phases[category], action:'review_requirement', priority:review.items[i].priority, requirementId:r.id, recommendationId:recommendations === null ? null : r.id }
  })
  return {schemaVersion:ACTION_PLAN_VERSION,scope:'general_review',items:sortActionTasks(items)}
}
export function sortActionTasks(items) {
  return [...items].sort((a,b)=>a.phase-b.phase || priorities[a.priority]-priorities[b.priority] || (a.id<b.id?-1:a.id>b.id?1:0))
}
export function validateActionPlan(data, requirements, recommendations = null) {
  try {
    const expected=buildActionPlan(requirements,recommendations)
    if (!data || Object.keys(data).length!==3 || data.schemaVersion!==expected.schemaVersion || data.scope!==expected.scope || !Array.isArray(data.items) || data.items.length!==expected.items.length) return false
    const remaining=new Map(expected.items.map(item=>[item.id,item]))
    return Array.from(data.items).every(item=>{
      const target=remaining.get(item?.id)
      if (!target || Object.keys(item).length!==Object.keys(target).length || !Object.keys(target).every(key=>Object.hasOwn(item,key)&&item[key]===target[key])) return false
      remaining.delete(item.id)
      return true
    }) && remaining.size===0
  } catch { return false }
}
// Completion is supplied separately by the user, never by a provider.
export function actionPlanProgress(items, completedIds = []) {
  const ids=new Set(items.map(item=>item.id))
  const completed=new Set(completedIds.filter(id=>ids.has(id))).size
  return {total:ids.size,completed,pending:ids.size-completed,percentage:ids.size?Math.round(100*completed/ids.size):0}
}
