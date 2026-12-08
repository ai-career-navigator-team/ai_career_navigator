
import test from 'node:test'
import assert from 'node:assert/strict'
import { summarizeSavedRoadmaps, selectProgressRecords } from '../models/roadmapProgress.js'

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


test('Calculate milestone completion and estimated hours', () => {
  const roadmap = {
    phases: [{
      milestones: [
        {
          tasks: [
            { status: 'completed', estimatedHours: 4 },
            { status: 'completed', estimatedHours: 2 }
          ]
        },
        {
          tasks: [
            { status: 'in-progress', estimatedHours: 3 },
            { status: 'not-started', estimatedHours: 5 }
          ]
        }
      ]
    }]
  }

  const result = summarizeSavedRoadmaps([{ roadmap }])

  assert.equal(result.totalMilestones, 2)
  assert.equal(result.completedMilestones, 1)
  assert.equal(result.totalHours, 14)
  assert.equal(result.completedHours, 6)
  assert.equal(result.remainingHours, 8)
  assert.equal(result.inProgressTasks, 1)
  assert.equal(result.notStartedTasks, 1)
})

test('Empty collection has zero milestone and hour totals', () => {
  const result = summarizeSavedRoadmaps([])
  assert.equal(result.totalMilestones, 0)
  assert.equal(result.completedMilestones, 0)
  assert.equal(result.totalHours, 0)
  assert.equal(result.completedHours, 0)
  assert.equal(result.remainingHours, 0)
})

test('Completed roadmap has no remaining estimated hours', () => {
  const roadmap = makeRoadmap(['completed'])
  roadmap.phases[0].milestones[0].tasks[0].estimatedHours = 2.5

  const result = summarizeSavedRoadmaps([{ roadmap }])

  assert.equal(result.completedMilestones, 1)
  assert.equal(result.completedHours, 2.5)
  assert.equal(result.remainingHours, 0)
})

test('Reverting a task recalculates milestone and hour totals', () => {
  const roadmap = makeRoadmap(['completed'])
  const task = roadmap.phases[0].milestones[0].tasks[0]
  task.estimatedHours = 4

  const before = summarizeSavedRoadmaps([{ roadmap }])
  task.status = 'not-started'
  const after = summarizeSavedRoadmaps([{ roadmap }])

  assert.equal(before.completedHours, 4)
  assert.equal(after.completedHours, 0)
  assert.equal(after.completedMilestones, 0)
  assert.equal(after.remainingHours, 4)
})


test('Exclude development demos from personal progress', () => {
  const records = [
    { roadmap: { id: 'real-roadmap' } },
    { roadmap: { id: 'demo-ai-engineer' } },
    { roadmap: { id: 'demo-copy' }, isDemo: true }
  ]

  assert.deepEqual(
    selectProgressRecords(records),
    [records[0]]
  )
})

test('Allow explicit development demo preview', () => {
  const records = [
    { roadmap: { id: 'real-roadmap' } },
    { roadmap: { id: 'demo-copy' }, isDemo: true }
  ]

  assert.deepEqual(
    selectProgressRecords(records, true),
    records
  )
})

test('Demo filtering does not mutate saved records', () => {
  const records = [
    { roadmap: { id: 'demo-ai-engineer' } }
  ]

  const before = structuredClone(records)

  assert.deepEqual(selectProgressRecords(records), [])
  assert.deepEqual(records, before)
})
