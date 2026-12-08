import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanOrganization, readOrganizations, changeOrganizations, STORAGE_KEY } from './savedOrganizations.js'
const input={name:'Example',category:'companies',website:'https://example.com'}
function memory(){const data=new Map();return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}}
test('save favorite and remove persist',()=>{const s=memory();assert.equal(changeOrganizations(s,{type:'add',input,id:'one'}).error,null);assert.equal(changeOrganizations(s,{type:'favorite',id:'one'}).items[0].favorite,true);assert.equal(readOrganizations(s).items.length,1);assert.equal(changeOrganizations(s,{type:'remove',id:'one'}).items.length,0)})
test('unsafe URLs and missing categories rejected',()=>{for(const website of ['javascript:alert(1)','http://example.com','https://user:pass@example.com']) assert.equal(cleanOrganization({...input,website}),null);assert.equal(cleanOrganization({...input,category:'bad'}),null)})
test('duplicates rejected',()=>{const s=memory();changeOrganizations(s,{type:'add',input,id:'one'});assert.ok(changeOrganizations(s,{type:'add',input,id:'two'}).error);assert.equal(readOrganizations(s).items.length,1)})
test('unknown version preserved',()=>{const s=memory();s.setItem(STORAGE_KEY,'{"version":2}');assert.ok(changeOrganizations(s,{type:'add',input,id:'one'}).error);assert.equal(s.getItem(STORAGE_KEY),'{"version":2}')})
test('failed write does not claim success',()=>{const s=memory();s.setItem=()=>{throw new Error()};assert.ok(changeOrganizations(s,{type:'add',input,id:'one'}).error);assert.equal(readOrganizations(s).items.length,0)})

test('missing records and invalid actions fail without writing',()=>{const s=memory();assert.ok(changeOrganizations(s,{type:'remove',id:'missing'}).error);assert.ok(changeOrganizations(s,{type:'favorite',id:'missing'}).error);assert.ok(changeOrganizations(s,null).error);assert.equal(s.getItem(STORAGE_KEY),null)})
test('website requires explicit HTTPS syntax',()=>{assert.equal(cleanOrganization({...input,website:'https:example.com'}),null)})

test('edit and notes preserve identity and favorite',()=>{const s=memory();changeOrganizations(s,{type:'add',input,id:'one'});changeOrganizations(s,{type:'favorite',id:'one'});assert.equal(changeOrganizations(s,{type:'notes',id:'one',notes:'Review later'}).error,null);assert.equal(changeOrganizations(s,{type:'edit',id:'one',input:{...input,name:'Updated'}}).error,null);const item=readOrganizations(s).items[0];assert.equal(item.name,'Updated');assert.equal(item.notes,'Review later');assert.equal(item.favorite,true);assert.equal(item.id,'one');assert.equal(changeOrganizations(s,{type:'notes',id:'one',notes:''}).error,null)})
test('invalid edits and notes do not write',()=>{const s=memory();changeOrganizations(s,{type:'add',input,id:'one'});const before=s.getItem(STORAGE_KEY);assert.ok(changeOrganizations(s,{type:'edit',id:'one',input:{...input,website:'http://example.com'}}).error);assert.ok(changeOrganizations(s,{type:'notes',id:'one',notes:'x'.repeat(2001)}).error);assert.equal(s.getItem(STORAGE_KEY),before)})
