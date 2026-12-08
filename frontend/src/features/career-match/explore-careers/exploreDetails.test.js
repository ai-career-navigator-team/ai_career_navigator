import test from 'node:test'
import assert from 'node:assert/strict'
import { DEMO_CAREER_CATALOG as catalog } from '../compare-careers/careerCatalogModel.js'
import { careerDetails,filterAdvanced,relatedCareers } from './exploreDetails.js'
test('details preserve all twelve dimensions without invented data',()=>{const d=careerDetails(catalog[0]);assert.equal(Object.keys(d.dimensions).length,12);assert.ok(Object.values(d.dimensions).every(v=>v.status==='unavailable'))})
test('keyword filter is exact',()=>{const k=catalog.find(c=>c.keywords.length).keywords[0];assert.ok(filterAdvanced(catalog,k).every(c=>c.keywords.includes(k)))})
test('empty keyword preserves catalog',()=>assert.deepEqual(filterAdvanced(catalog),catalog))
test('unknown keyword has no matches',()=>assert.deepEqual(filterAdvanced(catalog,'zzzz-unknown'),[]))
test('related careers exclude current and preserve category',()=>{const c=catalog[0];assert.ok(relatedCareers(c,catalog).every(r=>r.id!==c.id&&r.category===c.category));assert.ok(relatedCareers(c,catalog).length<=4)})
