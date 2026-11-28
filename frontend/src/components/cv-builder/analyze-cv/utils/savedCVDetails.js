export const unavailableSavedCV = 'This saved CV is no longer available for analysis. Choose another completed CV or upload a document.'
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export function savedCVDate(record) {
  const date = new Date(record.updatedAt ?? record.createdAt ?? NaN)
  return Number.isFinite(date.getTime()) ? dateFormat.format(date) : 'Date unavailable'
}
