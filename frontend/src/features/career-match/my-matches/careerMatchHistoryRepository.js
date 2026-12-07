import {
  createMatchHistorySnapshot,
  MATCH_HISTORY_SCHEMA_VERSION
} from './careerMatchHistoryModel.js'

import {
  getCareerComparisonProfileKey
} from './careerComparisonUtils.js'

const STORAGE_PREFIX = 'ai-career-match:history:v1:'

export function getMatchHistoryStorageKey(profile) {
  const scope = getCareerComparisonProfileKey(profile)

  if (scope === 'guest') {
    throw new Error('An identified profile is required for Match History.')
  }

  return STORAGE_PREFIX + encodeURIComponent(scope)
}

function getStorage() {
  if (!globalThis.localStorage) {
    throw new Error('Match History storage is unavailable.')
  }

  return globalThis.localStorage
}

function list(profile) {
  const key = getMatchHistoryStorageKey(profile)
  const raw = getStorage().getItem(key)

  if (raw === null) return []

  const records = JSON.parse(raw)

  if (!Array.isArray(records)) {
    throw new Error('Invalid Match History data.')
  }

  const ids = new Set()

  return records.map(record => {
    if (
      record?.schemaVersion !== MATCH_HISTORY_SCHEMA_VERSION ||
      ids.has(record.id)
    ) {
      throw new Error('Invalid Match History record.')
    }

    const snapshot = createMatchHistorySnapshot(record)
    ids.add(snapshot.id)

    return snapshot
  }).sort((a, b) =>
    b.generatedAt.localeCompare(a.generatedAt)
  )
}

function save(profile, result) {
  const snapshot = createMatchHistorySnapshot({
    id: result.id,
    generatedAt: result.generatedAt,
    source: result.source,
    matches: result.matches
  })

  const records = list(profile)
  const existing = records.find(record => record.id === snapshot.id)

  if (existing) {
    if (JSON.stringify(existing) !== JSON.stringify(snapshot)) {
      throw new Error('Conflicting Match History identifier.')
    }

    return existing
  }

  getStorage().setItem(
    getMatchHistoryStorageKey(profile),
    JSON.stringify([snapshot, ...records])
  )

  return snapshot
}

// STEP 02.11 — History Deletion System

function remove(profile, historyId) {
  if (
    typeof historyId !== 'string' ||
    !historyId.trim()
  ) {
    throw new Error('Invalid Match History identifier.')
  }

  const key = getMatchHistoryStorageKey(profile)
  const records = list(profile)

  const remaining = records.filter(
    record => record.id !== historyId
  )

  if (remaining.length === records.length) {
    return {
      removed: false,
      remainingCount: records.length
    }
  }

  getStorage().setItem(
    key,
    JSON.stringify(remaining)
  )

  return {
    removed: true,
    remainingCount: remaining.length
  }
}

function clear(profile) {
  const key = getMatchHistoryStorageKey(profile)
  const records = list(profile)

  if (records.length === 0) {
    return {
      removedCount: 0,
      remainingCount: 0
    }
  }

  getStorage().removeItem(key)

  return {
    removedCount: records.length,
    remainingCount: 0
  }
}

export const careerMatchHistoryRepository = {
  list,
  save,
  remove,
  clear
}