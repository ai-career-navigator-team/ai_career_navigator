export function buildExternalSearchUrl(endpoint, parameters, values) {
  const url = new URL(endpoint)
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.search) {
    throw new TypeError('Use a clean HTTPS search endpoint.')
  }

  for (const [key, value] of Object.entries(values)) {
    if (!Object.hasOwn(parameters, key)) throw new TypeError('Unknown search parameter.')
    if (value == null || value === '') continue
    if (typeof value !== 'string' || !value.isWellFormed() || /\p{Cc}/u.test(value)) {
      throw new TypeError('Use well-formed search parameter text.')
    }
    url.searchParams.set(key, value)
  }

  if (!hasValidSearchParameters(url.searchParams, parameters)) {
    throw new TypeError('Missing required search parameter.')
  }

  return url.href
}

export function hasValidSearchParameters(searchParams, parameters) {
  for (const [key, value] of searchParams) {
    if (!Object.hasOwn(parameters, key) || searchParams.getAll(key).length !== 1 ||
        !value.trim() || /\p{Cc}/u.test(value)) return false
  }
  return Object.entries(parameters).every(([key, rule]) => !rule.required || searchParams.has(key))
}
