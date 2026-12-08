import assert from 'node:assert/strict'
import { test } from 'node:test'
import { archiveEntry, filterArchive } from '../src/services/careerGuidance/careerGuidanceArchive.js'
const guidance = { status:'ready', sourceAssessmentId:'a', guidanceId:'g', createdAt:'2026-09-30T12:00:00Z', cards:{} }
test('archive retains exact source identity and independent snapshot', () => {
  const entry = archiveEntry(guidance,null,' Plan ',true)
  assert.equal(entry.title,'Plan')
  assert.equal(entry.sourceAssessmentId,'a')
  assert.notEqual(entry.guidance,guidance)
  assert.equal(archiveEntry(guidance,entry,'Renamed',false).firstViewedAt,entry.firstViewedAt)
})
test('archive rejects unavailable guidance and invalid names', () => {
  assert.throws(() => archiveEntry({...guidance,status:'unavailable'},null,'Plan',true))
  assert.throws(() => archiveEntry(guidance,null,' ',true))
})
test('archive search, saved filter and sort do not mutate source', () => {
  const a=archiveEntry(guidance,null,'Alpha',true)
  const b=archiveEntry({...guidance,createdAt:'2026-10-01T12:00:00Z'},null,'Beta',false)
  assert.deepEqual(filterArchive([a,b],'',false,'newest'),[b,a])
  assert.deepEqual(filterArchive([a,b],' ALPHA ',true,'title'),[a])
  assert.deepEqual(filterArchive([a,b],'',true,'oldest'),[a])
})

test('archive rejects cross-source snapshots and strips private fields', async () => {
  const {validateArchiveEntry} = await import('../src/services/careerGuidance/careerGuidanceArchive.js')
  const item = archiveEntry({...guidance,rawAnswers:['private']},null,'Plan',true)
  assert.equal(item.guidance.rawAnswers,undefined)
  assert.throws(()=>validateArchiveEntry(item,'other'))
  assert.throws(()=>validateArchiveEntry({...item,revision:''},'a'))
  assert.throws(()=>validateArchiveEntry({...item,id:'wrong'},'a'))
})
