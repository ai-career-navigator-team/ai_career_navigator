import test from 'node:test'
import assert from 'node:assert/strict'
import {buildTrackApplicationUrl,resolveApplicationSource,importApplicationSource} from './applicationNavigation.js'
const source={id:'one & two',title:'Internship',organization:'Org',country:'NL',city:'Amsterdam',url:'https://example.com',category:'internships',deadline:'2027-01-01'}
const params=new URLSearchParams(buildTrackApplicationUrl(source.id).split('?')[1])
test('track link encodes and resolves saved opportunity',()=>{assert.equal(params.get('section'),'applied');assert.equal(resolveApplicationSource(params,{items:[source]},{items:[]}).source,source)})
test('invalid and missing source or unavailable storage is rejected',()=>{for(const p of ['source=','source=a&source=b','source=missing'])assert.ok(resolveApplicationSource(new URLSearchParams(p),{items:[source]},{items:[]}).error);assert.ok(resolveApplicationSource(params,{error:'bad'},{items:[]}).error)})
test('existing application is reused',()=>{const existing={sourceId:source.id,id:'app'};assert.equal(resolveApplicationSource(params,{items:[source]},{items:[existing]}).existing,existing)})
test('import copies opportunity fields without creating an application',()=>{const draft=importApplicationSource({status:'Preparing',notes:''},source);assert.equal(draft.sourceId,source.id);assert.equal(draft.title,source.title);assert.equal(draft.status,'Preparing');assert.equal(draft.id,undefined)})
