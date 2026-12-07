import test, { beforeEach, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import {
  careerMatchHistoryRepository as repo,
  getMatchHistoryStorageKey
} from './careerMatchHistoryRepository.js'
import { resolveHistoryComparison } from './careerMatchHistoryComparison.js'

const a = { email: 'test-a@example.com' }
const b = { email: 'test-b@example.com' }

let storage
let original
let failWrite
let failRemove

beforeEach(() => {
  storage = new Map()
  failWrite = false
  failRemove = false
  original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => {
        if (failWrite) throw new Error('Write failed')
        storage.set(key, String(value))
      },
      removeItem: key => {
        if (failRemove) throw new Error('Removal failed')
        storage.delete(key)
      }
    }
  })

  repo.save(a, generation('first', 1))
  repo.save(a, generation('second', 2))
  repo.save(b, generation('other', 3))
})

afterEach(() => {
  if (original) {
    Object.defineProperty(globalThis, 'localStorage', original)
  } else {
    delete globalThis.localStorage
  }
})

function generation(id, day) {
  return {
    id,
    generatedAt: `2026-12-0${day}T10:00:00Z`,
    source: 'connected',
    matches: [{
      id: 'ai-engineer',
      name: 'AI Engineer',
      demoCompatibilityPercent: 90
    }]
  }
}

test('delete selected result', () => {
  assert.deepEqual(repo.remove(a, 'first'), {
    removed: true, remainingCount: 1
  })
  assert.deepEqual(repo.list(a).map(x => x.id), ['second'])
})

test('preserve remaining snapshot', () => {
  const before = repo.list(a)[0]
  repo.remove(a, 'first')
  assert.deepEqual(repo.list(a)[0], before)
})

test('missing result is safe', () => {
  assert.deepEqual(repo.remove(a, 'missing'), {
    removed: false, remainingCount: 2
  })
})

test('reject invalid identifiers', () => {
  for (const id of ['', ' ', null, undefined, 123]) {
    assert.throws(() => repo.remove(a, id))
  }
  assert.equal(repo.list(a).length, 2)
})

test('clear all history', () => {
  assert.deepEqual(repo.clear(a), {
    removedCount: 2, remainingCount: 0
  })
  assert.deepEqual(repo.list(a), [])
})

test('clear empty history', () => {
  repo.clear(a)
  assert.deepEqual(repo.clear(a), {
    removedCount: 0, remainingCount: 0
  })
})

test('individual deletion isolates profiles', () => {
  const before = repo.list(b)
  repo.remove(a, 'first')
  assert.deepEqual(repo.list(b), before)
})

test('clear isolates profiles', () => {
  const before = repo.list(b)
  repo.clear(a)
  assert.deepEqual(repo.list(b), before)
})

test('reject guest deletion', () => {
  assert.throws(() => repo.remove({}, 'first'))
  assert.throws(() => repo.clear({}))
  assert.equal(repo.list(a).length, 2)
})

test('preserve corrupted storage', () => {
  const key = getMatchHistoryStorageKey(a)
  storage.set(key, '{invalid')
  assert.throws(() => repo.remove(a, 'first'))
  assert.throws(() => repo.clear(a))
  assert.equal(storage.get(key), '{invalid')
})

test('failed write preserves history', () => {
  const before = repo.list(a)
  failWrite = true
  assert.throws(() => repo.remove(a, 'first'))
  assert.deepEqual(repo.list(a), before)
})

test('failed clear preserves history', () => {
  const before = repo.list(a)
  failRemove = true
  assert.throws(() => repo.clear(a))
  assert.deepEqual(repo.list(a), before)
})

test('preserve unrelated storage', () => {
  storage.set('current-matches-test', 'current')
  storage.set('saved-careers-test', 'favorites')
  repo.remove(a, 'first')
  repo.clear(a)
  assert.equal(storage.get('current-matches-test'), 'current')
  assert.equal(storage.get('saved-careers-test'), 'favorites')
})

test('deletion invalidates historical comparison', () => {
  assert.ok(resolveHistoryComparison(
    ['first', 'second'], repo.list(a)
  ))
  repo.remove(a, 'first')
  assert.equal(resolveHistoryComparison(
    ['first', 'second'], repo.list(a)
  ), null)
})

test('clear invalidates historical comparison', () => {
  repo.clear(a)
  assert.equal(resolveHistoryComparison(
    ['first', 'second'], repo.list(a)
  ), null)
})

test('generate history again after clearing', () => {
  repo.clear(a)
  repo.save(a, generation('new', 7))
  assert.deepEqual(repo.list(a).map(x => x.id), ['new'])
})
