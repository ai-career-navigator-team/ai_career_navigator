import {
  validateOptimizationResult,
  optimizationCategories,
} from './optimizationResultValidation.js'

export const sectionLabels = {
  summary: 'Professional Summary',
  experience: 'Work Experience',
  education: 'Education',
  technical: 'Technical Skills',
  soft: 'Soft Skills',
  projects: 'Projects',
  certifications: 'Certifications',
  languages: 'Languages',
  volunteering: 'Volunteering',
  awards: 'Awards',
  publications: 'Publications',
  other: 'Other Sections',
}

const priorityOrder = { high: 0, medium: 1, low: 2 }

const validText = value =>
  typeof value === 'string' &&
  value.trim().length > 0 &&
  value.length <= 10000

export function getOptimizationSuggestions(result, context) {
  const validated = validateOptimizationResult(result, context)
  if (!validated) return null

  const records = validated.findings.filter(
    item => item.type === 'improvement'
  )

  return records.map(item => {
    const detail = item.suggestion
    const valid = detail &&
      typeof detail === 'object' &&
      typeof detail.categoryId === 'string' &&
      Object.hasOwn(optimizationCategories, detail.categoryId) &&
      validText(detail.original) &&
      validText(detail.suggested) &&
      detail.original !== detail.suggested &&
      validText(detail.explanation) &&
      validText(detail.expectedBenefit)

    return {
      id: item.id,
      title: item.title,
      sectionId: item.sectionId,
      priority: item.priority,
      description: item.description,
      evidence: item.evidence,
      categoryId: valid ? detail.categoryId : null,
      original: valid ? detail.original : null,
      suggested: valid ? detail.suggested : null,
      explanation: valid ? detail.explanation : item.description,
      expectedBenefit: valid ? detail.expectedBenefit : null,
      status: valid ? 'proposed' : 'guidance',
    }
  })
}

export function filterSuggestions(records, filters = {}) {
  const {
    query = '',
    priority = 'all',
    section = 'all',
    category = 'all',
    sort = 'priority',
  } = filters

  const search = query.trim().toLowerCase()

  return records.filter(item =>
    (priority === 'all' || item.priority === priority) &&
    (section === 'all' || item.sectionId === section) &&
    (category === 'all' || item.categoryId === category) &&
    [
      item.title,
      item.description,
      item.explanation,
      item.original,
      item.suggested,
      item.evidence,
      sectionLabels[item.sectionId],
      optimizationCategories[item.categoryId],
    ].filter(Boolean).join(' ').toLowerCase().includes(search)
  ).sort((a, b) =>
    sort === 'title'
      ? a.title.localeCompare(b.title)
      : priorityOrder[a.priority] - priorityOrder[b.priority]
  )
}

export function getSuggestionCounts(records) {
  return {
    total: records.length,
    high: records.filter(item => item.priority === 'high').length,
    medium: records.filter(item => item.priority === 'medium').length,
    low: records.filter(item => item.priority === 'low').length,
  }
}
