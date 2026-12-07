export const RISK_REVIEW_VERSION = 1
export const RISK_RULES = Object.freeze([
  Object.freeze({id:'advance_payment',category:'financial',concern:'review',pattern:/\b(?:upfront payment|advance payment|pay before applying)\b/i,action:'verify_fees'}),
  Object.freeze({id:'guaranteed_outcome',category:'scam_indicators',concern:'review',pattern:/\b(?:guaranteed job|guaranteed admission|guaranteed scholarship)\b/i,action:'verify_claims'}),
  Object.freeze({id:'credential_request',category:'privacy',concern:'heightened',pattern:/\b(?:send your password|share your password|send your bank pin)\b/i,action:'protect_credentials'}),
  Object.freeze({id:'urgent_payment',category:'application',concern:'heightened',pattern:/\b(?:pay immediately|pay within 24 hours)\b/i,action:'pause_and_verify'})
])
// Literal mentions only: context, negation and legitimacy are not assessed.
export function buildRiskReview(description) {
  if (typeof description !== 'string' || !description.trim() || description.length > 100000) throw new TypeError('Invalid description')
  const evidence = [], items = []
  for (const rule of RISK_RULES) {
    const match = description.match(rule.pattern)
    if (!match) continue
    items.push({id:rule.id,category:rule.category,concern:rule.concern,action:rule.action,evidenceRef:evidence.length})
    evidence.push({type:'description',certainty:'explicit',text:match[0]})
  }
  return {data:{schemaVersion:RISK_REVIEW_VERSION,scope:'literal_mentions_only',items},evidence}
}
export function validateRiskReview(data,evidence,description) {
  try {
    const expected=buildRiskReview(description)
    const equal=(a,b)=>a===b || (a!==null && b!==null && typeof a==='object' && typeof b==='object' && Array.isArray(a)===Array.isArray(b) && Object.keys(a).length===Object.keys(b).length && Object.keys(b).every(k=>Object.hasOwn(a,k)&&equal(a[k],b[k])))
    return equal(data,expected.data)&&equal(evidence,expected.evidence)
  } catch { return false }
}
