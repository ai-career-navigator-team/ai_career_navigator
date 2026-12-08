import test from 'node:test'
import assert from 'node:assert/strict'
import {summarizeApplications,APPLICATION_STAGES} from './applicationTracker.js'
test('empty tracker has six empty stages and zero counts',()=>{const r=summarizeApplications([]);assert.equal(r.total,0);assert.deepEqual(Object.keys(r.groups),APPLICATION_STAGES);assert.equal(r.inProgress,0)})
test('tracker groups each supported stage and counts active applications',()=>{const r=summarizeApplications(APPLICATION_STAGES.map(status=>({status})));assert.equal(r.total,6);assert.equal(r.inProgress,3);assert.equal(r.interviews,1);assert.equal(r.offers,1)})
