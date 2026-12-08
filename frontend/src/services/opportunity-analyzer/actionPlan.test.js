import test from 'node:test'
import assert from 'node:assert/strict'
import { buildActionPlan, validateActionPlan, actionPlanProgress } from './actionPlan.js'
import { buildRecommendations } from './recommendations.js'
const requirements=[{id:'skill',category:'technical',importance:'required'},{id:'doc',category:'documents',importance:'preferred'}]
test('action plan is deterministic and references requirements',()=>{
  const plan=buildActionPlan(requirements)
  assert.deepEqual(plan,buildActionPlan([...requirements].reverse()))
  assert.equal(plan.items[0].priority,'high')
  assert.ok(validateActionPlan(plan,requirements))
})
test('optional recommendations link by requirement identity',()=>{
  const rec=buildRecommendations(requirements)
  const plan=buildActionPlan(requirements,rec)
  assert.ok(plan.items.every(i=>i.recommendationId===i.requirementId))
  assert.ok(validateActionPlan(plan,requirements,rec))
  assert.equal(validateActionPlan(plan,requirements),false)
})
test('empty plan has zero progress',()=>assert.deepEqual(actionPlanProgress(buildActionPlan([]).items),{total:0,completed:0,pending:0,percentage:0}))
test('progress ignores duplicates and unknown ids',()=>assert.deepEqual(actionPlanProgress(buildActionPlan(requirements).items,['review-skill','review-skill','unknown']),{total:2,completed:1,pending:1,percentage:50}))
test('duplicate requirements rejected',()=>assert.throws(()=>buildActionPlan([requirements[0],requirements[0]])))
for(const [name,change] of Object.entries({completion:i=>i.completed=true,deadline:i=>i.deadline='2027-01-01',dependency:i=>i.dependencies=[i.id],personal:i=>i.reason='You lack this skill',reference:i=>i.requirementId='unknown',priority:i=>i.priority='normal',action:i=>i.action='submit',category:i=>i.category='follow_up'})) {
  test(`action plan rejects ${name} injection`,()=>{
    const plan=buildActionPlan(requirements); change(plan.items[0]); assert.equal(validateActionPlan(plan,requirements),false)
  })
}
test('action plan rejects omission and duplication',()=>{
  const plan=buildActionPlan(requirements); plan.items.pop(); assert.equal(validateActionPlan(plan,requirements),false); plan.items.push(plan.items[0]); assert.equal(validateActionPlan(plan,requirements),false)
})
