const TOKEN_KEY = 'career-navigator-token'
const SESSION_KEY = 'career-navigator-session'

export function readStorage(key, persistent) {
  try {
    return (persistent ? window.localStorage : window.sessionStorage).getItem(key)
  } catch {
    return null
  }
}

export function writeStorage(key, value, persistent) {
  try {
    const storage = persistent ? window.localStorage : window.sessionStorage
    if (value === null) storage.removeItem(key)
    else storage.setItem(key, value)
  } catch {
    // The active session can still work in memory when browser storage is blocked.
  }
}

export function readBrowserSession() {
  for (const remember of [false, true]) {
    const id = readStorage(SESSION_KEY, remember)
    const token = readStorage(TOKEN_KEY, remember)
    if (id || token) return { id, token, remember }
  }
  return null
}

export function storeBrowserSession(session) {
  for (const remember of [false, true]) {
    const entry = session?.remember === remember ? session : null
    writeStorage(SESSION_KEY, entry?.id ?? null, remember)
    writeStorage(TOKEN_KEY, entry?.id ? null : entry?.token ?? null, remember)
  }
}

export function forgetBrowserSession(session) {
  if (!session) return
  for (const remember of [false, true]) {
    if (session.id && readStorage(SESSION_KEY, remember) === session.id) writeStorage(SESSION_KEY, null, remember)
    if (!session.id && session.token && readStorage(TOKEN_KEY, remember) === session.token) writeStorage(TOKEN_KEY, null, remember)
  }
}
