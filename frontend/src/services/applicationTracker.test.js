import test from 'node:test'
import assert from 'node:assert/strict'
import {summarizeApplications,APPLICATION_STAGES} from './applicationTracker.js'
test('empty tracker has six empty stages and zero counts',()=>{const r=summarizeApplications([]);assert.equal(r.total,0);assert.deepEqual(Object.keys(r.groups),APPLICATION_STAGES);assert.equal(r.inProgress,0)})
test('tracker groups each supported stage and counts active applications',()=>{const r=summarizeApplications(APPLICATION_STAGES.map(status=>({status})));assert.equal(r.total,6);assert.equal(r.inProgress,3);assert.equal(r.interviews,1);assert.equal(r.offers,1)})

import {readApplications,changeApplications,APPLICATION_KEY} from './applicationTracker.js'
function memory(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
const input={title:'Internship',category:'internships',status:'Preparing'}
test('application CRUD and status updates',()=>{const s=memory();const a=changeApplications(s,{type:'add',id:'one',input});assert.equal(a.error,null);const old=a.items[0];const b=changeApplications(s,{type:'edit',id:'one',expected:old,input:{...old,status:'Interview'}});assert.equal(b.error,null);assert.equal(summarizeApplications(readApplications(s).items).interviews,1);assert.ok(changeApplications(s,{type:'remove',id:'one',expected:old}).error);assert.equal(changeApplications(s,{type:'remove',id:'one',expected:b.items[0]}).items.length,0)})
test('invalid application dates and URLs rejected',()=>{const s=memory();for(const extra of [{applicationDate:'2026-02-30'},{url:'javascript:alert(1)'},{status:'unknown'}])assert.ok(changeApplications(s,{type:'add',id:'one',input:{...input,...extra}}).error);assert.equal(s.getItem(APPLICATION_KEY),null)})
test('corrupt storage and failed writes preserve data',()=>{const s=memory();s.setItem(APPLICATION_KEY,'bad');assert.ok(changeApplications(s,{type:'add',id:'one',input}).error);assert.equal(s.getItem(APPLICATION_KEY),'bad');assert.ok(changeApplications({getItem:()=>null,setItem:()=>{throw Error()}},{type:'add',id:'one',input}).error)})
