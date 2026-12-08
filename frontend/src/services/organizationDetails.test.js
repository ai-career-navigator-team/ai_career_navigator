import test from 'node:test'
import assert from 'node:assert/strict'
import { organizationDetailsUrl, readOrganizationDetails, ORGANIZATION_TABS } from './organizationDetails.js'
const state={items:[{id:'one',name:'Example'}],error:null}
test('organization links round trip for all sections',()=>{for(const {id} of ORGANIZATION_TABS){const params=new URL(organizationDetailsUrl('one',id),'https://example.com').searchParams;assert.equal(readOrganizationDetails(params,state).tab,id);assert.equal(readOrganizationDetails(params,state).item,state.items[0])}})
test('invalid and duplicate parameters rejected',()=>{for(const query of ['','id=one&id=one','id=one&tab=bad','id=one&tab=notes&tab=overview','id=../one'])assert.ok(readOrganizationDetails(new URLSearchParams(query),state).error);assert.equal(organizationDetailsUrl('../one'),null)})
test('missing record and storage failure handled',()=>{assert.ok(readOrganizationDetails(new URLSearchParams('id=missing'),state).error);assert.equal(readOrganizationDetails(new URLSearchParams('id=one'),{items:[],error:'Storage error'}).error,'Storage error')})
