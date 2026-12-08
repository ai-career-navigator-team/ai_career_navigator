import { categories, secureUrl } from './careerGuidanceResources'
import { isAssessmentTimestamp } from '../assessment/assessmentData'

export const guidanceSchemaVersion = '1'
const coreSections = ['careerPaths', 'goals', 'skills', 'actionPlan', 'learningResources', 'advisor']
const listSections = [...coreSections, 'history', 'savedPlans']

const statuses = new Set(['pending', 'processing', 'ready', 'unavailable', 'failed'])
const metadataFields = new Set([
  'schemaVersion', 'status', 'sourceAssessmentId', 'analysisMethodologyVersion',
  'guidanceId', 'createdAt', 'updatedAt', 'sections'
])
const isText = value => typeof value === 'string' && value.trim().length > 0
const isRecord = value => value !== null && typeof value === 'object' &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value))

function isEntry(value, section) {
  const fields = ['id', 'title', 'description']
  if (section === 'learningResources') fields.push('category', 'url', 'provider')
  return isRecord(value) && isText(value.id) && isText(value.title) &&
    Object.keys(value).every(key => fields.includes(key)) &&
    (value.description === undefined || isText(value.description)) &&
    (value.category === undefined || categories.includes(value.category)) &&
    (value.url === undefined || secureUrl(value.url)) &&
    (value.provider === undefined || isText(value.provider))
}
function isSection(key, value) {
  if (key === 'summary') return isText(value)
  return listSections.includes(key) && Array.isArray(value) && Array.from(value).every(entry => isEntry(entry, key)) &&
    new Set(value.map(entry => entry.id)).size === value.length
}

export function validateCareerGuidance(payload, { sessionId, methodologyVersion }) {
  if (!isRecord(payload) || Object.keys(payload).some(key => !metadataFields.has(key)) ||
    payload.schemaVersion !== guidanceSchemaVersion || !statuses.has(payload.status) ||
    !isText(sessionId) || payload.sourceAssessmentId !== sessionId ||
    !isText(methodologyVersion) || payload.analysisMethodologyVersion !== methodologyVersion) {
    throw new Error('Invalid career guidance metadata.')
  }

  const { status, guidanceId, createdAt, updatedAt, sections } = payload
  if ((status === 'ready' && (guidanceId === undefined || createdAt === undefined)) ||
    (guidanceId !== undefined && !isText(guidanceId)) ||
    (createdAt !== undefined && !isAssessmentTimestamp(createdAt)) ||
    (updatedAt !== undefined && (!isAssessmentTimestamp(updatedAt) || !(Date.parse(updatedAt) >= Date.parse(createdAt)))) ||
    (sections !== undefined && (status !== 'ready' || !isRecord(sections) ||
      !Object.entries(sections).every(([key, value]) => isSection(key, value))))) {
    throw new Error('Invalid career guidance content.')
  }
  return payload
}

export function createCareerGuidanceViewModel(payload) {
  const { sections, status, sourceAssessmentId } = payload
  if (status !== 'ready') return { status, sourceAssessmentId }

  const cards = Object.fromEntries(listSections.map(name => {
    const entries = sections?.[name]
    return [name, entries === undefined ? { availability: 'unavailable' } : {
      availability: entries.length ? 'available' : 'empty',
      entries: entries.map(({ id, title, description, category, url, provider }) => ({ id, title, description, ...(name === 'learningResources' && { ...(category !== undefined && { category }), ...(url !== undefined && { url }), ...(provider !== undefined && { provider }) }) }))
    }]
  }))
  const summary = sections?.summary
  // History and saved plans have their own availability and do not determine guidance completeness.
  const partial = !summary || coreSections.some(name => cards[name].availability === 'unavailable')
  return {
    status: partial ? 'partial' : 'ready',
    sourceAssessmentId,
    guidanceId: payload.guidanceId,
    createdAt: payload.createdAt,
    summary,
    cards
  }
}
