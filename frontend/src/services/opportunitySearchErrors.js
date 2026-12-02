const issues = {
  'invalid-criteria': ['blocking', 'Review the keywords or filters before preparing searches.'],
  'missing-criteria': ['warning', 'Add a keyword or location supported by this platform to prepare a dynamic search.'],
  'empty-selection': ['warning', 'Select at least one platform to prepare searches.'],
  'unsupported-parameters': ['warning', 'Apply any additional filters on the provider’s website.'],
  'unsupported-region': ['warning', 'This search falls outside the verified region. Use the official site to choose a market.'],
  'invalid-destination': ['blocking', 'This destination could not be validated. Choose an approved fallback or change your search criteria.'],
  'adapter-failed': ['warning', 'This platform’s search could not be prepared. Your criteria and other prepared searches were preserved.'],
  'navigation-blocked': ['warning', 'The browser blocked the new tab. Allow pop-ups and try again, or copy the validated URL.'],
  'clipboard-failed': ['warning', 'Automatic copying was unavailable. Select and copy the validated text below.'],
  'storage-unavailable': ['warning', 'Browser storage is unavailable. Changes are available during this visit.'],
  'storage-version': ['warning', 'These browser records use an unsupported version. Existing records were preserved. Changes are available during this visit.'],
  'storage-corrupted': ['warning', 'Some stored search data could not be read. Valid records were kept.'],
  'stale-plan': ['blocking', 'Search criteria or platform selections changed. Regenerate searches to open or copy the updated links.'],
  offline: ['warning', 'Your browser reports that it is offline. Your search configuration is preserved. Check your connection before opening a provider.'],
  unexpected: ['blocking', 'Search preparation could not finish. Try preparing again or restore a saved search.']
}

export function searchIssue(code) {
  const known = Object.hasOwn(issues, code) ? code : 'unexpected'
  const [severity, message] = issues[known]
  return { code: known, severity, message }
}

export async function copyPreparedSearchText(getText, writeText) {
  const text = getText()
  if (!text) return 'invalid'
  try {
    await writeText(text)
    return 'copied'
  } catch {
    return 'manual'
  }
}
