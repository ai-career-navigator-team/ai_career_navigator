const prefix = 'ai-career-assessment-deletion-'

export function subscribeAssessmentDeletion(workspaceId, onDelete) {
  let channel
  try {
    if (typeof BroadcastChannel !== 'undefined') channel = new BroadcastChannel(prefix + workspaceId)
  } catch {
    // Storage events and focus rechecks remain available.
  }
  function storage(event) {
    if (event.key === prefix + workspaceId && event.newValue) onDelete(event.newValue)
  }
  if (channel) channel.onmessage = event => onDelete(event.data)
  window.addEventListener('storage', storage)
  return () => {
    channel?.close()
    window.removeEventListener('storage', storage)
  }
}

export function publishAssessmentDeletion(workspaceId, sessionId) {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(prefix + workspaceId)
      try { channel.postMessage(sessionId) } finally { channel.close() }
      return
    }
  } catch {
    // Use storage events when the channel is unavailable.
  }
  try {
    const key = prefix + workspaceId
    localStorage.setItem(key, sessionId)
    localStorage.removeItem(key)
  } catch {
    // Focus and storage transactions still enforce the deletion marker.
  }
}
