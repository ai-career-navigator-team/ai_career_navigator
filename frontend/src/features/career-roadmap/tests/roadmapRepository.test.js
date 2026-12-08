import test from 'node:test'
import assert from 'node:assert/strict'
import { demoRoadmap } from '../fixtures/demoRoadmap.js'
import {
  saveRoadmap,
  listSavedRoadmaps,
  getSavedRoadmap
} from '../../../services/roadmapRepository.js'

function memoryStorage() {
  const data = new Map()
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value)
  }
}

test('Empty saved roadmap collection', () => {
  assert.deepEqual(listSavedRoadmaps(memoryStorage()), [])
})

test('Save and retrieve complete roadmap', () => {
  const storage = memoryStorage()
  const result = saveRoadmap(demoRoadmap, storage)
  assert.equal(result.updated, false)
  assert.deepEqual(
    getSavedRoadmap(demoRoadmap.id, storage).roadmap,
    demoRoadmap
  )
})

test('Update without creating duplicates', () => {
  const storage = memoryStorage()
  const first = saveRoadmap(demoRoadmap, storage)
  const updated = saveRoadmap(
    { ...demoRoadmap, title: 'Updated Roadmap' },
    storage
  )
  assert.equal(updated.updated, true)
  assert.equal(listSavedRoadmaps(storage).length, 1)
  assert.equal(updated.record.createdAt, first.record.createdAt)
  assert.equal(updated.record.roadmap.title, 'Updated Roadmap')
})

test('Save separate roadmaps independently', () => {
  const storage = memoryStorage()
  saveRoadmap(demoRoadmap, storage)
  saveRoadmap({ ...demoRoadmap, id: 'second-roadmap' }, storage)
  assert.equal(listSavedRoadmaps(storage).length, 2)
})

test('Reject invalid roadmap', () => {
  assert.throws(() => saveRoadmap({}, memoryStorage()))
})

test('Handle unavailable storage', () => {
  const storage = memoryStorage()
  storage.setItem = () => { throw new Error('Quota exceeded') }
  assert.throws(() => saveRoadmap(demoRoadmap, storage))
})

test('Do not overwrite corrupted storage', () => {
  const storage = memoryStorage()
  storage.setItem('ai-career-roadmaps-v1', 'invalid-json')
  assert.throws(() => saveRoadmap(demoRoadmap, storage))
  assert.equal(
    storage.getItem('ai-career-roadmaps-v1'),
    'invalid-json'
  )
})

test('Unknown roadmap returns null', () => {
  assert.equal(getSavedRoadmap('unknown', memoryStorage()), null)
})
