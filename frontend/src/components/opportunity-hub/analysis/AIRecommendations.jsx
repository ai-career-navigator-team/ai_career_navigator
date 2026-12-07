import { useId, useRef, useState } from 'react'
import AnalysisSection, { ClaimProvenance } from './AnalysisSection.jsx'
import { SECTION_STATUS } from '../../../services/opportunity-analyzer/models.js'
import { RECOMMENDATION_GROUPS, validateRecommendations } from '../../../services/opportunity-analyzer/recommendations.js'
import { validateRequirementsPayload } from '../../../services/opportunity-analyzer/sectionPayloads.js'
import { REQUIREMENT_CATEGORIES, REQUIREMENT_IMPORTANCE } from '../../../services/opportunity-analyzer/sectionRelevance.js'
import './aiRecommendations.css'

const groups = {
  application_strategy: ['Application Strategy', 'Review the application instructions', 'Check the official notice and note the steps or documents it asks for.'],
  skill_development: ['Skill Development', 'Review the stated skill', 'Identify what the notice asks applicants to demonstrate and consider how to prepare.'],
  cv_improvement: ['CV Improvement', 'Review the experience criterion', 'If you have relevant experience, describe it accurately and use a specific example.'],
  interview_preparation: ['Interview Preparation', 'Prepare for questions about the role', 'Review the responsibility and think of a relevant example you can discuss if asked.'],
  eligibility_improvement: ['Eligibility Improvement', 'Check the stated condition', 'Read the full condition in the official notice and ask the organizer about unclear wording.'],
  learning_resources: ['Learning Resources', 'Review the stated learning or language criterion', 'Check whether the organizer specifies a proficiency level, format, or preparation guidance.'],
  career_alignment: ['Career Alignment', 'Review the stated research criterion', 'Compare the topic and expected work with the direction you want to pursue.']
}

const priorities = { high: 'High', normal: 'Normal', unspecified: 'Unspecified' }
const priorityOrder = Object.keys(priorities)
const reasons = {
  required: 'The opportunity description identifies this as required.',
  preferred: 'The opportunity description identifies this as preferred.',
  unspecified: 'Importance is unspecified in the supplied requirements.'
}
const isActive = section => [SECTION_STATUS.AVAILABLE, SECTION_STATUS.PARTIAL].includes(section?.status)

function getValidatedItems(section, requirements) {
  if (section?.sectionId !== 'recommendations' || !Array.isArray(section.evidence) || section.evidence.length) return null
  if (!isActive(section)) return section.data === null ? [] : null

  try {
    const active = isActive(requirements)
    if (active && (!Array.isArray(requirements.evidence) ||
      requirements.evidence.some(entry => typeof entry?.text !== 'string') ||
      !validateRequirementsPayload(requirements.data, requirements.evidence))) return null
    const items = active ? requirements.data.items : []
    if (!validateRecommendations(section.data, items)) return null
    const byId = new Map(items.map(item => [item.id, item]))
    return section.data.items.map(item => ({ ...item, requirement: byId.get(item.requirementId) }))
      .sort((a, b) => priorityOrder.indexOf(a.priority) - priorityOrder.indexOf(b.priority) ||
        (a.requirementId < b.requirementId ? -1 : Number(a.requirementId > b.requirementId)))
  } catch {
    return null
  }
}

function RecommendationCard({ item, evidence }) {
  const [category, title, action] = groups[item.group]
  const { requirement } = item
  return (
    <li className="recommendation-card">
      <div className="recommendation-card-header">
        <span>{category}</span>
        <span className="opportunity-analysis-status recommendation-priority" data-priority={item.priority}>
          {priorities[item.priority]} priority
        </span>
      </div>
      <h3>{title}</h3>
      <p>{requirement.description}</p>
      <dl>
        <div><dt>Reason</dt><dd>{reasons[requirement.importance]}</dd></div>
        <div><dt>Suggested action</dt><dd>{action}</dd></div>
        <div><dt>Related requirement</dt><dd>{REQUIREMENT_CATEGORIES[requirement.category]} · {REQUIREMENT_IMPORTANCE[requirement.importance]}<ClaimProvenance claim={requirement} /></dd></div>
      </dl>
      {requirement.evidenceRefs.length > 0 && (
        <details className="opportunity-analyzer-details">
          <summary>Source evidence ({requirement.evidenceRefs.length})</summary>
          <ul className="recommendation-evidence">
            {requirement.evidenceRefs.map(ref => <li key={ref}>Evidence {ref + 1} · {evidence[ref].text}</li>)}
          </ul>
        </details>
      )}
    </li>
  )
}

export default function AIRecommendations({ section, requirements }) {
  const id = useId()
  const searchField = useRef(null)
  const [category, setCategory] = useState('')
  const [priority, setPriority] = useState('')
  const [search, setSearch] = useState('')
  const items = getValidatedItems(section, requirements)
  const categories = RECOMMENDATION_GROUPS.filter(group => items?.some(item => item.group === group))
  const activeCategory = categories.includes(category) ? category : ''
  const query = search.trim().toLowerCase()
  const visible = items?.filter(item => (!activeCategory || item.group === activeCategory) &&
    (!priority || item.priority === priority) &&
    [...groups[item.group], item.requirement.description, reasons[item.requirement.importance],
      REQUIREMENT_CATEGORIES[item.requirement.category]].join(' ').toLowerCase().includes(query))
  const filtered = Boolean(activeCategory || priority || search)

  return (
    <AnalysisSection title="AI Recommendations" section={section} supported={items !== null}>
      {items && (
        <div className="opportunity-recommendations">
          <p className="recommendation-scope">General guidance based on the opportunity requirements. Personalized AI recommendations require a trusted backend.</p>
          <dl className="recommendation-counts">
            <div><dt>Total recommendations</dt><dd>{items.length}</dd></div>
            {priorityOrder.map(value => (
              <div key={value}><dt>{priorities[value]} priority</dt><dd>{items.filter(item => item.priority === value).length}</dd></div>
            ))}
          </dl>
          {items.length === 0 ? (
            <p>No requirement-based recommendations were identified from the available information.</p>
          ) : (
            <>
              <div className="recommendation-filters">
                <div className="opportunity-analyzer-field">
                  <label htmlFor={`${id}-search`}>Search recommendations</label>
                  <input id={`${id}-search`} type="search" ref={searchField} value={search} onChange={event => setSearch(event.target.value)} />
                </div>
                <div className="opportunity-analyzer-field">
                  <label htmlFor={`${id}-category`}>Category</label>
                  <select id={`${id}-category`} value={activeCategory} onChange={event => setCategory(event.target.value)}>
                    <option value="">All categories</option>
                    {categories.map(group => <option key={group} value={group}>{groups[group][0]}</option>)}
                  </select>
                </div>
                <div className="opportunity-analyzer-field">
                  <label htmlFor={`${id}-priority`}>Priority</label>
                  <select id={`${id}-priority`} value={priority} onChange={event => setPriority(event.target.value)}>
                    <option value="">All priorities</option>
                    {priorityOrder.map(value => <option key={value} value={value}>{priorities[value]}</option>)}
                  </select>
                </div>
                <button className="recommendation-clear" type="button" disabled={!filtered} onClick={() => {
                  setCategory('')
                  setPriority('')
                  setSearch('')
                  searchField.current?.focus()
                }}>Clear filters</button>
              </div>
              <p className="recommendation-results" role="status">
                {visible.length === 0 ? 'No recommendations match these filters.' : `Showing ${visible.length} of ${items.length} recommendations.`}
              </p>
              <ul className="recommendation-list">
                {visible.map(item => <RecommendationCard key={item.requirementId} item={item} evidence={requirements.evidence} />)}
              </ul>
            </>
          )}
        </div>
      )}
    </AnalysisSection>
  )
}
