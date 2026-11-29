const category = (id, label, weight, description, criteria) => ({
  id, label, weight, description,
  criteria: criteria.map(([key, label, max]) => ({ id: id + '.' + key, label, max }))
})

export const scoreCategories = [
  category('ats_compatibility', 'ATS Compatibility', 25, 'How the document can be read and interpreted by automated systems.', [
    ['extractability', 'Document extractability', 25], ['sections', 'Section identification', 20],
    ['reading_order', 'Reading order', 20], ['contact', 'Contact information', 15],
    ['graphics', 'Graphics and visual elements', 10], ['format', 'File format', 10]
  ]),
  category('content_quality', 'Content Quality', 20, 'How clearly and completely the CV communicates relevant experience.', [
    ['clarity', 'Clarity', 25], ['relevance', 'Professional relevance', 25],
    ['experience', 'Experience descriptions', 20], ['completeness', 'Completeness', 20], ['redundancy', 'Redundancy', 10]
  ]),
  category('structure_formatting', 'Structure & Formatting', 15, 'How consistently the CV organizes information and presents it to readers.', [
    ['organization', 'Organization', 25], ['consistency', 'Consistency', 20], ['readability', 'Readability', 20],
    ['dates', 'Date formatting', 15], ['length', 'CV length', 10], ['market', 'Market conventions', 10]
  ]),
  category('skills_relevance', 'Skills & Relevance', 15, 'How specifically the CV presents skills and connects them to the target role.', [
    ['relevance', 'Skill relevance', 30], ['keywords', 'Keywords', 25], ['evidence', 'Evidence of skills', 20],
    ['specificity', 'Specificity', 15], ['organization', 'Skill organization', 10]
  ]),
  category('impact_achievements', 'Impact & Achievements', 15, 'How the CV describes contributions, results, and professional growth.', [
    ['achievements', 'Achievements', 30], ['results', 'Measurable results', 25], ['verbs', 'Action verbs', 20],
    ['responsibilities', 'Responsibilities', 15], ['development', 'Professional development', 10]
  ]),
  category('grammar_language', 'Grammar & Language', 10, 'How consistently and clearly the CV uses professional language.', [
    ['grammar', 'Grammar', 30], ['spelling', 'Spelling', 25], ['professional', 'Professional language', 20],
    ['consistency', 'Consistency', 15], ['clarity', 'Clarity', 10]
  ])
]

export const classifications = [
  { min: 90, id: 'excellent', label: 'Excellent' },
  { min: 80, id: 'very_good', label: 'Very Good' },
  { min: 70, id: 'good', label: 'Good' },
  { min: 50, id: 'needs_improvement', label: 'Needs Improvement' },
  { min: 0, id: 'significant_improvement_needed', label: 'Significant Improvement Needed' }
]

export const scoreClassification = score => classifications.find(band => Math.round(score) >= band.min)
export const rubricVersion = 1
export const availabilityLabels = {
  available: 'Available', not_applicable: 'Not Applicable', unable: 'Unable to Analyze', pending: 'Pending'
}

export const findingTypes = [
  { id: 'strength', label: 'Strengths' },
  { id: 'improvement', label: 'Improvements' },
  { id: 'critical', label: 'Critical Issues' }
]
