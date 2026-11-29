const messages = {
  'cv.created': ['CV created successfully', 'Your new CV is ready to view, edit and download.'],
  'cv.updated': ['Changes saved successfully', 'Your CV is up to date.'],
  'cv.draftSaved': ['Draft saved', "Continue editing your CV whenever you're ready."],
  'cv.duplicated': ['CV duplicated', 'A copy of your CV has been created.'],
  'cv.renamed': ['CV renamed', 'Your CV name has been updated.'],
  'cv.deleted': ['CV deleted', 'Your CV has been removed successfully.']
}

export function createCVNotification(type, cvId) {
  const [title, description] = messages[type]
  return { type, title, description, target: cvId ? { kind: 'cv', id: cvId } : null }
}

const analysisMessages = {
  'cv.analysis.completed': {
    title: 'CV analysis completed',
    description: 'Your CV analysis and personalized recommendations are ready to review.',
    action: 'View Results',
    kind: 'analysis-result'
  },
  'cv.analysis.saved': {
    title: 'Analysis saved successfully',
    description: 'Your CV analysis and personalized recommendations have been saved.',
    action: 'View Analysis',
    kind: 'saved-analysis'
  }
}

export const isAnalysisNotification = type => Object.hasOwn(analysisMessages, type)

export function getAnalysisNotificationTarget(item) {
  if (!isAnalysisNotification(item?.type)) return null
  const { kind, id } = item.target ?? {}
  return kind === analysisMessages[item.type].kind && typeof id === 'string' &&
    /^[a-zA-Z0-9_-]{1,128}$/.test(id) ? { kind, id } : null
}

export function getAnalysisNotificationAction(type) {
  return isAnalysisNotification(type) ? analysisMessages[type].action : undefined
}

export function createAnalysisNotification(type, id) {
  if (!isAnalysisNotification(type)) return null
  const { title, description, kind } = analysisMessages[type]
  const target = getAnalysisNotificationTarget({ type, target: { kind, id } })
  return target && { type, title, description, target, eventId: type + ':' + id }
}
