import test from 'node:test'
import assert from 'node:assert/strict'
import { subscribeArchiveChange, publishArchiveChange } from '../src/services/careerGuidance/careerGuidanceArchiveEvents.js'
test('archive notifications isolate workspaces, refresh on focus and unsubscribe', () => {
  const host = new EventTarget()
  let count = 0
  const stop = subscribeArchiveChange('a', () => count++, host)
  const send = (key,newValue) => host.dispatchEvent(Object.assign(new Event('storage'),{key,newValue}))
  send('ai-career-guidance-archive-b','1'); send('ai-career-guidance-archive-a',null)
  assert.equal(count,0)
  send('ai-career-guidance-archive-a','1'); host.dispatchEvent(new Event('focus'))
  assert.equal(count,2); stop(); host.dispatchEvent(new Event('focus')); assert.equal(count,2)
})
test('notification contains no plan data and storage failure is tolerated', () => {
  const calls=[]
  publishArchiveChange('a',{localStorage:{setItem:(...args)=>calls.push(args),removeItem:key=>calls.push([key])}})
  assert.equal(calls.length,2); assert.equal(calls[0][0],'ai-career-guidance-archive-a'); assert.match(calls[0][1],/^[a-f0-9-]{36}$/)
  assert.doesNotThrow(()=>publishArchiveChange('a',{get localStorage(){throw Error('blocked')}}))
})
