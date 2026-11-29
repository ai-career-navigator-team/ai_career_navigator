import { isCVWorkspaceActive, workspaceRevocationPrefix } from '../../../../services/cvWorkspace.js'
import { analysisRecord, cleanReport, readAnalysis, readSuggestion, suggestionRecord } from './analysisRecords.js'

const databaseName = 'ai-career-analysis'
function indexedOperation(storeName, workspaceId, mode, perform, authorize) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(databaseName, 1)
    let blocked = false
    open.onupgradeneeded = () => {
      if (blocked || !authorize(workspaceId)) { open.transaction.abort(); return }
      for (const name of ['analyses', 'suggestions']) {
        const store = open.result.createObjectStore(name, { keyPath: ['workspaceId', 'identity'] })
        store.createIndex('workspace', 'workspaceId')
      }
    }
    open.onblocked = () => { blocked = true; reject(new Error('Analysis storage is busy.')) }
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      if (blocked || !authorize(workspaceId)) { db.close(); reject(new Error('Workspace unavailable.')); return }
      const tx = db.transaction(storeName, mode)
      const store = tx.objectStore(storeName)
      let value
      let error
      const fail = reason => { error = reason; tx.abort() }
      function revoke(event) {
        if (event.key === workspaceRevocationPrefix + workspaceId && event.newValue) {
          try { fail(new Error('Workspace unavailable.')) } catch { /* A committed transaction is checked on completion. */ }
        }
      }
      window.addEventListener('storage', revoke)
      function close() { window.removeEventListener('storage', revoke); db.close() }
      tx.onabort = () => { close(); reject(error ?? tx.error ?? new Error('Analysis transaction was aborted.')) }
      tx.oncomplete = () => {
        close()
        if (authorize(workspaceId)) resolve(value)
        else reject(new Error('Workspace unavailable.'))
      }
      const all = store.index('workspace').getAll(workspaceId)
      all.onsuccess = () => {
        try {
          if (!authorize(workspaceId)) throw new Error('Workspace unavailable.')
          value = perform(all.result, row => store.add(row), key => store.delete([workspaceId, key]))
        } catch (reason) { fail(reason) }
      }
    }
  })
}

export function createAnalysisRepository(operation, authorize, provenance = 'live') {
  function run(store, workspaceId, mode, perform) {
    if (!authorize(workspaceId)) return Promise.reject(new Error('Workspace unavailable.'))
    return operation(store, workspaceId, mode, perform, authorize)
  }
  function list(store, read, workspaceId) {
    return run(store, workspaceId, 'readonly', rows => {
      const records = []
      let malformed = 0
      for (const row of rows) {
        const record = read(row, workspaceId, provenance)
        if (record) records.push(record)
        else malformed++
      }
      records.sort((a, b) => b.savedAt.localeCompare(a.savedAt))
      return { records, malformed }
    })
  }
  function save(store, read, workspaceId, record) {
    if (!record || !read(record, workspaceId, provenance)) return Promise.reject(new Error('Invalid analysis data.'))
    return run(store, workspaceId, 'readwrite', (rows, add) => {
      const current = rows.find(row => row.identity === record.identity)
      if (!current) { add(record); return { record, created: true } }
      const existing = read(current, workspaceId, provenance)
      if (!existing) throw new Error('Existing record is unavailable.')
      return { record: existing, created: false }
    })
  }
  function remove(store, workspaceId, id) {
    return run(store, workspaceId, 'readwrite', (rows, add, removeKey) => {
      const record = rows.find(row => row.id === id)
      if (record) removeKey(record.identity)
    })
  }
  async function saveAnalysisWithOutcome(workspaceId, result) {
    const report = cleanReport(result, provenance)
    return save('analyses', readAnalysis, workspaceId, report && analysisRecord(report, workspaceId, new Date().toISOString(), crypto.randomUUID()))
  }

  return {
    listAnalyses: workspaceId => list('analyses', readAnalysis, workspaceId),
    listSuggestions: workspaceId => list('suggestions', readSuggestion, workspaceId),
    getAnalysis: (workspaceId, id) => run('analyses', workspaceId, 'readonly', rows =>
      readAnalysis(rows.find(row => row.id === id), workspaceId, provenance)),
    saveAnalysisWithOutcome,
    async saveAnalysis(workspaceId, result) {
      return (await saveAnalysisWithOutcome(workspaceId, result)).record
    },
    async saveSuggestion(workspaceId, result, id, edited) {
      const report = cleanReport(result, provenance)
      const outcome = await save('suggestions', readSuggestion, workspaceId,
        report && suggestionRecord(report, id, edited, workspaceId, new Date().toISOString(), crypto.randomUUID()))
      return outcome.record
    },
    removeAnalysis: (workspaceId, id) => remove('analyses', workspaceId, id),
    removeSuggestion: (workspaceId, id) => remove('suggestions', workspaceId, id)
  }
}

export const analysisRepository = createAnalysisRepository(indexedOperation, isCVWorkspaceActive)
