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

export function saveRoadmap(roadmap, storage = globalThis.localStorage) {
  if (validateRoadmapResponse(roadmap).length > 0) {
    throw new Error('Invalid roadmap.')
  }

  const records = listSavedRoadmaps(storage)
  const index = records.findIndex(record => record.roadmap.id === roadmap.id)
  const now = new Date().toISOString()

  const record = {
    version: 1,
    roadmap: structuredClone(roadmap),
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
