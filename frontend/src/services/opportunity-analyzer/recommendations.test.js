import test from 'node:test'
import assert from 'node:assert/strict'
import { buildRecommendations, validateRecommendations, RECOMMENDATION_GROUPS } from './recommendations.js'
const requirements=[{id:'skill',category:'technical',importance:'required'},{id:'cv',category:'experience',importance:'preferred'},{id:'other',category:'other',importance:'unspecified'}]
test('general recommendations preserve requirement references and priorities',()=>{
 const data=buildRecommendations(requirements)
 assert.deepEqual(data.items.map(x=>x.priority),['high','normal','unspecified'])
 assert.equal(data.items[0].group,'skill_development')
 assert.ok(data.items.every(x=>RECOMMENDATION_GROUPS.includes(x.group)))
 assert.ok(validateRecommendations(data,requirements))
})
test('empty requirements do not invent recommendations',()=>assert.deepEqual(buildRecommendations([]).items,[]))
test('duplicate requirements rejected',()=>assert.throws(()=>buildRecommendations([requirements[0],requirements[0]])))
for (const [name,mutate] of Object.entries({personal:d=>d.scope='personalized',priority:d=>d.items[0].priority='normal',reference:d=>d.items[0].requirementId='missing',duplicate:d=>d.items[1]=d.items[0],omission:d=>d.items.pop(),extra:d=>d.items[0].claim='Missing skill',action:d=>d.items[0].action='apply_now',group:d=>d.items[0].group='career_alignment'})) {
 test(`rejects ${name} injection`,()=>{const d=buildRecommendations(requirements);mutate(d);assert.equal(validateRecommendations(d,requirements),false)})
}
