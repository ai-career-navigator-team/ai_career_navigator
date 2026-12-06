import { calculateCompatibility, compatibilityDimension, MATCH_STATUSES, COMPATIBILITY_VERSION } from './compatibility.js'

// trustedEvidence is supplied by an authenticated caller, never by the provider.
// The current production engine supplies none and therefore fails closed.
export function validateCompatibilityPayload(data, requirements, evidence, trustedEvidence = []) {
  try {
    if (!data || data.schemaVersion !== COMPATIBILITY_VERSION || !Array.isArray(data.comparisons) || !Array.isArray(requirements) || !Array.isArray(evidence) || !Array.isArray(trustedEvidence)) return false
    if (Object.keys(data).some(key => !['schemaVersion', 'comparisons', 'summary'].includes(key))) return false
    const byId = new Map(requirements.map(item => [item.id, item]))
    for (const item of data.comparisons) {
      if (!item || Object.keys(item).some(key => !['requirementId', 'status', 'explanation', 'profileEvidenceRefs'].includes(key))) return false
      if (!byId.has(item.requirementId) || !compatibilityDimension(byId.get(item.requirementId).category) || !MATCH_STATUSES.includes(item.status)) return false
      if (typeof item.explanation !== 'string' || !item.explanation.trim() || item.explanation.length > 2000 || /[<>]/.test(item.explanation)) return false
      const refs = item.profileEvidenceRefs
      if (!Array.isArray(refs) || new Set(refs).size !== refs.length) return false
      if (!refs.every(ref => Number.isInteger(ref) && ref >= 0 && ref < evidence.length && evidence[ref].type === 'authorized_profile' && trustedEvidence.some(entry => entry.sourceId === evidence[ref].sourceId && entry.text === evidence[ref].text && entry.certainty === evidence[ref].certainty && entry.authorized === true && entry.available === true && entry.revoked !== true))) return false
      if (['matched', 'partial_match', 'not_matched'].includes(item.status) && !refs.length) return false
    }
    const expected = calculateCompatibility(requirements, data.comparisons)
    const equal = (a,b) => a === b || (a !== null && b !== null && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b) && Object.keys(a).length === Object.keys(b).length && Object.keys(b).every(key => Object.hasOwn(a,key) && equal(a[key],b[key])))
    return equal(data.summary, expected)
  } catch { return false }
}
