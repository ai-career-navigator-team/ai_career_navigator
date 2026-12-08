import test from 'node:test'
import assert from 'node:assert/strict'
import {CONTACT_CATEGORIES,selectContactCategory,filterContacts} from './organizationContacts.js'
test('eight unique professional categories',()=>{assert.equal(CONTACT_CATEGORIES.length,8);assert.equal(new Set(CONTACT_CATEGORIES.map(item=>item.id)).size,8)})
test('category selection rejects unknown values',()=>{assert.equal(selectContactCategory('hr').id,'hr');assert.equal(selectContactCategory('__proto__'),null)})
test('directory filters known categories without mutation',()=>{const items=[{category:'hr'},{category:'research'},null,{category:'bad'}];assert.deepEqual(filterContacts(items,'hr'),[items[0]]);assert.equal(filterContacts(items).length,2);assert.equal(items.length,4);assert.deepEqual(filterContacts(items,'bad'),[]);assert.deepEqual(filterContacts(null),[])})

import {preparePeopleSearch} from './organizationContacts.js'
test('people searches encode organization, name and category as keywords',()=>{const plan=preparePeopleSearch('A&B','Example Name','hr');const url=new URL(plan.google);assert.equal(url.origin,'https://www.google.com');assert.equal(url.searchParams.size,1);assert.equal(url.searchParams.get('q'),plan.query);assert.ok(plan.query.includes('A&B Example Name HR'));assert.equal(new URL(plan.profiles).searchParams.get('q'),'site:linkedin.com/in/ '+plan.query)})
test('all professional categories support search',()=>{for(const item of CONTACT_CATEGORIES) assert.ok(preparePeopleSearch('Example','',item.id))})
test('invalid search inputs fail closed',()=>{for(const args of [[''],['Example','x'.repeat(161)],['Example','a\nb'],['Example','','bad'],[null]]) assert.equal(preparePeopleSearch(...args),null)})
