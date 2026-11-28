// Pending work takes precedence, followed by the document and then settings errors.
export function getAnalysisReadiness(documentStatus, settingsErrors) {
  if (documentStatus === 'pending') return 'pending-document-validation'
  if (documentStatus === 'missing') return 'missing-document'
  if (documentStatus !== 'valid') return 'invalid-document'

  const errors = Object.values(settingsErrors)
  if (errors.some(error => error.code === 'invalid')) return 'invalid-settings'
  if (errors.some(error => error.code === 'required')) return 'missing-required-settings'
  return 'ready'
}
