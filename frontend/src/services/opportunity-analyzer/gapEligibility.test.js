import test from 'node:test'
import assert from 'node:assert/strict'
import { buildUnassessedReview, validateUnassessedReview, relevantRequirements, skillPriority } from './gapEligibility.js'
const requirements = [ {id:'a',category:'technical',importance:'required'}, {id:'b',category:'language',importance:'preferred'}, {id:'c',category:'education',importance:'required'}, {id:'d',category:'documents',importance:'required'}, {id:'e',category:'responsibilities',importance:'required'} ]
test('skill inventory retains required and preferred skills',()=>assert.deepEqual(relevantRequirements('skillGaps',requirements).map(r=>r.id),['a','b']))
test('eligibility inventory includes mandatory relevant conditions only',()=>assert.deepEqual(relevantRequirements('eligibility',requirements).map(r=>r.id),['c','d']))
for(const kind of ['skillGaps','eligibility']) {
 test(`${kind}: unassessed inventory validates`,()=>assert.equal(validateUnassessedReview(kind,buildUnassessedReview(kind,requirements),requirements),true))
 test(`${kind}: fabricated personal conclusion rejected`,()=>{const data=buildUnassessedReview(kind,requirements);data.items[0].status='matched';assert.equal(validateUnassessedReview(kind,data,requirements),false)})
 test(`${kind}: omitted or duplicate criteria rejected`,()=>{const data=buildUnassessedReview(kind,requirements);data.items[1]=data.items[0];assert.equal(validateUnassessedReview(kind,data,requirements),false)})
 test(`${kind}: extra provider fields rejected`,()=>{const data=buildUnassessedReview(kind,requirements);data.items[0].score=100;assert.equal(validateUnassessedReview(kind,data,requirements),false)})
 test(`${kind}: empty inventory is not a positive conclusion`,()=>assert.deepEqual(buildUnassessedReview(kind,[]).items,[]))
}
test('duplicate requirement IDs rejected',()=>assert.throws(()=>buildUnassessedReview('skillGaps',[requirements[0],requirements[0]])))
test('priority follows declared importance',()=>assert.equal(skillPriority(requirements[0]),'high'))
