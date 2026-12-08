import test from 'node:test'
import assert from 'node:assert/strict'
import {buildMyOpportunitiesUrl,parseMyOpportunitySection} from './opportunityHubNavigation.js'
test('collection routes round trip and preserve legacy links',()=>{for(const id of ['saved','organizations','contacts','messages','analyses','applied','interviews']){const url=buildMyOpportunitiesUrl(id);assert.equal(parseMyOpportunitySection(new URLSearchParams(url.split('?')[1])).section.id,id)}})
test('duplicate and unknown collection routes are rejected',()=>{for(const q of ['section=messages&section=analyses','section=unknown'])assert.ok(parseMyOpportunitySection(new URLSearchParams(q)).error)})
