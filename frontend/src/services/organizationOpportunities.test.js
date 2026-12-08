import test from 'node:test'
import assert from 'node:assert/strict'
import { organizationOpportunityLinks } from './organizationOpportunities.js'
import { ORGANIZATION_CATEGORIES } from './opportunityOrganizations.js'
import { parseOpportunityExploreParams } from './opportunityHubNavigation.js'
const input={name:'Example & Research',website:'https://example.com',category:'universities'}
test('all eight categories produce valid internal opportunity links',()=>{for(const {id} of ORGANIZATION_CATEGORIES){const links=organizationOpportunityLinks({...input,category:id});assert.ok(links.length);for(const link of links){const url=new URL(link.url,'https://example.com');assert.equal(url.pathname,'/job-finder/explore');const parsed=parseOpportunityExploreParams(url.searchParams);assert.equal(parsed.error,null);assert.equal(parsed.query,input.name);assert.equal(parsed.category.id,link.category)}}})
test('universities offer scholarships and exchange searches',()=>{const ids=organizationOpportunityLinks(input).map(link=>link.category);assert.ok(ids.includes('scholarships'));assert.ok(ids.includes('exchange-programs'))})
test('invalid records do not generate links',()=>{assert.deepEqual(organizationOpportunityLinks(null),[]);assert.deepEqual(organizationOpportunityLinks({...input,website:'javascript:alert(1)'}),[])})
