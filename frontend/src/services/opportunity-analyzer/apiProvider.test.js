import test from 'node:test'
import assert from 'node:assert/strict'
import { createApiAnalysisProvider } from './apiProvider.js'
const capabilities = { analysis:true, urlExtraction:false, personalization:false, cancellation:true, partialResults:true, supportedSections:['overview'] }
const request = { personalization:{availabilityVerified:false,availableSources:[]} }
test('disabled by default; no transport call', async () => {
  const p=createApiAnalysisProvider({capabilities,transport:()=>{throw new Error('unexpected call')}})
  assert.equal((await p.checkAvailability()).available,false)
  assert.equal((await p.analyze(request)).error.code,'provider_unavailable')
})
test('invalid response rejected', async () => {
  const p=createApiAnalysisProvider({capabilities,enabled:true,transport:async()=>({ok:true,result:{}})})
  assert.equal((await p.analyze(request)).ok,false)
})
test('cancelled request never sent', async () => {
  const controller=new AbortController();controller.abort()
  const p=createApiAnalysisProvider({capabilities,enabled:true,transport:()=>{throw new Error('unexpected call')}})
  assert.equal((await p.analyze(request,{signal:controller.signal})).error.code,'cancelled')
})
test('unverified personalization fails closed', async () => {
  const p=createApiAnalysisProvider({capabilities,enabled:true,transport:()=>{throw new Error('unexpected call')}})
  assert.equal((await p.analyze({personalization:{availabilityVerified:true,availableSources:['profile']}})).error.code,'invalid_configuration')
})

test('malformed personalization sources never reach transport', async () => {
  let calls = 0
  const p = createApiAnalysisProvider({capabilities, enabled:true, transport:async()=>{calls++;return {}}})
  for (const availableSources of ['', {length:0}, null, undefined]) {
    const result = await p.analyze({personalization:{availabilityVerified:false,availableSources}})
    assert.equal(result.error.code,'invalid_configuration')
  }
  assert.equal(calls,0)
})
test('late response after cancellation is discarded', async () => {
  const controller = new AbortController()
  const p = createApiAnalysisProvider({capabilities,enabled:true,transport:async()=>{controller.abort();return {ok:true,result:{}}}})
  assert.equal((await p.analyze(request,{signal:controller.signal})).error.code,'cancelled')
})
