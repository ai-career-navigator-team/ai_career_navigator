import test from 'node:test'
import assert from 'node:assert/strict'
import {readOpportunities,changeOpportunities,OPPORTUNITY_KEY} from './savedOpportunities.js'
const setup=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
const a={type:'add',id:'one',input:{title:'Example',category:'jobs',url:'https://example.com/job',deadline:'2027-01-01'}}
test('save favorite edit and delete opportunity',()=>{const s=setup();assert.equal(changeOpportunities(s,a).items.length,1);const old=changeOpportunities(s,{type:'favorite',id:'one'}).items[0];assert.equal(old.favorite,true);const edited=changeOpportunities(s,{type:'edit',id:'one',expected:old,input:{...old,title:'Edited'}}).items[0];assert.equal(edited.title,'Edited');assert.equal(changeOpportunities(s,{type:'remove',id:'one',expected:edited}).items.length,0)})
test('reject invalid dates, unsafe links and duplicates',()=>{const s=setup();for(const input of [{...a.input,deadline:'2027-02-30'},{...a.input,url:'javascript:alert(1)'}])assert.ok(changeOpportunities(s,{...a,input}).error);changeOpportunities(s,a);assert.ok(changeOpportunities(s,{...a,id:'two'}).error)})
test('preserve corrupt storage and reject stale edits',()=>{const s=setup();changeOpportunities(s,a);assert.ok(changeOpportunities(s,{type:'edit',id:'one',input:a.input,expected:{}}).error);s.setItem(OPPORTUNITY_KEY,'broken');assert.ok(readOpportunities(s).error);assert.ok(changeOpportunities(s,a).error);assert.equal(s.getItem(OPPORTUNITY_KEY),'broken')})

test('failed writes preserve existing saved opportunities',()=>{const s=setup();changeOpportunities(s,a);const before=s.getItem(OPPORTUNITY_KEY);s.setItem=()=>{throw Error('quota')};const result=changeOpportunities(s,{type:'favorite',id:'one'});assert.ok(result.error);assert.equal(result.items[0].favorite,false);assert.equal(s.getItem(OPPORTUNITY_KEY),before)})
test('stale deletion preserves the current record',()=>{const s=setup();changeOpportunities(s,a);const old=readOpportunities(s).items[0];changeOpportunities(s,{type:'favorite',id:'one'});assert.ok(changeOpportunities(s,{type:'remove',id:'one',expected:old}).error);assert.equal(readOpportunities(s).items.length,1)})
