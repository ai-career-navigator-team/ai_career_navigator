export function validAnswer(response, { kind = 'single', allowCustom = false, options = [], min = 1, max = options.length, textLimit = 1000 }) {
  if (response.kind === 'text') {
    if (kind !== 'open' && !allowCustom) return false
    const value = response.text.trim()
    return value.length > 0 && value.length <= textLimit && !value.includes('\0') && value.isWellFormed()
  }
  if (kind === 'open') return false
  const ids = response.optionIds
  if (kind !== 'multiple' && ids.length !== 1) return false
  return ids.length >= min && ids.length <= max && new Set(ids).size === ids.length &&
    ids.every((id) => options.some((option) => option.id === id))
}
