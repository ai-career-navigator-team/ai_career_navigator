import test from 'node:test'
import assert from 'node:assert/strict'
import {CONTACT_CATEGORIES,selectContactCategory,filterContacts} from './organizationContacts.js'
test('eight unique professional categories',()=>{assert.equal(CONTACT_CATEGORIES.length,8);assert.equal(new Set(CONTACT_CATEGORIES.map(item=>item.id)).size,8)})
test('category selection rejects unknown values',()=>{assert.equal(selectContactCategory('hr').id,'hr');assert.equal(selectContactCategory('__proto__'),null)})
test('directory filters known categories without mutation',()=>{const items=[{category:'hr'},{category:'research'},null,{category:'bad'}];assert.deepEqual(filterContacts(items,'hr'),[items[0]]);assert.equal(filterContacts(items).length,2);assert.equal(items.length,4);assert.deepEqual(filterContacts(items,'bad'),[]);assert.deepEqual(filterContacts(null),[])})
