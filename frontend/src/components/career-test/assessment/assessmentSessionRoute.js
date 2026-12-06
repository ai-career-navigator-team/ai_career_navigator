export function assessmentSessionPath(sessionId) {
  return `/career-test/assessment/session?resume=${encodeURIComponent(sessionId)}`
}
