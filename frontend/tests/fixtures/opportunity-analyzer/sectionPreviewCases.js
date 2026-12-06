import { SECTION_STATUS as S } from '../../../src/services/opportunity-analyzer/models.js'
import { createSectionStates } from '../../../src/services/opportunity-analyzer/sections.js'

export const previewCaseLabels = {
  job: 'Job with compensation',
  scholarship: 'Scholarship with funding',
  program: 'Summer school with dates and credits',
  volunteer: 'Volunteering with missing information',
  hackathon: 'Hackathon with conflicting information',
  partial: 'Partial exchange program',
  unknown: 'Unknown category with long requirements',
  malformed: 'Unsupported and malformed payloads',
  states: 'Other section states'
}

const examples = {
  job: {
    category: 'jobs', title: 'Data Analyst',
    facts: [
      ['arrangement', 'Hybrid', 'Hybrid schedule in Porto.'],
      ['city', 'Porto', 'Hybrid schedule in Porto.'],
      ['compensation', { min: 38_000, max: 46_000, currency: 'EUR', period: 'year' }, 'Gross compensation is EUR 38,000–46,000 per year.'],
      ['languages', ['English'], 'Working language is English.']
    ],
    requirements: [
      ['technical', 'Required: SQL skills.', 'required'],
      ['experience', 'Preferred: two years of analytics experience.', 'preferred', { minimumYears: 2 }],
      ['soft', 'The description mentions collaborating with different teams.', 'unspecified']
    ]
  },
  scholarship: {
    category: 'scholarships', title: 'Graduate Research Scholarship',
    facts: [
      ['funding', null, 'The award covers tuition and some travel costs.'],
      ['academicLevel', 'Graduate', 'Graduate students may apply.'],
      ['deadline', '2027-02-03', 'Applications close on 3 February 2027.']
    ],
    requirements: [
      ['eligibility', 'Applicants must be enrolled in a graduate program.', 'required'],
      ['documents', 'A transcript is required.', 'required', { document: 'Transcript' }]
    ]
  },
  program: {
    category: 'summer-schools', title: 'Summer School in Urban Studies',
    facts: [
      ['studyFormat', 'In person', 'All seminars are in person.'],
      ['credits', '6 ECTS', 'Participants can earn 6 ECTS.'],
      ['tuition', { min: 150, max: 150, currency: 'EUR', period: 'one_time' }, 'Tuition is a single fee of EUR 150.'],
      ['startDate', '2027-06-14', 'Sessions run from 14 June through 9 July 2027.'],
      ['endDate', '2027-07-09', 'Sessions run from 14 June through 9 July 2027.']
    ],
    requirements: [['education', 'Undergraduate coursework in urban studies is preferred.', 'preferred']]
  },
  volunteer: {
    category: 'volunteering', title: 'Community Garden Volunteer',
    facts: [
      ['commitment', 'Two hours per week', 'The team asks for two hours each week.'],
      ['expenses', null, 'Ask the organizer whether any expenses can be reimbursed.']
    ],
    requirements: [['responsibilities', 'Support weekly garden maintenance.', 'unspecified']],
    missing: ['Service location and reimbursement policy require confirmation.']
  },
  hackathon: {
    category: 'hackathons', title: 'Civic Technology Hackathon',
    facts: [
      ['deadline', '2027-03-10', 'The announcement lists 10 March 2027 as the application deadline.'],
      ['deadline', '2027-03-12', 'The registration notice lists 12 March 2027 as the application deadline.'],
      ['prizes', null, 'Prizes are announced on the event date.']
    ],
    requirements: [
      ['team', 'Teams must have three members.', 'required', { quantity: 3 }],
      ['deliverables', 'A working prototype is required.', 'required']
    ]
  },
  partial: {
    category: 'exchange-programs', title: 'Semester Exchange',
    facts: [['institutions', ['Example City University'], 'The notice names Example City University as the host.']],
    requirements: [['mobility', 'Applicants may need to meet home institution mobility conditions.', 'unspecified']],
    missing: ['Funding, participating home institutions, and exact dates are unspecified.'],
    partial: true
  },
  unknown: {
    category: null, title: 'Open Call',
    facts: [
      ['summary', null, 'This open call invites applicants to contribute ideas and work samples. Details about the organization, location, schedule, and selection process will be announced later.']
    ],
    requirements: Array.from({ length: 18 }, (_, index) => [
      'other',
      `Item ${index + 1}. The notice lists a possible application task with additional instructions, supporting material, and details for reviewing submission formats.`,
      'unspecified'
    ])
  }
}

export function createSectionPreviewCase(id) {
  const overview = createSectionStates(['overview']).overview
  const requirements = createSectionStates(['requirements']).requirements

  if (id === 'states') {
    return {
      category: null,
      overview: { ...overview, status: S.INSUFFICIENT_INFORMATION },
      requirements: { ...requirements, status: S.UNAVAILABLE },
      additional: [S.NOT_REQUESTED, S.PENDING, S.FAILED].map(status => ({ ...requirements, status }))
    }
  }

  if (id === 'malformed') {
    return {
      category: null,
      overview: { ...overview, status: S.AVAILABLE, data: { schemaVersion: 99 } },
      requirements: { ...requirements, status: S.AVAILABLE, data: { schemaVersion: 1, items: [{ description: '<script>unsafe</script>' }] } }
    }
  }

  const example = examples[id] ?? examples.job
  const { category, title, facts, requirements: rows, missing = [], partial } = example

  function cite(section, type, text) {
    return {
      provenance: type === 'user_metadata' ? 'user_metadata' : 'explicit_source',
      certainty: 'explicit',
      evidenceRefs: [section.evidence.push({ type, certainty: 'explicit', text }) - 1]
    }
  }

  const fields = {
    title: [{ value: title, ...cite(overview, 'user_metadata', title) }],
    organization: [{ value: 'Example Opportunity Office', ...cite(overview, 'user_metadata', 'Example Opportunity Office') }],
    source: [{ value: { label: 'Example notice', url: 'https://example.com/opportunity' },
      provenance: 'provider_finding', certainty: 'unverified', evidenceRefs: [] }]
  }
  for (const [field, value, wording] of facts) {
    fields[field] ??= []
    fields[field].push({ value, wording, ...cite(overview, 'description', wording) })
  }

  overview.status = partial ? S.PARTIAL : S.AVAILABLE
  overview.data = { schemaVersion: 1, category, fields, missingInformation: missing }
  requirements.status = partial ? S.PARTIAL : S.AVAILABLE
  requirements.data = {
    schemaVersion: 1,
    items: rows.map(([requirementCategory, description, importance, details], index) => ({
      id: `example-${index + 1}`, category: requirementCategory, description, importance,
      ...cite(requirements, 'description', description), ...(details ? { details } : {})
    })),
    missingInformation: missing
  }

  return { category, overview, requirements }
}
