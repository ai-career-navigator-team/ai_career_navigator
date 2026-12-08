import test from 'node:test'
import assert from 'node:assert/strict'
import { demoRoadmap } from '../fixtures/demoRoadmap.js'
import {
  saveRoadmap,
  listSavedRoadmaps,
  getSavedRoadmap,
  duplicateRoadmap,
  deleteSavedRoadmap,
  createRoadmapStorage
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

test('Duplicate roadmap with independent IDs and reset progress', () => {
  const storage = memoryStorage()
  saveRoadmap(demoRoadmap, storage)
  const copy = duplicateRoadmap(demoRoadmap.id, storage).roadmap

  assert.notEqual(copy.id, demoRoadmap.id)
  assert.equal(copy.title, demoRoadmap.title + ' (Copy)')
  assert.equal(listSavedRoadmaps(storage).length, 2)

  for (const [pi, phase] of copy.phases.entries()) {
    const originalPhase = demoRoadmap.phases[pi]
    assert.notEqual(phase.id, originalPhase.id)

    for (const [mi, milestone] of phase.milestones.entries()) {
      const originalMilestone = originalPhase.milestones[mi]
      assert.notEqual(milestone.id, originalMilestone.id)

      for (const [ti, task] of milestone.tasks.entries()) {
        const originalTask = originalMilestone.tasks[ti]
        assert.notEqual(task.id, originalTask.id)
        assert.equal(task.status, 'not-started')
        assert.deepEqual(task.resources, originalTask.resources)
      }
    }
  }

  assert.deepEqual(
    getSavedRoadmap(demoRoadmap.id, storage).roadmap,
    demoRoadmap
  )
})

test('Reject duplicate of unknown roadmap', () => {
  assert.throws(() => duplicateRoadmap('unknown', memoryStorage()))
})

test('Reject duplicate ID collision', () => {
  const storage = memoryStorage()
  saveRoadmap(demoRoadmap, storage)
  assert.throws(() =>
    duplicateRoadmap(demoRoadmap.id, storage, () => demoRoadmap.id)
  )
  assert.equal(listSavedRoadmaps(storage).length, 1)
})

test('Delete only selected roadmap', () => {
  const storage = memoryStorage()
  saveRoadmap(demoRoadmap, storage)
  saveRoadmap({ ...demoRoadmap, id: 'second' }, storage)
  assert.equal(deleteSavedRoadmap(demoRoadmap.id, storage), true)
  assert.equal(getSavedRoadmap(demoRoadmap.id, storage), null)
  assert.equal(listSavedRoadmaps(storage).length, 1)
  assert.ok(getSavedRoadmap('second', storage))
})

test('Delete unknown roadmap without changing data', () => {
  const storage = memoryStorage()
  saveRoadmap(demoRoadmap, storage)
  assert.equal(deleteSavedRoadmap('unknown', storage), false)
  assert.equal(listSavedRoadmaps(storage).length, 1)
})

test('Failed deletion preserves saved data', () => {
  const storage = memoryStorage()
  saveRoadmap(demoRoadmap, storage)
  storage.setItem = () => { throw new Error('Storage unavailable') }
  assert.throws(() => deleteSavedRoadmap(demoRoadmap.id, storage))
  assert.equal(listSavedRoadmaps(storage).length, 1)
})

test('Isolate saved roadmaps between workspaces', () => {
  const base = memoryStorage()
  const a = createRoadmapStorage('workspace-a', false, base)
  const b = createRoadmapStorage('workspace-b', false, base)

  saveRoadmap(demoRoadmap, a)
  assert.equal(listSavedRoadmaps(a).length, 1)
  assert.equal(listSavedRoadmaps(b).length, 0)
  assert.equal(getSavedRoadmap(demoRoadmap.id, b), null)
  assert.equal(deleteSavedRoadmap(demoRoadmap.id, b), false)
})

test('Separate development and production data', () => {
  const base = memoryStorage()
  const dev = createRoadmapStorage('workspace-a', true, base)
  const prod = createRoadmapStorage('workspace-a', false, base)

  saveRoadmap(demoRoadmap, dev)
  assert.equal(listSavedRoadmaps(dev).length, 1)
  assert.equal(listSavedRoadmaps(prod).length, 0)
})

test('Preserve legacy storage without assigning ownership', () => {
  const base = memoryStorage()
  saveRoadmap(demoRoadmap, base)

  const scoped = createRoadmapStorage('workspace-a', false, base)
  assert.equal(listSavedRoadmaps(scoped).length, 0)
  assert.equal(listSavedRoadmaps(base).length, 1)
})

test('Reject missing workspace without writing shared data', () => {
  const base = memoryStorage()
  const scoped = createRoadmapStorage(null, false, base)

  assert.throws(() => saveRoadmap(demoRoadmap, scoped))
  assert.equal(listSavedRoadmaps(base).length, 0)
})

test('Preserve demo identity when duplicating', () => {
  const storage = memoryStorage()
  saveRoadmap(demoRoadmap, storage)
  const copy = duplicateRoadmap(demoRoadmap.id, storage)
  assert.equal(copy.isDemo, true)
  assert.equal(copy.setup, null)
})

test('Persist valid original setup for regeneration', () => {
  const storage = memoryStorage()
  const roadmap = { ...demoRoadmap, id: 'real-roadmap' }
  const setup = {
    targetCareer: 'AI Engineer',
    timeline: '6 months',
    studyHours: 10,
    preferences: ['Projects']
  }

  const result = saveRoadmap(roadmap, storage, { setup })
  assert.deepEqual(result.record.setup, setup)
  assert.deepEqual(getSavedRoadmap(roadmap.id, storage).setup, setup)
  assert.deepEqual(duplicateRoadmap(roadmap.id, storage).setup, setup)
})

test('Reject stale save without overwriting newer edits', () => {
  const storage = memoryStorage()
  const first = saveRoadmap(demoRoadmap, storage).record
  const newer = { ...demoRoadmap, title: 'Newer edits' }
  saveRoadmap(newer, storage)

  assert.throws(
    () => saveRoadmap(demoRoadmap, storage, {
      expectedRecord: first
    }),
    { code: 'SAVE_CONFLICT' }
  )
  assert.equal(
    getSavedRoadmap(demoRoadmap.id, storage).roadmap.title,
    'Newer edits'
  )
})

test('Do not resurrect a deleted roadmap from stale editor', () => {
  const storage = memoryStorage()
  const first = saveRoadmap(demoRoadmap, storage).record
  deleteSavedRoadmap(demoRoadmap.id, storage)

  assert.throws(
    () => saveRoadmap(demoRoadmap, storage, {
      expectedRecord: first
    }),
    { code: 'SAVE_CONFLICT' }
  )
  assert.equal(listSavedRoadmaps(storage).length, 0)
})

test('Prevent new session from overwriting an existing roadmap', () => {
  const storage = memoryStorage()
  saveRoadmap(demoRoadmap, storage)

  assert.throws(
    () => saveRoadmap(demoRoadmap, storage, {
      expectedRecord: null
    }),
    { code: 'SAVE_CONFLICT' }
  )
})
