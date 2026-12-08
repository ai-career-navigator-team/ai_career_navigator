import {test} from 'node:test'
import assert from 'node:assert/strict'
import {MESSAGE_TYPES,networkingUrl,resolveNetworkingContact} from './networkingAssistant.js'
test('six unique networking message types',()=>assert.equal(new Set(MESSAGE_TYPES.map(v=>v.id)).size,6))
test('contact links accept only valid identifiers',()=>{assert.equal(networkingUrl('abc-1'),'/job-finder/networking?contact=abc-1');assert.equal(networkingUrl('../x'),'/job-finder/networking')})
test('selection rejects duplicates and orphaned contacts',()=>{const c={id:'abc',organizationId:'org'};const p=new URLSearchParams('contact=abc');assert.equal(resolveNetworkingContact(p,[c],[{id:'org'}]).contact,c);assert.ok(resolveNetworkingContact(p,[c],[]).error);assert.ok(resolveNetworkingContact(new URLSearchParams('contact=abc&contact=abc'),[c],[{id:'org'}]).error)})
