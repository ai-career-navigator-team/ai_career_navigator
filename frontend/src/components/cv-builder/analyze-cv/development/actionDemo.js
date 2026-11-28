import { createAnalysisRepository } from '../actions/analysisRepository.js'

export function createMemoryOperation() {
  const stores = new Map()
  return async function operation(store, workspace, mode, perform, authorized) {
    if (!authorized(workspace)) throw new Error('Workspace unavailable.')
    const key = JSON.stringify([store, workspace])
    const rows = structuredClone(stores.get(key) ?? [])
    const next = [...rows]
    const value = perform(rows, row => next.push(row), identity => {
      const index = next.findIndex(item => item.identity === identity)
      if (index !== -1) next.splice(index, 1)
    })
    if (!authorized(workspace)) throw new Error('Workspace unavailable.')
    if (mode === 'readwrite') stores.set(key, structuredClone(next))
    return structuredClone(value)
  }
}

export function createActionDemo(authorized, failFirstCopy = false) {
  const copies = new Map()
  return {
    repository: createAnalysisRepository(createMemoryOperation(), authorized, 'demo'),
    async saveCopy(workspaceId, record) {
      if (!authorized(workspaceId)) throw new Error('Workspace unavailable.')
      if (failFirstCopy) { failFirstCopy = false; throw new Error('Simulated write failure.') }
      copies.set(record.id, structuredClone(record))
    }
  }
}
