import { validateRiskReview } from './riskReview.js'
import { validateActionPlan } from './actionPlan.js'
import { validateRecommendations } from './recommendations.js'
import { validateUnassessedReview } from './gapEligibility.js'
import {
  ANALYSIS_RESULT_VERSION,
  ANALYSIS_STATUS as S,
  SECTION_STATUS as SS,
  ANALYSIS_ERROR as E,
  EVIDENCE_TYPE,
  EVIDENCE_CERTAINTY
} from './models.js'

import {
  ANALYSIS_SECTION_REGISTRY
} from './sections.js'

import { validateTypedSection } from './sectionPayloads.js'
import { validateCompatibilityPayload } from './compatibilityValidation.js'

const isRecord = value =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [Object.prototype, null].includes(
    Object.getPrototypeOf(value)
  )

const isText = value =>
  typeof value === 'string' &&
  value.trim().length > 0

const isTextArray = value =>
  Array.isArray(value) &&
  value.every(isText)

const isDate = value =>
  typeof value === 'string' &&
  Number.isFinite(Date.parse(value))

const sameSections = (actual, expected) =>
  Array.isArray(actual) &&
  actual.length === expected.length &&
  new Set(actual).size === actual.length &&
  expected.every(id => actual.includes(id))

function invalid(code = E.INVALID_RESPONSE) {
  return {
    ok: false,
    result: null,
    error: {
      code,
      message: code === E.UNSUPPORTED_VERSION
        ? 'Unsupported analysis response version.'
        : 'The analysis provider returned an invalid response.',
      recoverable: true
    }
  }
}

function isJsonValue(value, budget, depth = 0) {
  budget.nodes -= 1
  if (budget.nodes < 0 || depth > 20) return false

  if (value === null || typeof value === 'boolean') return true

  if (typeof value === 'string') {
    budget.characters -= value.length
    return value.length <= 100_000 && budget.characters >= 0
  }

  if (typeof value === 'number') return Number.isFinite(value)

  const array = Array.isArray(value)
  if (!array && !isRecord(value)) return false
  if (array && value.length > 1000) return false

  const keys = Object.keys(value)
  if (keys.length > 1000 || (array && keys.length !== value.length)) return false

  return keys.every((key, index) => {
    budget.characters -= key.length
    if (budget.characters < 0 || (array ? key !== String(index)
      : ['__proto__', 'constructor', 'prototype'].includes(key))) return false

    const property = Object.getOwnPropertyDescriptor(value, key)
    return Object.hasOwn(property, 'value') && isJsonValue(property.value, budget, depth + 1)
  })
}

function validateEvidence(evidence, request) {
  if (!Array.isArray(evidence)) return false

  return evidence.every(item => {
    if (
      !isRecord(item) ||
      !Object.values(EVIDENCE_TYPE).includes(item.type) ||
      !Object.values(EVIDENCE_CERTAINTY).includes(item.certainty) ||
      !isText(item.text)
    ) {
      return false
    }

    if (item.type === EVIDENCE_TYPE.DESCRIPTION) {
      return request.source.normalizedDescription.includes(
        item.text
      ) || request.source.originalDescription.includes(
        item.text
      )
    }

    if (item.type === EVIDENCE_TYPE.USER_METADATA) {
      return Object.values(request.metadata).includes(item.text)
    }

    if (item.type === EVIDENCE_TYPE.AUTHORIZED_PROFILE) {
      return (
        request.personalization.availabilityVerified === true &&
        request.personalization.requestedSources.includes(
          item.sourceId
        ) &&
        request.personalization.availableSources.includes(
          item.sourceId
        )
      )
    }

    if (item.type === EVIDENCE_TYPE.UNKNOWN) {
      return item.certainty === EVIDENCE_CERTAINTY.UNVERIFIED
    }

    return true
  })
}

function validateSection(section, id, requested, request) {
  if (
    !isRecord(section) ||
    section.sectionId !== id ||
    !Object.values(SS).includes(section.status) ||
    !validateEvidence(section.evidence, request) ||
    !isTextArray(section.warnings) ||
    !isTextArray(section.limitations)
  ) {
    return false
  }

  if (!requested) {
    return (
      section.status === SS.NOT_REQUESTED &&
      section.data === null &&
      section.evidence.length === 0 &&
      section.warnings.length === 0 &&
      section.limitations.length === 0
    )
  }

  if ([SS.NOT_REQUESTED, SS.PENDING].includes(section.status)) {
    return false
  }

  if ([SS.AVAILABLE, SS.PARTIAL].includes(section.status)) {
    return isRecord(section.data) &&
      Object.keys(section.data).length > 0 &&
      validateTypedSection(id, section.data, section.evidence, request.category)
  }

  return section.data === null
}

export function validateAnalysisResponse(
  response,
  request,
  provider,
  capabilities
) {
  try {
    if (
      !isRecord(response) ||
      response.ok !== true ||
      response.error !== null ||
      !isRecord(response.result)
    ) {
      return invalid()
    }

    const result = response.result

    if (result.schemaVersion !== ANALYSIS_RESULT_VERSION) {
      return invalid(E.UNSUPPORTED_VERSION)
    }

    if (
      !isJsonValue(result, { nodes: 20_000, characters: 1_000_000 }) ||
      result.requestId !== request.requestId ||
      result.providerId !== provider.id ||
      !isText(result.analysisId) ||
      ![S.COMPLETED, S.PARTIAL].includes(result.status) ||
      result.outputLanguage !== request.outputLanguage ||
      result.category !== request.category ||
      !sameSections(
        result.requestedSections,
        request.requestedSections
      ) ||
      !isDate(result.createdAt) ||
      result.createdAt !== request.createdAt ||
      !isDate(result.completedAt) ||
      Date.parse(result.completedAt) < Date.parse(result.createdAt) ||
      !isRecord(result.sections) ||
      !validateEvidence(result.evidence, request) ||
      !isTextArray(result.missingInformation) ||
      !isTextArray(result.warnings) ||
      !isTextArray(result.limitations)
    ) {
      return invalid()
    }

    const sectionIds = Object.keys(ANALYSIS_SECTION_REGISTRY)

    if (!sameSections(Object.keys(result.sections), sectionIds)) {
      return invalid()
    }

    for (const id of sectionIds) {
      const requested = request.requestedSections.includes(id)
      const section = result.sections[id]

      if (!validateSection(section, id, requested, request)) {
        return invalid()
      }

      if (
        requested &&
        capabilities &&
        !capabilities.supportedSections.includes(id) &&
        section.status !== SS.UNAVAILABLE
      ) {
        return invalid()
      }
    }

    const compatibility = result.sections.compatibility
    if ([SS.AVAILABLE, SS.PARTIAL].includes(compatibility.status)) {
      const requirements = result.sections.requirements
      // No authenticated profile snapshot is available in the current contract.
      // Reject personalized results until the trusted backend adapter is implemented.
      if (!request.personalization.availabilityVerified ||
          ![SS.AVAILABLE, SS.PARTIAL].includes(requirements.status) ||
          !validateCompatibilityPayload(compatibility.data, requirements.data.items, compatibility.evidence) ||
          compatibility.data.summary.assessedCount === 0) return invalid()
    }

    // No authenticated profile evidence is available. Never accept a personal verdict.
    for (const id of ['skillGaps', 'eligibility']) {
      const section = result.sections[id]
      if (section.status === SS.AVAILABLE) return invalid()
      if (section.status === SS.PARTIAL) {
        const requirements = result.sections.requirements
        if (![SS.AVAILABLE, SS.PARTIAL].includes(requirements.status) ||
            section.evidence.length !== 0 ||
            !validateUnassessedReview(id, section.data, requirements.data.items)) return invalid()
      }
    }

    const recommendations = result.sections.recommendations
    if ([SS.AVAILABLE, SS.PARTIAL].includes(recommendations.status)) {
      const requirements = result.sections.requirements
      const items = [SS.AVAILABLE, SS.PARTIAL].includes(requirements.status) ? requirements.data.items : []
      if (recommendations.evidence.length !== 0 ||
          !validateRecommendations(recommendations.data, items)) return invalid()
    }

    const actionPlan = result.sections.actionPlan
    if ([SS.AVAILABLE, SS.PARTIAL].includes(actionPlan.status)) {
      const requirements = result.sections.requirements
      const items = [SS.AVAILABLE, SS.PARTIAL].includes(requirements.status) ? requirements.data.items : []
      const linked = [SS.AVAILABLE, SS.PARTIAL].includes(recommendations.status) ? recommendations.data : null
      if (actionPlan.evidence.length !== 0 || !validateActionPlan(actionPlan.data, items, linked)) return invalid()
    }

    const risk = result.sections.risk
    if ([SS.AVAILABLE, SS.PARTIAL].includes(risk.status)) {
      if (!validateRiskReview(risk.data, risk.evidence, request.source.originalDescription)) return invalid()
    }

    const allAvailable = request.requestedSections.every(
      id => result.sections[id].status === SS.AVAILABLE
    )

    if ((result.status === S.COMPLETED) !== allAvailable) {
      return invalid()
    }

    if (
      result.status === S.PARTIAL &&
      capabilities?.partialResults === false
    ) {
      return invalid()
    }

    return {
      ok: true,
      result: structuredClone(result),
      error: null
    }
  } catch {
    return invalid()
  }
}
