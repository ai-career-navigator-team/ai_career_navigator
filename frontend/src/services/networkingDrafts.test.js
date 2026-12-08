import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readDrafts,changeDrafts} from './networkingDrafts.js'
const storage=()=>{let raw=null;return {getItem:()=>raw,setItem:(_,v)=>{raw=v}}}
const record={id:'a',type:'introduce',recipient:'Alex',organization:'Example',message:'Hello',updatedAt:'2026-12-08T00:00:00Z'}
test('explicit save, edit and delete',()=>{const s=storage();assert.equal(readDrafts(s).items.length,0);assert.equal(changeDrafts(s,{type:'save',id:'a',record}).error,null);assert.equal(changeDrafts(s,{type:'save',id:'a',record:{...record,message:'Edited'},expected:record}).items[0].message,'Edited');assert.equal(changeDrafts(s,{type:'remove',id:'a',expected:{...record,message:'Edited'}}).items.length,0)})
test('invalid and stale writes rejected',()=>{const s=storage();assert.ok(changeDrafts(s,{type:'save',record:{...record,message:''}}).error);changeDrafts(s,{type:'save',id:'a',record});assert.ok(changeDrafts(s,{type:'save',id:'a',record}).error);assert.equal(readDrafts(s).items[0].message,'Hello')})

test('mismatched identity and stale deletion are rejected',()=>{const s=storage();assert.ok(changeDrafts(s,{type:'save',id:'b',record}).error);changeDrafts(s,{type:'save',id:'a',record});assert.ok(changeDrafts(s,{type:'remove',id:'a',expected:{...record,message:'old'}}).error);assert.equal(readDrafts(s).items.length,1)})
test('failed writes preserve existing drafts',()=>{const s=storage();changeDrafts(s,{type:'save',id:'a',record});s.setItem=()=>{throw Error()};assert.ok(changeDrafts(s,{type:'remove',id:'a',expected:record}).error);assert.equal(readDrafts(s).items.length,1)})
