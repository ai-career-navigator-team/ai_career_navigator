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
  calculateRoadmapHours
} from '../models/roadmapResponse.js'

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

test('Reject unsafe resource URLs', () => {
  const roadmap = fixture()
  roadmap.phases[0].milestones[0].tasks[0].resources[0].url =
    'javascript:alert(1)'

  assert.ok(validateRoadmapResponse(roadmap).length)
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
