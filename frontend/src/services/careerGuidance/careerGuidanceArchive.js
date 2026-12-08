import { secureUrl } from './careerGuidanceResources.js'
const sections = ['careerPaths','goals','skills','actionPlan','learningResources','advisor','history','savedPlans']
const text = value => typeof value === 'string' && Boolean(value.trim())
const date = value => text(value) && Number.isFinite(Date.parse(value))
export function validateArchiveEntry(item, sourceId) {
  const g = item?.guidance
  if (!g || !['ready','partial'].includes(g.status) || !text(g.guidanceId) || !text(sourceId) || g.sourceAssessmentId !== sourceId || item.sourceAssessmentId !== sourceId || !date(g.createdAt) || item.createdAt !== g.createdAt || item.id !== JSON.stringify([g.guidanceId,g.createdAt]) || !text(item.revision) || !date(item.firstViewedAt) || !text(item.title) || item.title.length > 120 || typeof item.saved !== 'boolean' || !g.cards || typeof g.cards !== 'object' || Array.isArray(g.cards) || (g.summary !== undefined && !text(g.summary))) throw new Error('Invalid archive record.')
  const cards = {}
  for (const [key, card] of Object.entries(g.cards)) {
    if (!sections.includes(key) || !['available','empty','unavailable'].includes(card?.availability)) throw new Error('Invalid archive section.')
    if (card.availability === 'unavailable') { cards[key] = {availability:'unavailable'}; continue }
    if (!Array.isArray(card.entries) || (card.availability === 'available') !== Boolean(card.entries.length) || Array.from(card.entries).some(e => !text(e?.id) || !text(e.title) || (e.description !== undefined && !text(e.description)) || (e.url !== undefined && !secureUrl(e.url))) || new Set(card.entries.map(e=>e.id)).size !== card.entries.length) throw new Error('Invalid archive entries.')
    cards[key] = {availability:card.availability, entries:card.entries.map(e=>({id:e.id,title:e.title,...(e.description !== undefined && {description:e.description})}))}
  }
  return {id:item.id,sourceAssessmentId:sourceId,revision:item.revision,title:item.title,saved:item.saved,createdAt:item.createdAt,firstViewedAt:item.firstViewedAt,guidance:{status:g.status,sourceAssessmentId:sourceId,guidanceId:g.guidanceId,createdAt:g.createdAt,summary:g.summary,cards}}
}
export function archiveEntry(guidance, previous, title, saved) {
  if (!['ready', 'partial'].includes(guidance.status) || !guidance.guidanceId || !guidance.sourceAssessmentId || !Number.isFinite(Date.parse(guidance.createdAt))) throw new Error('Invalid guidance identity.')
  if (typeof title !== 'string' || !title.trim() || title.length > 120 || typeof saved !== 'boolean') throw new Error('Invalid plan metadata.')
  return validateArchiveEntry({ id: JSON.stringify([guidance.guidanceId, guidance.createdAt]), sourceAssessmentId: guidance.sourceAssessmentId, revision: crypto.randomUUID(), title: title.trim(), saved, createdAt: guidance.createdAt, firstViewedAt: previous?.firstViewedAt ?? new Date().toISOString(), guidance: structuredClone(guidance) }, guidance.sourceAssessmentId)
}
export function filterArchive(entries, query, savedOnly, sort) {
  return entries.filter(item => (!savedOnly || item.saved) && item.title.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b) => sort === 'title' ? a.title.localeCompare(b.title) : (sort === 'oldest' ? 1 : -1) * (Date.parse(a.createdAt) - Date.parse(b.createdAt)))
}
