import test from 'node:test';import assert from 'node:assert/strict';import {discoveryRequest,localDiscovery,createDiscoveryService,marketInsights} from './discovery.js'
test('discovery validates query',()=>{assert.throws(()=>discoveryRequest(' '));assert.throws(()=>discoveryRequest('a'.repeat(501)))})
test('local suggestions contain evidence',()=>{const r=localDiscovery('I want to work with Python');assert.equal(r.source,'catalog-only');assert.ok(r.results.length);assert.ok(r.results.every(x=>x.matchedTerms.includes('python')))})
test('unknown query returns empty',()=>assert.deepEqual(localDiscovery('zzzzzzzz').results,[]))
test('remote invalid response rejected',async()=>assert.rejects(createDiscoveryService(async()=>({source:'connected',results:[]}))('Python')))
test('market data unavailable without source',()=>assert.ok(marketInsights({salary:{summary:'100'}}).every(x=>!x.available)))
test('market data requires dated evidence',()=>assert.equal(marketInsights({salary:{summary:'Range',source:'Provider',asOf:'2026-01-01'}})[1].available,true))
