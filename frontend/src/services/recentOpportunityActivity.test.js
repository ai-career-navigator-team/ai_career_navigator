import test from 'node:test'
import assert from 'node:assert/strict'
import { readRecentActivity } from './recentOpportunityActivity.js'
import { OPPORTUNITY_KEY, changeOpportunities } from './savedOpportunities.js'
const empty={getItem:()=>null}
test('recent activity empty state',()=>assert.deepEqual(readRecentActivity(empty,{list:()=>[]}),{items:[],unavailable:false}))
test('recent activity sorts and limits dated analyses',()=>{const entries=Array.from({length:12},(_,i)=>({result:{analysisId:String(i)},title:'Analysis',savedAt:new Date(2026,0,i+1).toISOString()}));const result=readRecentActivity(empty,{list:()=>entries});assert.equal(result.items.length,10);assert.equal(result.items[0].key,'analyses:11')})
test('recent activity preserves undated records and handles unavailable storage',()=>{const result=readRecentActivity({getItem:()=>{throw Error()}},{list:()=>[{result:{analysisId:'old'},title:'Old'}]});assert.equal(result.items.length,0);assert.equal(result.unavailable,true)})
test('new saved opportunity has real date',()=>{const data=new Map();const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};const result=changeOpportunities(storage,{type:'add',id:'one',input:{title:'Internship',category:'internships',url:'https://example.com/job'}});assert.equal(result.error,null);assert.ok(JSON.parse(data.get(OPPORTUNITY_KEY)).items[0].savedAt);assert.equal(readRecentActivity(storage,{list:()=>[]}).items[0].title,'Internship')})
