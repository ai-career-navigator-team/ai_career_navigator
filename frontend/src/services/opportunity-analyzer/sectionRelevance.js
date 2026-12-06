import { EXPLORE_CATEGORY_DISCOVERY } from '../opportunityExploreCriteria.js'

export const OVERVIEW_FIELDS = Object.freeze({
  title: 'Opportunity title', organization: 'Organization', summary: 'Summary',
  country: 'Country', city: 'City', arrangement: 'Work or participation arrangement',
  participationType: 'Employment or participation type', experienceLevel: 'Experience level',
  duration: 'Duration', startDate: 'Start date', endDate: 'End date',
  deadline: 'Application deadline', compensation: 'Compensation', funding: 'Funding',
  languages: 'Language requirements', source: 'Original source', application: 'Application information',
  studyFormat: 'Study format', tuition: 'Tuition or fees', credits: 'Academic credits',
  certification: 'Certification', commitment: 'Time commitment', expenses: 'Expenses',
  registration: 'Registration', prizes: 'Prizes', researchField: 'Research field',
  institutions: 'Participating institutions', academicLevel: 'Academic level'
})

export const REQUIREMENT_CATEGORIES = Object.freeze({
  qualification: 'Qualifications', technical: 'Technical skills', soft: 'Soft skills',
  education: 'Education', experience: 'Experience', language: 'Languages',
  certification: 'Certifications', eligibility: 'Eligibility conditions',
  documents: 'Application documents', responsibilities: 'Responsibilities',
  application: 'Application process', commitment: 'Commitment', registration: 'Registration',
  team: 'Team requirements', deliverables: 'Deliverables', mobility: 'Mobility requirements',
  research: 'Research requirements', other: 'Other requirements'
})

export const REQUIREMENT_IMPORTANCE = Object.freeze({
  required: 'Required', preferred: 'Preferred', unspecified: 'Importance unspecified'
})

const commonFields = ['title', 'organization', 'summary', 'country', 'city', 'deadline', 'source', 'application']
const commonRequirements = ['eligibility', 'documents', 'application']
const employment = ['arrangement', 'participationType', 'experienceLevel', 'duration', 'compensation', 'languages']
const employmentRequirements = ['qualification', 'technical', 'soft', 'education', 'experience', 'language', 'certification', 'responsibilities']
const study = ['studyFormat', 'academicLevel', 'tuition', 'funding', 'duration', 'startDate', 'endDate', 'credits', 'certification', 'languages']
const studyRequirements = ['education', 'language', 'certification']
const event = ['arrangement', 'startDate', 'endDate', 'registration', 'tuition']
const competition = [...event, 'prizes', 'participationType']

const categoryRules = {
  jobs: [employment, employmentRequirements],
  internships: [[...employment, 'startDate', 'endDate'], employmentRequirements],
  scholarships: [['funding', 'academicLevel', 'duration'], ['education', 'language']],
  'academic-programs': [study, studyRequirements],
  'summer-schools': [study, studyRequirements],
  'winter-schools': [study, studyRequirements],
  volunteering: [['arrangement', 'commitment', 'duration', 'expenses', 'certification'], ['responsibilities', 'commitment', 'certification']],
  'events-conferences': [event, ['registration']],
  competitions: [competition, ['registration', 'team', 'deliverables']],
  research: [['researchField', 'academicLevel', 'funding', 'duration', 'startDate', 'endDate'], ['research', 'education', 'experience']],
  'exchange-programs': [[...study, 'institutions'], [...studyRequirements, 'mobility']],
  hackathons: [competition, ['registration', 'technical', 'team', 'deliverables']]
}

export function getSectionRelevance(category) {
  const [fields, requirements] = Object.hasOwn(categoryRules, category) ? categoryRules[category] : [[], []]
  return { fields: [...commonFields, ...fields], requirements: [...commonRequirements, ...requirements] }
}

export function getSectionCategoryLabel(category) {
  return Object.hasOwn(EXPLORE_CATEGORY_DISCOVERY, category)
    ? EXPLORE_CATEGORY_DISCOVERY[category].name
    : 'Category unspecified'
}

export function isSectionCategory(category) {
  return category === null || Object.hasOwn(EXPLORE_CATEGORY_DISCOVERY, category)
}
