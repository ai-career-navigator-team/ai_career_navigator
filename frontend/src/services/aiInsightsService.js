/**
 * @typedef {{ title: string, explanation: string }} InsightItem
 * @typedef {Object} AIInsightsResponse
 * @property {string} id
 * @property {string} scope User and workspace key from getSkillWorkspace.
 * @property {string} skillCollectionRevision
 * @property {'pending' | 'succeeded' | 'failed'} status
 * @property {string | null} generatedAt ISO timestamp for successful results.
 * @property {string} analysisSummary
 * @property {InsightItem[]} strengths
 * @property {InsightItem[]} improvements
 * @property {InsightItem[]} recommendedSkills
 * @property {InsightItem[]} learningPriorities
 *
 * A backend adapter must authenticate the caller and authorize the workspace.
 * Its generate method returns a scoped response for the supplied revision, or
 * rejects on failure. While it is pending, the interface shows a loading state.
 * @typedef {{generate: null | ((input: import('../components/my-skills/profile/aiInsightsModel.js').AIInsightsInput, options: {signal: AbortSignal}) => Promise<AIInsightsResponse>)}} AIInsightsService
 */

/** @type {AIInsightsService} */
export const aiInsightsService = Object.freeze({ generate: null })
