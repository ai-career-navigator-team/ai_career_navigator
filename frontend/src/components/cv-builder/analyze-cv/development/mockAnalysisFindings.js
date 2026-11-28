const examples = [
  ['strength', 'clear-structure', 'structure_formatting', 'Clear CV structure', 'The synthetic example uses distinct headings to separate experience and education.', {
    sectionId: 'experience', sectionLabel: 'Work Experience',
    recommendation: 'Maintain clear, descriptive headings when updating the document.'
  }],
  ['strength', 'professional-language', 'grammar_language', 'Professional language', 'The example uses direct and professional wording.'],
  ['strength', 'technical-skills', 'skills_relevance', 'Relevant technical skills', 'The sample groups technical skills so they are easy to find.'],
  ['strength', 'consistent-format', 'structure_formatting', 'Consistent formatting', 'The synthetic entries follow a consistent visual pattern.'],
  ['strength', 'education-history', 'content_quality', 'Clear education history', 'The synthetic example separates qualifications from other details.'],
  ['improvement', 'measurable-impact', 'impact_achievements', 'Add measurable achievements', 'The example describes duties without illustrating their outcomes.', {
    priority: 'high', sectionId: 'experience', sectionLabel: 'Work Experience',
    criterionId: 'impact_achievements.results',
    evidence: [
      { excerpt: 'Synthetic excerpt\nSupported an internal reporting project.', criterionId: 'impact_achievements.results' },
      { explanation: 'This synthetic excerpt illustrates a duty without a documented outcome.', sectionLabel: 'Work Experience' }
    ],
    recommendation: 'Where supported by accurate records, describe the result and include a meaningful measure.'
  }],
  ['improvement', 'summary', 'content_quality', 'Improve professional summary', 'The sample opening leaves the intended role unclear.', {
    priority: 'medium', sectionId: 'summary', sectionLabel: 'Professional Summary'
  }],
  ['improvement', 'skill-context', 'skills_relevance', 'Strengthen skill relevance', 'The example names skills without connecting them to the work described.'],
  ['improvement', 'action-verbs', 'impact_achievements', 'Use stronger action verbs', 'The example relies on generic verbs in several entries.', { priority: 'low' }],
  ['improvement', 'keywords', 'skills_relevance', 'Improve keyword relevance', 'Some synthetic terms are broader than the example role.'],
  ['improvement', 'dates', 'structure_formatting', 'Improve date consistency', 'The example alternates between different date representations.'],
  ['improvement', 'repetition', 'content_quality', 'Reduce repetitive content', 'The synthetic document repeats similar descriptions in multiple entries.'],
  ['improvement', 'clarity', 'grammar_language', 'Clarify sentences · تحسين وضوح الجمل', 'يمكن للعبارات الأقصر أن تجعل المثال أسهل قراءة. Shorter sentences could make this synthetic example easier to read.', {
    sectionId: 'custom-demo-research', sectionLabel: 'ملاحظات البحث · 研究メモ',
    evidence: [{ excerpt: 'مثال اصطناعي\n架空の例', explanation: 'Synthetic multilingual excerpt provided for the demo.' }]
  }],
  ['critical', 'contact', 'ats_compatibility', 'Missing essential contact details', 'The synthetic example lacks a way for a reviewer to reply.', {
    priority: 'high', sectionId: 'personal', sectionLabel: 'Personal Information',
    recommendation: 'Verify that the contact method you intend to share is present and accurate.'
  }],
  ['critical', 'reading-order', 'ats_compatibility', 'Potential reading order issue', 'The synthetic layout illustrates a possible reading-order mismatch.', {
    priority: 'medium', criterionId: 'ats_compatibility.reading_order'
  }]
]

export function createMockFindings(variant = 'complete') {
  const records = examples.map(([type, key, categoryId, title, description, optional]) => ({
    id: 'demo-' + key, type, categoryId, title, description, ...structuredClone(optional)
  }))
  switch (variant) {
    case 'empty': return { status: 'complete', records: [] }
    case 'no-critical': return { status: 'complete', records: records.filter(item => item.type !== 'critical') }
    case 'unavailable': return { status: 'unavailable' }
    case 'partial': return { status: 'incomplete', records: [records[0], records[5]] }
    case 'malformed': delete records[0].description; break
    case 'duplicate': records.push(records[0]); break
    case 'invalid-priority': records[0].priority = 'urgent'; break
    case 'invalid-category': records[0].categoryId = 'unknown'; break
  }
  return { status: 'complete', records }
}
