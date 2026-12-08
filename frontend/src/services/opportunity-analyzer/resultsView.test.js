import test from 'node:test'
import assert from 'node:assert/strict'
import { buildResultsView } from './resultsView.js'
import { ANALYSIS_SECTION_REGISTRY } from './sections.js'
import { createTestAnalysisProvider } from '../../../tests/fixtures/opportunity-analyzer/testProvider.js'
async function fixture(requestedSections=Object.keys(ANALYSIS_SECTION_REGISTRY)){
 const provider=createTestAnalysisProvider()
 const request={requestId:'test',createdAt:new Date().toISOString(),category:null,outputLanguage:'en',requestedSections,source:{originalDescription:'Example',normalizedDescription:'Example'},metadata:{},personalization:{availabilityVerified:false,requestedSources:[],availableSources:[]}}
 const {result}=await provider.analyze(request)
 return {result,request,provider,capabilities:provider.getCapabilities()}
}
const view=({result,request,provider,capabilities})=>buildResultsView(result,request,provider,capabilities)
test('empty results',()=>assert.equal(buildResultsView(null).status,'empty'))
test('partial counts exclude unavailable sections',async()=>{const v=view(await fixture());assert.equal(v.status,'partial');assert.equal(v.requested,8);assert.equal(v.available,5);assert.equal(v.partial,0)})
test('complete selected sections',async()=>{const v=view(await fixture(['overview','requirements']));assert.equal(v.status,'completed');assert.equal(v.requested,2);assert.equal(v.available,2);assert.equal(v.sections.length,8)})
test('rejects wrong request identity',async()=>{const f=await fixture();f.result.requestId='other';assert.equal(view(f).status,'invalid')})
test('rejects fabricated completion',async()=>{const f=await fixture();f.result.status='completed';assert.equal(view(f).status,'invalid')})
test('rejects fabricated risk evidence',async()=>{const f=await fixture();f.result.sections.risk.data.scope='safe';assert.equal(view(f).status,'invalid')})
