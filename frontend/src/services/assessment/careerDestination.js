// A destination must opt in with a registered route and a lookup in an agreed ID namespace.
export function resolveCareerDestination(careerId, integration) {
  if (typeof careerId !== 'string' || !careerId.trim()) return { status: 'missing-id' }
  if (!integration) return { status: 'route-unavailable' }
  return integration.resolve(careerId)
}
