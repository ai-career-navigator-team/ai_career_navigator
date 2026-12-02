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
    const link = tab.document.createElement('a')
    link.href = destination
    link.target = '_self'
    link.rel = 'noreferrer noopener'
    tab.document.body.append(link)
    link.click()
    return { result: 'accepted', openedAt: Date.now() }
  } catch {
    tab?.close?.()
    return { result: 'blocked' }
  }
}
