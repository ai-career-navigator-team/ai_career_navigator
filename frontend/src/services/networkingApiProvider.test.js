import test from 'node:test'
import assert from 'node:assert/strict'
import { createNetworkingApiProvider } from './networkingApiProvider.js'
const input = { type:'introduce', sender:'Alex', language:'en', tone:'formal', length:'short' }
const response = { ok:true, schemaVersion:1, message:'Hello Alex', error:null }
test('networking API disabled by default', async () => {
  let calls=0
  const p=createNetworkingApiProvider({transport:async()=>{calls++;return response}})
  assert.equal((await p.checkAvailability()).available,false)
  assert.equal((await p.generate(input)).error.code,'provider_unavailable')
  assert.equal(calls,0)
})
test('networking API validates input and sends only allowed fields', async () => {
  let calls=0
  const p=createNetworkingApiProvider({enabled:true,transport:async ({request})=>{calls++;assert.equal(request.schemaVersion,1);assert.equal(Object.hasOwn(request,'secret'),false);return response}})
  assert.equal((await p.generate({...input,sender:''})).error.code,'invalid_request')
  assert.equal((await p.generate({...input,secret:'private'})).message,response.message)
  assert.equal(calls,1)
})
test('networking API rejects invalid responses and handles errors', async () => {
  for(const value of [null,{...response,schemaVersion:2},{...response,message:' '},{...response,message:'x'.repeat(5001)}]) {
    const p=createNetworkingApiProvider({enabled:true,transport:async()=>value})
    assert.equal((await p.generate(input)).error.code,'invalid_response')
  }
  const p=createNetworkingApiProvider({enabled:true,transport:async()=>{throw Error('private')}})
  assert.equal((await p.generate(input)).error.code,'request_failed')
})
test('networking API discards cancelled responses', async () => {
  const controller=new AbortController()
  let calls=0
  const p=createNetworkingApiProvider({enabled:true,transport:async()=>{calls++;controller.abort();return response}})
  assert.equal((await p.generate(input,{signal:controller.signal})).error.code,'cancelled')
  assert.equal((await p.generate(input,{signal:controller.signal})).error.code,'cancelled')
  assert.equal(calls,1)
})
