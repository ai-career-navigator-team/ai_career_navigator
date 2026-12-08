export const categories = ['course', 'certification', 'material', 'project', 'workshop', 'other']
export function secureUrl(value) {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value) || (/\s|\\/u.test(value) || Array.from(value).some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127))) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password
  } catch { return false }
}
export function filterResources(entries, category, query) {
  return entries.filter(entry => (category === 'all' || (entry.category ?? 'other') === category) &&
    [entry.title, entry.description, entry.provider].filter(Boolean).join(' ').toLowerCase().includes(query.trim().toLowerCase()))
}
