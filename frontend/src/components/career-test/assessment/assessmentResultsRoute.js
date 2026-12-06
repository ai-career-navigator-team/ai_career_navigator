export function assessmentResultsPath(sessionId) {
  return `/career-test/assessment/results/${encodeURIComponent(sessionId)}`
}

export function assessmentResultsSessionId(pathname) {
  try {
    return decodeURIComponent(pathname.replace(/\/+$/, '').split('/').at(-1)) || undefined
  } catch {
    return undefined
  }
}
