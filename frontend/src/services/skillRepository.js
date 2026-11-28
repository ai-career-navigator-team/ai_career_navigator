import { skillNameKey, updateSkill, validateSkillForm } from '../components/my-skills/profile/skillModel.js'

const databaseName = 'ai-career-skills'
const databaseVersion = 1
const storeName = 'skills'
const changesChannel = 'ai-career-skills:changes'

function openChangesChannel() {
  try {
    return typeof window === 'undefined' ? null : new BroadcastChannel(changesChannel)
  } catch {
    return null
  }
}

function notifyChange(scope) {
  const channel = openChangesChannel()
  try {
    channel?.postMessage(scope)
  } catch {
    // The storage transaction is already committed. Readers can refresh on focus.
  } finally {
    channel?.close()
  }
}

class SkillStorageError extends Error {
  constructor(code) {
    super(code)
    this.name = 'SkillStorageError'
    this.code = code
  }
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    let request
    try {
      request = globalThis.indexedDB.open(databaseName, databaseVersion)
    } catch {
      reject(new SkillStorageError('unavailable'))
      return
    }

    let blocked = false
    request.onupgradeneeded = event => {
      if (event.oldVersion < 1) {
        const store = request.result.createObjectStore(storeName, { keyPath: 'sequence', autoIncrement: true })
        store.createIndex('byScope', 'scope')
        store.createIndex('byScopeAndId', ['scope', 'id'], { unique: true })
        store.createIndex('byScopeAndName', ['scope', 'nameKey'], { unique: true })
      }
    }
    request.onblocked = () => {
      blocked = true
      reject(new SkillStorageError('unavailable'))
    }
    request.onerror = () => reject(new SkillStorageError('unavailable'))
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => db.close()
      if (blocked) db.close()
      else resolve(db)
    }
  })
}

async function run(scope, mode, operation) {
  if (typeof scope !== 'string' || !scope.trim()) throw new SkillStorageError('invalid-scope')
  const db = await openDatabase()
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, mode)
      let result
      let failure
      function abort(reason) {
        failure = typeof reason === 'string' ? new SkillStorageError(reason) : reason
        transaction.abort()
      }

      transaction.oncomplete = () => resolve(result)
      transaction.onabort = () => {
        const error = transaction.error
        reject(failure ?? (error?.name === 'ConstraintError' ? new SkillStorageError('duplicate') : error ?? new SkillStorageError('aborted')))
      }
      try {
        operation(transaction.objectStore(storeName), value => { result = value }, abort)
      } catch (error) {
        abort(error)
      }
    })
  } finally {
    db.close()
  }
}

function findRecord(store, scope, id, onFound) {
  const request = store.index('byScopeAndId').get([scope, id])
  request.onsuccess = () => onFound(request.result)
}

function changeRecord(scope, id, expectedRevision, change) {
  return run(scope, 'readwrite', (store, result, abort) => {
    findRecord(store, scope, id, record => {
      if (!record || record.skill.revision !== expectedRevision) {
        abort('conflict')
        return
      }
      try {
        change(store, record, result, abort)
      } catch (error) {
        abort(error)
      }
    })
  })
}

export const skillRepository = {
  subscribe(scope, onChange) {
    const channel = openChangesChannel()
    if (!channel) return () => {}
    channel.onmessage = ({ data }) => {
      if (data === scope) onChange()
    }
    return () => channel.close()
  },

  list(scope) {
    return run(scope, 'readonly', (store, result, abort) => {
      const request = store.index('byScope').getAll(scope)
      request.onsuccess = () => {
        const skills = request.result.map(record => record.skill)
        if (skills.some(skill => !skill || typeof skill.id !== 'string' || typeof skill.name !== 'string')) {
          abort('invalid-record')
          return
        }
        result(skills)
      }
    })
  },

  getById(scope, id) {
    return run(scope, 'readonly', (store, result) => {
      findRecord(store, scope, id, record => result(record?.skill ?? null))
    })
  },

  async create(scope, skill) {
    const { values, errors } = validateSkillForm(skill, [])
    if (Object.keys(errors).length || typeof skill.id !== 'string' || !skill.id.trim()) {
      throw new SkillStorageError('invalid-skill')
    }
    const timestamp = new Date().toISOString()
    const saved = {
      ...values, id: skill.id, assessment: skill.assessment ?? null,
      createdAt: timestamp, updatedAt: timestamp, revision: 1,
    }
    await run(scope, 'readwrite', store => {
      store.add({ scope, id: saved.id, nameKey: skillNameKey(saved.name), skill: saved })
    })
    notifyChange(scope)
    return saved
  },

  async update(scope, id, expectedRevision, fields) {
    const updated = await changeRecord(scope, id, expectedRevision, (store, record, result, abort) => {
      const [edited] = updateSkill([record.skill], id, fields)
      if (edited === record.skill) {
        abort('invalid-skill')
        return
      }
      const saved = {
        ...edited, updatedAt: new Date().toISOString(),
        revision: record.skill.revision + 1,
      }
      store.put({ ...record, nameKey: skillNameKey(saved.name), skill: saved })
      result(saved)
    })
    notifyChange(scope)
    return updated
  },

  async remove(scope, id, expectedRevision) {
    await changeRecord(scope, id, expectedRevision, (store, record) => {
      store.delete(record.sequence)
    })
    notifyChange(scope)
  },
}
