import { validatePlatformDestination } from './opportunityExternalSearch.js'

export function openValidatedPlatform(execution, openWindow) {
  const destination = validatePlatformDestination(execution.platformId, execution.method, execution.destination)
  if (!destination) return { result: 'invalid' }

  let tab
  try {
    // A blank tab preserves an acknowledgement handle. Isolate its opener before any external navigation.
    tab = openWindow()
    if (!tab || tab.closed) return { result: 'blocked' }
    tab.opener = null
    if (tab.opener !== null) throw new Error('Tab isolation unavailable.')
    const link = tab.document.createElement('a')
    link.href = destination
    link.target = '_self'
    link.rel = 'noreferrer noopener'
    tab.document.body.append(link)
    link.click()
    return { result: 'accepted', openedAt: Date.now() }
  } catch {
    try {
      tab?.close?.()
    } catch {
      // The browser may revoke access to the blank tab before cleanup.
    }
    return { result: 'blocked' }
  }
}
