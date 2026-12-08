const prefix = 'ai-career-guidance-archive-'
export function subscribeArchiveChange(workspaceId, refresh, host = window) {
  const key = prefix + workspaceId
  const storage = event => { if (event.key === key && event.newValue) refresh() }
  host.addEventListener('storage', storage)
  host.addEventListener('focus', refresh)
  return () => {
    host.removeEventListener('storage', storage)
    host.removeEventListener('focus', refresh)
  }
}
export function publishArchiveChange(workspaceId, host = window) {
  try {
    const key = prefix + workspaceId
    host.localStorage.setItem(key, crypto.randomUUID())
    host.localStorage.removeItem(key)
  } catch { /* Focus refresh remains available. */ }
}
