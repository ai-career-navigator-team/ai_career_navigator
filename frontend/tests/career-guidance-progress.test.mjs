import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, ws: false }
})

after(() => server.close())

const {
  createProgressKey,
  validateGuidanceProgress,
  createGuidanceProgressStore
} = await server.ssrLoadModule(
  '/src/services/careerGuidance/careerGuidanceProgress.js'
)

const identity = {
  workspaceId: 'workspace-a',
  sourceAssessmentId: 'assessment-a',
  guidanceId: 'guidance-a',
  createdAt: '2026-09-30T12:00:00Z',
  section: 'goals',
  entries: [{ id: 'goal-1', title: 'Recommended goal' }]
}

const empty = () => ({
  personalEntries: [],
  completed: [],
  priorities: []
})

function createRepository() {
  const records = new Map()
  let revision = 0
  let deleted = false

  const key = (workspace, assessment) =>
    JSON.stringify([workspace, assessment])

  return {
    remove() {
      deleted = true
      records.clear()
    },

    async readGuidanceProgress(workspace, assessment, signal) {
      signal?.throwIfAborted()
      if (deleted) throw new Error('Deleted assessment')
      return structuredClone(
        records.get(key(workspace, assessment)) ?? []
      )
    },

    async writeGuidanceProgress(
      workspace, assessment, planKey,
      progress, expectedRevision, signal
    ) {
      signal?.throwIfAborted()
      if (deleted) throw new Error('Deleted assessment')

      const owner = key(workspace, assessment)
      const plans = records.get(owner) ?? []
      const previous = plans.find(plan => plan.key === planKey)

      if ((previous?.revision ?? null) !== expectedRevision) {
        throw new Error('Guidance progress has changed.')
      }

      const nextRevision = String(++revision)

      records.set(owner, structuredClone([
        ...plans.filter(plan => plan.key !== planKey),
        { key: planKey, revision: nextRevision, progress }
      ]))

      return nextRevision
    }
  }
}

test('progress keys isolate guidance identities and sections', () => {
  const first = createProgressKey(
    identity.guidanceId, identity.createdAt, 'goals'
  )

  assert.notEqual(first, createProgressKey(
    identity.guidanceId, identity.createdAt, 'skills'
  ))

  assert.notEqual(first, createProgressKey(
    'different-plan', identity.createdAt, 'goals'
  ))

  assert.throws(() => createProgressKey(
    '', identity.createdAt, 'goals'
  ))
})

test('personal entries and completion are validated', () => {
  const progress = {
    ...empty(),
    personalEntries: [{ id: 'personal-1', title: 'Learn AI' }],
    completed: [
      'recommended:goal-1',
      'personal:personal-1',
      'unknown',
      'recommended:goal-1'
    ]
  }

  const result = validateGuidanceProgress(
    progress, 'goals', identity.entries
  )

  assert.deepEqual(result.completed, [
    'recommended:goal-1',
    'personal:personal-1'
  ])

  assert.throws(() => validateGuidanceProgress({
    ...empty(),
    personalEntries: [{ id: 'a', title: ' ' }]
  }, 'goals', identity.entries))
})

test('skills preserve valid priorities and reject personal entries', () => {
  const result = validateGuidanceProgress({
    ...empty(),
    priorities: [
      ['recommended:goal-1', 'high'],
      ['unknown', 'low']
    ]
  }, 'skills', identity.entries)

  assert.deepEqual(result.priorities, [
    ['recommended:goal-1', 'high']
  ])

  assert.throws(() => validateGuidanceProgress({
    ...empty(),
    priorities: [['recommended:goal-1', 'invalid']]
  }, 'skills', identity.entries))

  assert.throws(() => validateGuidanceProgress({
    ...empty(),
    personalEntries: [{ id: 'a', title: 'A' }]
  }, 'skills', identity.entries))
})

test('progress reloads through a new store instance', async () => {
  const repository = createRepository()
  const store = createGuidanceProgressStore({
    ...identity, repository
  })

  const progress = {
    ...empty(),
    completed: ['recommended:goal-1']
  }

  const revision = await store.save(progress, null)

  const reopened = createGuidanceProgressStore({
    ...identity, repository
  })

  assert.deepEqual(await reopened.load(), {
    revision, progress
  })
})

test('stale revisions cannot overwrite newer progress', async () => {
  const repository = createRepository()
  const store = createGuidanceProgressStore({
    ...identity, repository
  })

  const progress = {
    ...empty(),
    completed: ['recommended:goal-1']
  }

  await store.save(progress, null)

  await assert.rejects(
    store.save(empty(), null),
    /changed/
  )

  assert.deepEqual((await store.load()).progress, progress)
})

test('workspace, assessment, guidance and section remain isolated', async () => {
  const repository = createRepository()
  const store = createGuidanceProgressStore({
    ...identity, repository
  })

  await store.save({
    ...empty(),
    completed: ['recommended:goal-1']
  }, null)

  for (const replacement of [
    { workspaceId: 'workspace-b' },
    { sourceAssessmentId: 'assessment-b' },
    { guidanceId: 'guidance-b' },
    { section: 'actionPlan' }
  ]) {
    const other = createGuidanceProgressStore({
      ...identity, ...replacement, repository
    })

    assert.deepEqual(await other.load(), {
      revision: null,
      progress: empty()
    })
  }
})

test('deleted assessments reject subsequent reads and writes', async () => {
  const repository = createRepository()
  const store = createGuidanceProgressStore({
    ...identity, repository
  })

  const revision = await store.save(empty(), null)
  repository.remove()

  await assert.rejects(store.load(), /Deleted/)
  await assert.rejects(
    store.save(empty(), revision), /Deleted/
  )
})

test('cancelled requests cannot read or save progress', async () => {
  const repository = createRepository()
  const store = createGuidanceProgressStore({
    ...identity, repository
  })

  const controller = new AbortController()
  controller.abort()

  await assert.rejects(
    store.load(controller.signal),
    { name: 'AbortError' }
  )

  await assert.rejects(
    store.save(empty(), null, controller.signal),
    { name: 'AbortError' }
  )
})
