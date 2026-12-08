import { createRoadmapRequest } from '../features/career-roadmap/models/roadmapRequest.js'
import {
  validateRoadmapResponse
} from '../features/career-roadmap/models/roadmapResponse.js'

const STORAGE_KEY = 'ai-career-roadmaps-v1'

export function listSavedRoadmaps(storage = globalThis.localStorage) {
  const raw = storage.getItem(STORAGE_KEY)
  if (raw === null) return []

  const records = JSON.parse(raw)

  if (!Array.isArray(records) || records.some(record =>
    !record ||
    record.version !== 1 ||
    validateRoadmapResponse(record.roadmap).length > 0 ||
    !Number.isFinite(Date.parse(record.createdAt)) ||
    !Number.isFinite(Date.parse(record.updatedAt))
  )) {
    throw new Error('Invalid saved roadmap storage.')
  }

  return records
}

export function getSavedRoadmap(id, storage = globalThis.localStorage) {
  return listSavedRoadmaps(storage)
    .find(record => record.roadmap.id === id) ?? null
}

export function saveRoadmap(
  roadmap,
  storage = globalThis.localStorage,
  options = {}
) {
  if (validateRoadmapResponse(roadmap).length > 0) {
    throw new Error('Invalid roadmap.')
  }

  const records = listSavedRoadmaps(storage)
  const index = records.findIndex(record => record.roadmap.id === roadmap.id)
  const previous = index >= 0 ? records[index] : null

  if (Object.hasOwn(options, 'expectedRecord') &&
      JSON.stringify(previous) !== JSON.stringify(options.expectedRecord)) {
    const error = new Error('Saved roadmap has changed.')
    error.code = 'SAVE_CONFLICT'
    throw error
  }

  const isDemo = Boolean(
    options.isDemo || previous?.isDemo ||
    roadmap.id === 'demo-ai-engineer'
  )

  const setup = options.setup ?? previous?.setup
  const request = isDemo ? null :
    createRoadmapRequest(roadmap.type, setup)

  const now = new Date().toISOString()

  const record = {
    version: 1,
    roadmap: structuredClone(roadmap),
    isDemo,
    setup: request?.success ? request.data.setup : null,
    createdAt: index >= 0 ? records[index].createdAt : now,
    updatedAt: now
  }

  if (index >= 0) {
    records[index] = record
  } else {
    records.push(record)
  }

  storage.setItem(STORAGE_KEY, JSON.stringify(records))

  return { record, updated: index >= 0 }
}

export function duplicateRoadmap(
  id,
  storage = globalThis.localStorage,
  createId = () => globalThis.crypto.randomUUID()
) {
  const original = getSavedRoadmap(id, storage)
  if (!original) throw new Error('Roadmap not found.')

  const roadmap = structuredClone(original.roadmap)
  roadmap.id = createId()
  roadmap.title += ' (Copy)'

  if (getSavedRoadmap(roadmap.id, storage)) {
    throw new Error('Duplicate roadmap ID.')
  }

  for (const phase of roadmap.phases) {
    phase.id = createId()
    for (const milestone of phase.milestones) {
      milestone.id = createId()
      for (const task of milestone.tasks) {
        task.id = createId()
        task.status = 'not-started'
      }
    }
  }

  return saveRoadmap(roadmap, storage, {
    expectedRecord: null,
    isDemo: original.isDemo || original.roadmap.id === 'demo-ai-engineer',
    setup: original.setup
  }).record
}

export function deleteSavedRoadmap(
  id,
  storage = globalThis.localStorage
) {
  const records = listSavedRoadmaps(storage)
  const remaining = records.filter(
    record => record.roadmap.id !== id
  )

  if (remaining.length === records.length) return false

  storage.setItem(STORAGE_KEY, JSON.stringify(remaining))
  return true
}

// Isolate local data without treating a browser workspace
// as an authenticated account.
export function createRoadmapStorage(
  workspace,
  development = false,
  storage = globalThis.localStorage
) {
  function scopedKey(key) {
    if (typeof workspace !== 'string' || !workspace.trim()) {
      throw new Error('Roadmap workspace unavailable.')
    }

    const environment = development ? 'development' : 'production'
    return `${key}:${environment}:${encodeURIComponent(workspace)}`
  }

  return {
    getItem: key => storage.getItem(scopedKey(key)),
    setItem: (key, value) => storage.setItem(scopedKey(key), value)
  }
}
