
export const summary = 'I help maintain monthly reports.'
export const experience = 'I prepared monthly reports for the team.'
export const fixtureId = 'demo-only-recommendation-source'


export function mockRecommendations(attemptId, variant, sections, findings) {
  const sectionIds = new Set(sections.records?.map(item => item.sectionId ?? item.id))
  const findingIds = new Set(findings.records?.map(item => item.id))
  const target = (sectionId, field, expected, entryId, revision = 'synthetic-revision-1') =>
    ({ operation: 'replace_text', attemptId, documentId: fixtureId, revision, sectionId, field, expected, entryId })
  const application = variant === 'application'
  const records = [
    { id: 'demo-summary-rewrite', title: 'Clarify the professional summary', type: 'replacement', priority: 'high',
      original: summary, suggested: 'I support the maintenance of monthly reports.',
      explanation: 'The revision states the same responsibility in more direct language.',
      sectionIds: ['summary'], findingIds: ['demo-summary'],
      ...(application && { target: target('summary', 'summary', summary) }) },
    { id: 'demo-experience-rewrite', title: 'Make the experience description more direct', type: 'replacement', priority: 'medium',
      original: experience, suggested: 'Prepared monthly reports for the team.',
      explanation: 'Starting with the action makes the responsibility easier to scan.',
      sectionIds: ['experience'], findingIds: ['demo-measurable-impact'],
      evidence: [{ excerpt: 'Synthetic recommendation evidence\nPrepared team reports.', page: 1 }],
      ...(application && { target: target('experience', 'experience_description', experience, 'demo-role') }) },
    { id: 'demo-guidance', title: 'Use verified results', type: 'guidance', priority: 'low',
      explanation: 'If you can verify an outcome from your own records, describe it alongside the work.',
      sectionIds: ['experience', 'projects'] },
    { id: 'demo-addition', title: 'Introduce research notes · 研究メモ', type: 'addition',
      suggested: 'ملاحظات البحث\n研究ノートをここに整理します。', applicability: 'unsupported',
      explanation: 'This synthetic example illustrates an introductory line for existing research notes.',
      sectionIds: ['custom-demo-research'] }
  ]
  if (application) {
    records.push(
      { ...records[0], id: 'demo-conflict', title: 'Alternative summary wording', suggested: 'My work includes maintaining monthly reports.' },
      { ...records[0], id: 'demo-stale', title: 'Outdated summary suggestion',
        target: target('summary', 'summary', summary, undefined, 'synthetic-older-revision') }
    )
  }
  const prepared = records.map(record => ({
    attemptId, applicability: record.target ? 'structured' : 'manual', ...record,
    sectionIds: record.sectionIds.filter(id => sectionIds.has(id)),
    findingIds: record.findingIds?.filter(id => findingIds.has(id))
  }))
  switch (variant) {
    case 'unavailable': return { status: 'unavailable' }
    case 'empty': return { status: 'complete', records: [] }
    case 'partial': return { status: 'incomplete', records: prepared.slice(0, 2) }
    case 'malformed': delete prepared[0].title; break
    case 'duplicate': prepared.push(prepared[0]); break
    case 'invalid-reference': prepared[0].findingIds = ['unknown']; break
    case 'invalid-priority': prepared[0].priority = 'urgent'; break
  }
  return { status: 'complete', records: prepared }
}
