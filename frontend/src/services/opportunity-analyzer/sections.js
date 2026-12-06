import {
  ANALYZER_SECTIONS
} from '../opportunityAnalyzerConfiguration.js'

import { SECTION_STATUS } from './models.js'

const definitions = {
  overview: {
    description: 'Understand the opportunity and its essential details.',
    dependencies: [],
    personalization: 'none',
    relevantSources: []
  },

  requirements: {
    description: 'Identify qualifications, skills and experience requirements.',
    dependencies: [],
    personalization: 'none',
    relevantSources: []
  },

  compatibility: {
    description: 'Compare opportunity requirements with available personal information.',
    dependencies: ['requirements'],
    personalization: 'required',
    relevantSources: ['profile', 'skills', 'cv', 'goals']
  },

  skillGaps: {
    description: 'Identify potential gaps between required and available skills.',
    dependencies: ['requirements'],
    personalization: 'required',
    relevantSources: ['skills', 'cv', 'profile']
  },

  eligibility: {
    description: 'Evaluate mandatory eligibility conditions where evidence is available.',
    dependencies: ['requirements'],
    personalization: 'optional',
    relevantSources: ['profile', 'cv']
  },

  recommendations: {
    description: 'Provide evidence-based guidance for improving an application.',
    dependencies: [],
    personalization: 'optional',
    relevantSources: ['profile', 'skills', 'cv', 'goals', 'careerTest']
  },

  actionPlan: {
    description: 'Identify application preparation tasks and next steps.',
    dependencies: [],
    personalization: 'optional',
    relevantSources: ['profile', 'skills', 'cv', 'goals']
  },

  risk: {
    description: 'Identify potential warning signs requiring further verification.',
    dependencies: [],
    personalization: 'none',
    relevantSources: []
  }
}

export const ANALYSIS_SECTION_REGISTRY = Object.freeze(
  Object.fromEntries(
    Object.entries(ANALYZER_SECTIONS).map(([id, label]) => [
      id,
      Object.freeze({
        id,
        label,
        ...definitions[id],
        dependencies: Object.freeze([...definitions[id].dependencies]),
        relevantSources: Object.freeze([...definitions[id].relevantSources])
      })
    ])
  )
)

export function getAnalysisSection(id) {
  return Object.hasOwn(ANALYSIS_SECTION_REGISTRY, id)
    ? ANALYSIS_SECTION_REGISTRY[id]
    : null
}

export function createSectionStates(requestedSections = []) {
  const requested = new Set(requestedSections)

  return Object.fromEntries(
    Object.keys(ANALYSIS_SECTION_REGISTRY).map(id => [
      id,
      {
        sectionId: id,
        status: requested.has(id)
          ? SECTION_STATUS.PENDING
          : SECTION_STATUS.NOT_REQUESTED,
        data: null,
        evidence: [],
        warnings: [],
        limitations: []
      }
    ])
  )
}

export function getSectionDependencies(id, requestedSections = []) {
  const section = getAnalysisSection(id)

  if (!section) return null

  return {
    requested: section.dependencies.filter(
      dependency => requestedSections.includes(dependency)
    ),
    missing: section.dependencies.filter(
      dependency => !requestedSections.includes(dependency)
    )
  }
}
