import { industryCatalog } from '../analyze-cv/input/industryCatalog'
import { sectionContent } from '../create-cv/studio/export/docxSectionRenderer'
import { getLocalization } from '../create-cv/studio/international/localizationUtils'
import { getVisibleHistoryEntries } from '../create-cv/studio/preview/documentContent'
import { getSavedDocument } from '../create-cv/studio/preview/savedDocument'
import { standardSections } from '../create-cv/studio/sections/sectionCatalog'
import { getSectionGroups } from '../create-cv/studio/sections/sectionDefaults'

export const goals = [
  ['general', 'General CV Improvement', 'Improve the CV as a whole for a broad professional audience.'],
  ['ats', 'ATS Optimization', 'Use clear headings and wording that applicant tracking systems can parse.'],
  ['writing', 'Professional Writing', 'Refine tone, grammar, and phrasing across the document.'],
  ['career', 'Career Development', 'Emphasize transferable strengths and career progression.'],
  ['academic', 'Academic CV Improvement', 'Highlight research, teaching, and academic contributions.'],
  ['internship', 'Internship Preparation', 'Emphasize relevant coursework, projects, and early experience.'],
  ['graduate', 'Graduate Career Preparation', 'Present education and practical experience to support an early-career application.'],
  ['international', 'International CV Optimization', 'Adapt presentation to the conventions of your preferred market.'],
  ['custom', 'Custom Optimization', 'Use your own priorities to guide the optimization.']
]

export const levels = [
  ['light', 'Light', 'Minor corrections and improvements.'],
  ['balanced', 'Balanced', 'Improve content, clarity, structure and professional presentation.'],
  ['advanced', 'Advanced', 'Comprehensive optimization of all selected sections.']
]

export const styles = [
  ['professional', 'Professional', 'Use clear, polished language appropriate for work.'],
  ['formal', 'Formal', 'Use a measured tone and conventional wording.'],
  ['concise', 'Concise', 'Keep the wording direct and remove unnecessary detail.'],
  ['confident', 'Confident', 'Use active phrasing to communicate ownership.'],
  ['achievement', 'Achievement-Oriented', 'Emphasize the outcomes supported by the CV.'],
  ['academic', 'Academic', 'Use precise language appropriate for research and education.'],
  ['technical', 'Technical', 'Use accurate terminology for tools, methods, and systems.'],
  ['creative', 'Creative', 'Use expressive wording suited to creative work.']
]

const sectors = [
  ['artificial-intelligence-data', 'Artificial Intelligence & Machine Learning'],
  ['technology-it', 'Information Technology'],
  ['software-development', 'Software Engineering'],
  ['engineering'],
  ['data-science', 'Data Science & Analytics'],
  ['business-management'],
  ['finance-banking', 'Finance'],
  ['marketing-advertising', 'Marketing & Communications'],
  ['design-creative-industries', 'Design & Creative'],
  ['healthcare-medicine', 'Healthcare'],
  ['education-research']
]
const industryNames = new Map(industryCatalog.map(({ id, label }) => [id, label]))
export const industries = [
  ['general', 'General / Any Industry'],
  ...sectors.map(([id, label]) => [id, label ?? industryNames.get(id)]),
  ['custom', 'Other']
]

export const sections = [
  'summary', 'experience', 'education', 'technical', 'soft', 'projects',
  'certifications', 'languages', 'volunteering', 'awards', 'publications', 'other'
].map(id => [id, ({
  technical: 'Technical Skills', soft: 'Soft Skills', volunteering: 'Volunteer Experience', other: 'Other Sections'
})[id] ?? standardSections[id].title])

export const preferences = [
  ['grammar', 'Improve grammar and spelling'],
  ['vocabulary', 'Improve professional vocabulary'],
  ['clarity', 'Improve clarity and readability'],
  ['achievements', 'Strengthen achievement descriptions'],
  ['ats', 'Improve ATS-friendly wording'],
  ['repetition', 'Remove repetitive content'],
  ['organization', 'Improve section organization'],
  ['layout', 'Preserve the original CV layout'],
  ['length', 'Preserve the original CV length where possible']
]

export const defaults = {
  goal: 'general', level: 'balanced', industry: 'general', customIndustry: '',
  market: 'international', language: 'original', style: 'professional',
  sections: null, preferences: ['grammar', 'clarity', 'layout', 'length'], instructions: ''
}

export function availableOptimizationSections(record) {
  if (!record) return []
  const { cvData, template, design } = getSavedDocument(record)
  const data = {
    ...cvData,
    workExperience: getVisibleHistoryEntries(cvData.workExperience ?? []),
    education: getVisibleHistoryEntries(cvData.education ?? [], true)
  }
  const groups = getSectionGroups(data, template.layout, design.columns)
  const localization = getLocalization(data.international)
  const available = new Set()
  for (const { id, hidden } of [...groups.main, ...groups.sidebar]) {
    if (hidden) continue
    const content = sectionContent(data, id, template.layout, localization)
    if (!content.blocks?.length && !content.entries?.length) continue
    if (id === 'skills') {
      if (data.skills?.technicalSkills?.some(value => value.trim())) available.add('technical')
      if (data.skills?.softSkills?.some(value => value.trim())) available.add('soft')
    } else {
      available.add(sections.some(([key]) => key === id) ? id : 'other')
    }
  }
  return sections.map(([id]) => id).filter(id => available.has(id))
}
