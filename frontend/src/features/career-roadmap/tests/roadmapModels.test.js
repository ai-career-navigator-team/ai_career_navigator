import test from 'node:test'
import assert from 'node:assert/strict'

import {
  createRoadmapRequest,
  validateRoadmapRequest,
  ROADMAP_TYPES
} from '../models/roadmapRequest.js'

import {
  validateRoadmapResponse,
  calculateRoadmapProgress,
  calculateRoadmapHours,
  getRoadmapTasks,
  parseRoadmapResourceUrl,
  TASK_STATUS,
  updateRoadmapTaskStatus
} from '../models/roadmapResponse.js'

import { demoRoadmap } from '../fixtures/demoRoadmap.js'

const baseForm = {
  timeline: '6 months',
  studyHours: '8',
  preferences: ['Video courses'],
  skills: ['Python', 'Python', ' React ']
}

const setups = {
  [ROADMAP_TYPES.CAREER_PATH]: {
    targetCareer: 'AI Engineer'
  },
  [ROADMAP_TYPES.CAREER_TRANSITION]: {
    currentCareer: 'Designer',
    targetCareer: 'AI Engineer'
  },
  [ROADMAP_TYPES.CAREER_GROWTH]: {
    currentCareer: 'Software Engineering',
    currentPosition: 'Junior Developer',
    targetPosition: 'Senior Developer'
  },
  [ROADMAP_TYPES.CUSTOM]: {
    roadmapName: 'Learn AI',
    category: 'Skill development',
    mainGoal: 'Learn machine learning',
    currentSituation: 'Beginner',
    desiredOutcome: 'Build AI projects'
  }
}

for (const [type, setup] of Object.entries(setups)) {
  test(`Valid request: ${type}`, () => {
    const result = createRoadmapRequest(type, {
      ...baseForm,
      ...setup
    })

    assert.equal(result.success, true)
    assert.equal(result.data.type, type)
    assert.equal(result.data.schemaVersion, 1)
    assert.equal(result.data.setup.studyHours, 8)
    assert.deepEqual(result.data.setup.skills, ['Python', 'React'])
  })
}

test('Reject unsupported roadmap type', () => {
  assert.ok(validateRoadmapRequest('invalid', baseForm).type)
})

test('Reject missing required fields', () => {
  assert.ok(validateRoadmapRequest('career-path', baseForm).targetCareer)
})

test('Reject invalid study hours', () => {
  for (const hours of [0, 81, -1, 2.5, 'invalid']) {
    const errors = validateRoadmapRequest('career-path', {
      ...baseForm,
      targetCareer: 'AI Engineer',
      studyHours: hours
    })

    assert.ok(errors.studyHours)
  }
})

test('Reject empty learning preferences', () => {
  const errors = validateRoadmapRequest('career-path', {
    ...baseForm,
    targetCareer: 'AI Engineer',
    preferences: []
  })

  assert.ok(errors.preferences)
})

function fixture() {
  return {
    schemaVersion: 1,
    id: 'roadmap-1',
    type: 'career-path',
    title: 'AI Engineer',
    description: 'Test roadmap fixture',
    duration: '6 months',
    phases: [{
      id: 'phase-1',
      title: 'Foundations',
      description: 'Learn the basics',
      milestones: [{
        id: 'milestone-1',
        title: 'Python fundamentals',
        tasks: [{
          id: 'task-1',
          title: 'Learn Python',
          description: 'Complete Python exercises',
          estimatedHours: 10,
          status: 'completed',
          resources: [{
            title: 'Python documentation',
            url: 'https://docs.python.org/3/'
          }]
        }, {
          id: 'task-2',
          title: 'Build a project',
          description: 'Create a small application',
          estimatedHours: 15,
          status: 'not-started',
          resources: []
        }]
      }]
    }]
  }
}

test('Accept valid roadmap response', () => {
  assert.deepEqual(validateRoadmapResponse(fixture()), [])
})

test('Reject unsupported schema version', () => {
  const roadmap = fixture()
  roadmap.schemaVersion = 999
  assert.ok(validateRoadmapResponse(roadmap).length)
})

test('Reject duplicate IDs', () => {
  const roadmap = fixture()
  roadmap.phases[0].id = roadmap.id
  assert.ok(validateRoadmapResponse(roadmap).length)
})

test('Reject invalid task status', () => {
  const roadmap = fixture()
  roadmap.phases[0].milestones[0].tasks[0].status = 'invalid'
  assert.ok(validateRoadmapResponse(roadmap).length)
})

test('Parse HTTPS resource URLs and extract the normalized hostname', () => {
  const url = parseRoadmapResourceUrl('HTTPS://DOCS.PYTHON.ORG:8443/3/?q=a%20b')

  assert.equal(url.hostname, 'docs.python.org')
  assert.equal(url.href, 'https://docs.python.org:8443/3/?q=a%20b')
})

for (const value of [
  null,
  {},
  '',
  'docs.python.org/3/',
  'https:/docs.python.org/3/',
  'https:///docs.python.org/3/',
  'https://',
  'https://some host.example',
  'https://example.com:bad',
  'https://exam\tple.com',
  'https://example.com\\path',
  'http://docs.python.org/3/',
  'javascript:alert(1)',
  'data:text/html,hello',
  'https://docs.python.org@other.example/',
  'https://user:pass@docs.python.org/',
  'https://@docs.python.org/'
]) {
  test(`Reject invalid resource URL ${JSON.stringify(value)}`, () => {
    const roadmap = fixture()
    getRoadmapTasks(roadmap)[0].resources[0].url = value

    assert.equal(parseRoadmapResourceUrl(value), null)
    assert.deepEqual(validateRoadmapResponse(roadmap), [
      'phases[0].milestones[0].tasks[0].resources[0].url must be a valid HTTPS URL.'
    ])
  })
}

test('Validate empty, single and multiple resources and preserve them on status updates', () => {
  const roadmap = fixture()
  const [single, empty] = getRoadmapTasks(roadmap)
  assert.deepEqual([single.resources.length, empty.resources.length], [1, 0])
  assert.deepEqual(validateRoadmapResponse(roadmap), [])

  empty.resources = [
    { title: 'Python Tutorial', url: 'https://docs.python.org/3/tutorial/' },
    { title: 'Python Standard Library', url: 'https://docs.python.org/3/library/' }
  ]
  assert.deepEqual(validateRoadmapResponse(roadmap), [])

  const updated = updateRoadmapTaskStatus(roadmap, empty.id, TASK_STATUS.IN_PROGRESS)
  const [updatedSingle, updatedMultiple] = getRoadmapTasks(updated)
  assert.equal(updatedSingle.resources, single.resources)
  assert.equal(updatedMultiple.resources, empty.resources)
  assert.equal(updatedMultiple.resources.length, 2)
})

test('Calculate roadmap progress', () => {
  assert.deepEqual(calculateRoadmapProgress(fixture()), {
    totalTasks: 2,
    completedTasks: 1,
    inProgressTasks: 0,
    remainingTasks: 1,
    percentage: 50
  })
})

test('Calculate estimated learning hours', () => {
  assert.equal(calculateRoadmapHours(fixture()), 25)
})

test('Calculate empty roadmap progress', () => {
  assert.equal(calculateRoadmapProgress({ phases: [] }).percentage, 0)
})

test('Reject invalid response', () => {
  assert.ok(validateRoadmapResponse(null).length)
})

for (const from of Object.values(TASK_STATUS)) {
  for (const to of Object.values(TASK_STATUS)) {
    test(`Update task status from ${from} to ${to}`, () => {
      const roadmap = fixture()
      const [task] = getRoadmapTasks(roadmap)
      task.status = from

      const updated = updateRoadmapTaskStatus(roadmap, task.id, to)

      assert.equal(getRoadmapTasks(updated)[0].status, to)
      assert.equal(task.status, from)
      assert.equal(updated === roadmap, from === to)
    })
  }
}

test('Keep the same roadmap for an unsupported status or unknown task ID', () => {
  const roadmap = fixture()

  assert.equal(updateRoadmapTaskStatus(roadmap, 'task-1', 'invalid'), roadmap)
  assert.equal(updateRoadmapTaskStatus(roadmap, 'unknown', TASK_STATUS.COMPLETED), roadmap)
})

test('Preserve roadmap metadata, task properties and unrelated demo branches', () => {
  const snapshot = structuredClone(demoRoadmap)
  const [task, sibling] = getRoadmapTasks(demoRoadmap)
  const updated = updateRoadmapTaskStatus(demoRoadmap, task.id, TASK_STATUS.NOT_STARTED)
  const [updatedTask, updatedSibling] = getRoadmapTasks(updated)

  assert.deepEqual(demoRoadmap, snapshot)
  assert.deepEqual(updatedTask, { ...task, status: TASK_STATUS.NOT_STARTED })
  assert.equal(updatedTask.resources, task.resources)
  assert.equal(updatedSibling, sibling)
  assert.equal(updated.phases[1], demoRoadmap.phases[1])
  assert.equal(updated.phases[0].milestones[1], demoRoadmap.phases[0].milestones[1])

  const { phases, ...metadata } = demoRoadmap
  assert.deepEqual(updated, { ...metadata, phases: [updated.phases[0], ...phases.slice(1)] })
})

test('Apply consecutive updates independently and recalculate progress', () => {
  const roadmap = fixture()
  const reverted = updateRoadmapTaskStatus(roadmap, 'task-1', TASK_STATUS.IN_PROGRESS)
  const completed = updateRoadmapTaskStatus(reverted, 'task-2', TASK_STATUS.COMPLETED)

  assert.deepEqual(calculateRoadmapProgress(reverted), {
    totalTasks: 2,
    completedTasks: 0,
    inProgressTasks: 1,
    remainingTasks: 2,
    percentage: 0
  })
  assert.deepEqual(calculateRoadmapProgress(completed), {
    totalTasks: 2,
    completedTasks: 1,
    inProgressTasks: 1,
    remainingTasks: 1,
    percentage: 50
  })
  assert.deepEqual(getRoadmapTasks(roadmap).map(task => task.status), [
    TASK_STATUS.COMPLETED,
    TASK_STATUS.NOT_STARTED
  ])
  assert.equal(calculateRoadmapHours(completed), calculateRoadmapHours(roadmap))
})
