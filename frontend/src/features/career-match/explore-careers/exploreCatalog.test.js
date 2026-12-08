import test from 'node:test'
import assert from 'node:assert/strict'
import { exploreCatalog } from './exploreCatalog.js'
test('explore includes all existing careers',()=>assert.equal(exploreCatalog().length,26))
test('explore searches by name',()=>assert.ok(exploreCatalog({search:'AI Engineer'}).some(c=>c.name==='AI Engineer')))
test('explore category filter',()=>{const r=exploreCatalog({category:'AI & Data'});assert.ok(r.length>0&&r.every(c=>c.category==='AI & Data'))})
test('explore empty search result',()=>assert.deepEqual(exploreCatalog({search:'zzzz-no-career'}),[]))
test('explore reverse alphabetical ordering',()=>assert.deepEqual(exploreCatalog({sort:'za'}).map(c=>c.id),exploreCatalog().reverse().map(c=>c.id)))
test('explore excludes personal scores',()=>assert.ok(exploreCatalog().every(c=>!Object.hasOwn(c,'compatibilityPercent'))))
