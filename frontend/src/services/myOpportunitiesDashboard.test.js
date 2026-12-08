import test from 'node:test'
import assert from 'node:assert/strict'
import { readDashboardCounts } from './myOpportunitiesDashboard.js'
import { STORAGE_KEY } from './savedOrganizations.js'
import { DRAFT_KEY } from './networkingDrafts.js'

test('empty collections count as zero', () => {
  assert.deepEqual(readDashboardCounts({getItem: () => null}), {opportunities:0,organizations:0,contacts:0,messages:0,applications:0, interviews: 0})
})
test('unreadable collections are not represented as zero', () => {
  assert.deepEqual(readDashboardCounts({getItem: key => key === STORAGE_KEY ? 'invalid' : null}), {opportunities:0,organizations:null,contacts:0,messages:0,applications:0, interviews: 0})
})
test('storage denial is handled', () => {
  assert.deepEqual(readDashboardCounts({getItem: () => {throw Error()}}), {opportunities:null,organizations:null,contacts:null,messages:null,applications:null, interviews: null})
})
test('valid saved messages are counted', () => {
  const record={id:'one',type:'introduce',message:'Hello',recipient:'',organization:'',updatedAt:'2026-12-08T00:00:00Z'}
  // Use the actual registered message type rather than assuming its identifier.
  record.type=messageTypes[0].id
  assert.equal(readDashboardCounts({getItem:key=>key===DRAFT_KEY?JSON.stringify({version:1,items:[record]}):null}).messages,1)
})
import { MESSAGE_TYPES as messageTypes } from './networkingAssistant.js'
