import test from 'node:test'
import assert from 'node:assert/strict'
import {readContacts,changeContacts,cleanContact} from './savedContacts.js'
const record={id:'a',organizationId:'org',name:'Example',role:'Recruiter',category:'hr',source:'https://example.com/profile',favorite:false,notes:''}
const storage=()=>{let raw=null;return {getItem:()=>raw,setItem:(_k,v)=>{raw=v}}}
test('save edit favorite and remove',()=>{const s=storage();assert.equal(changeContacts(s,{type:'add',record}).error,null);const expected=readContacts(s).items[0];assert.equal(changeContacts(s,{type:'edit',id:'a',expected,record:{...expected,notes:'Review'}}).items[0].notes,'Review');assert.equal(changeContacts(s,{type:'favorite',id:'a',organizationId:'org'}).items[0].favorite,true);assert.equal(changeContacts(s,{type:'remove',id:'a',organizationId:'org'}).items.length,0)})
test('invalid source and category rejected',()=>{assert.equal(cleanContact({...record,source:'javascript:alert(1)'}),null);assert.equal(cleanContact({...record,category:'bad'}),null)})
test('duplicate identity and stale edits rejected',()=>{const s=storage();changeContacts(s,{type:'add',record});assert.ok(changeContacts(s,{type:'add',record}).error);assert.ok(changeContacts(s,{type:'edit',id:'a',record,expected:null}).error);assert.ok(changeContacts(s,{type:'remove',id:'a',organizationId:'other'}).error)})
