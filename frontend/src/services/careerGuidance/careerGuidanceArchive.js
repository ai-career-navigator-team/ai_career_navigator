export function archiveEntry(guidance, previous, title, saved) {
  if (!['ready', 'partial'].includes(guidance.status) || !guidance.guidanceId || !guidance.sourceAssessmentId || !Number.isFinite(Date.parse(guidance.createdAt))) throw new Error('Invalid guidance identity.')
  if (typeof title !== 'string' || !title.trim() || title.length > 120 || typeof saved !== 'boolean') throw new Error('Invalid plan metadata.')
  return { id: JSON.stringify([guidance.guidanceId, guidance.createdAt]), sourceAssessmentId: guidance.sourceAssessmentId, revision: crypto.randomUUID(), title: title.trim(), saved, createdAt: guidance.createdAt, firstViewedAt: previous?.firstViewedAt ?? new Date().toISOString(), guidance: structuredClone(guidance) }
}
export function filterArchive(entries, query, savedOnly, sort) {
  return entries.filter(item => (!savedOnly || item.saved) && item.title.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b) => sort === 'title' ? a.title.localeCompare(b.title) : (sort === 'oldest' ? 1 : -1) * (Date.parse(a.createdAt) - Date.parse(b.createdAt)))
}
