
import test from 'node:test'
import assert from 'node:assert/strict'
import { summarizeSavedRoadmaps } from '../models/roadmapProgress.js'

function makeRoadmap(statuses) {
  return {
    phases: [{
      milestones: [{
        tasks: statuses.map(status => ({ status }))
      }]
    }]
  }
}

test('Empty progress dashboard', () => {
  const result = summarizeSavedRoadmaps([])
  assert.equal(result.totalRoadmaps, 0)
  assert.equal(result.totalTasks, 0)
  assert.equal(result.percentage, 0)
})

test('Calculate progress from saved roadmap tasks', () => {
  const roadmap = makeRoadmap([
    ...Array(15).fill('completed'),
    ...Array(3).fill('in-progress'),
    ...Array(30).fill('not-started')
  ])

  const result = summarizeSavedRoadmaps([{ roadmap }])

  assert.equal(result.totalRoadmaps, 1)
  assert.equal(result.totalTasks, 48)
  assert.equal(result.completedTasks, 15)
  assert.equal(result.percentage, 31)
  assert.equal(result.activeRoadmaps, 1)
})

test('Weight progress by tasks across different roadmaps', () => {
  const large = makeRoadmap([
    ...Array(15).fill('completed'),
    ...Array(33).fill('not-started')
  ])

  const small = makeRoadmap(['completed'])

  const result = summarizeSavedRoadmaps([
    { roadmap: large },
    { roadmap: small }
  ])

  assert.equal(result.totalTasks, 49)
  assert.equal(result.completedTasks, 16)
  assert.equal(result.percentage, 33)
  assert.equal(result.completedRoadmaps, 1)
})

test('Do not mutate saved roadmap records', () => {
  const records = [{
    roadmap: makeRoadmap(['completed', 'not-started'])
  }]

  const before = structuredClone(records)

  summarizeSavedRoadmaps(records)

  assert.deepEqual(records, before)
})
