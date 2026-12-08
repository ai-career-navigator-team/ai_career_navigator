import test from 'node:test'
import assert from 'node:assert/strict'
import {buildRiskReview,validateRiskReview} from './riskReview.js'
const text='Upfront payment. Guaranteed job. Send your password. Pay immediately.'
test('literal mentions retain exact evidence and deterministic categories',()=>{const r=buildRiskReview(text);assert.equal(r.data.items.length,4);assert.equal(r.evidence[0].text,'Upfront payment');assert.ok(validateRiskReview(r.data,r.evidence,text))})
test('no mentions is not a safety verdict',()=>{const r=buildRiskReview('Applications open Monday.');assert.deepEqual(r.data.items,[]);assert.equal(r.data.scope,'literal_mentions_only')})
test('negation remains a mention, not a confirmed risk',()=>assert.equal(buildRiskReview('No upfront payment required').data.items.length,1))
test('ordinary tuition is not automatically flagged',()=>assert.equal(buildRiskReview('Tuition is 500 EUR').data.items.length,0))
test('invalid source rejected',()=>assert.throws(()=>buildRiskReview(' ')))
for(const field of ['category','concern','action','evidenceRef','id']) test('reject altered '+field,()=>{const r=buildRiskReview(text);r.data.items[0][field]='invalid';assert.equal(validateRiskReview(r.data,r.evidence,text),false)})
test('reject fabricated evidence',()=>{const r=buildRiskReview(text);r.evidence[0].text='fake';assert.equal(validateRiskReview(r.data,r.evidence,text),false)})
test('reject omitted indicators',()=>{const r=buildRiskReview(text);r.data.items.pop();assert.equal(validateRiskReview(r.data,r.evidence,text),false)})
test('reject safety verdict injection',()=>{const r=buildRiskReview(text);r.data.safe=true;assert.equal(validateRiskReview(r.data,r.evidence,text),false)})
