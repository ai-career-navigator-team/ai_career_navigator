import { useId, useState } from 'react'
import { useUser } from '../context/UserContext'
import { getSkillWorkspace } from '../services/skillWorkspace.js'
import { assessmentSessionRepository } from '../services/assessmentSessionRepository.js'
import useSkillCollection from '../components/my-skills/profile/useSkillCollection'
import useAssessmentSessionRecords from '../components/my-skills/assessment/useAssessmentSessionRecords'
import { projectSkillAssessments } from '../components/my-skills/profile/skillAssessmentProfile.js'

import { ArrowLeft, Search } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { skillComparisonTypesPath, skillProfilePath } from '../components/my-skills/mySkillsSections.js'
import { getSkillProficiency } from '../components/my-skills/profile/skillModel.js'
import MySkillsNavigation from '../components/my-skills/MySkillsNavigation'
import {
  getComparisonType,
  isComparisonSkillEligible,
  reconcileComparisonSelection,
  toggleComparisonSkill,
  canContinueComparison,
} from '../components/my-skills/comparison/skillComparisonSelection.js'
import {
  SKILL_CATEGORIES,
  getSkillCategory,
  getProficiencyDefinition,
} from '../components/my-skills/profile/skillDefinitions.js'
import {
  DEFAULT_SKILL_QUERY,
  selectVisibleSkills,
} from '../components/my-skills/profile/skillListQuery.js'
import '../styles/my-skills.css'
import '../styles/skill-comparison.css'

export default function SkillComparisonSelection() {
  const [params] = useSearchParams()
  const types = params.getAll('type')
  const type = types.length === 1 ? types[0] : null
  const configuration = getComparisonType(type)

  return (
    <div className="my-skills">
      <MySkillsNavigation>
        <main className="my-skills__main skill-comparison">
          <Link
            to={configuration ? { pathname: skillComparisonTypesPath, search: new URLSearchParams({ type }).toString() } : skillComparisonTypesPath}
            className="skill-comparison__back"
          >
            <ArrowLeft size={18} aria-hidden="true" />
            Back to Compare Skills
          </Link>

          <section className="skill-comparison__hero">
            <h1>Select Skills</h1>
            <p>Choose the skills you want to compare.</p>
          </section>

          {configuration ? (
            <ComparisonWorkspace type={type} />
          ) : (
            <p role="status" className="comparison-selection__summary">Choose a valid comparison type from Compare Skills first.</p>
          )}
        </main>
      </MySkillsNavigation>
    </div>
  )
}

function ComparisonWorkspace({ type }) {
  const { profile } = useUser()
  const scope = getSkillWorkspace(profile)

  return (
    <ComparisonWorkspaceContent
      key={JSON.stringify([scope, type])}
      scope={scope}
      type={type}
    />
  )
}

function ComparisonWorkspaceContent({ scope, type }) {
  const collection = useSkillCollection(scope)
  const assessments = useAssessmentSessionRecords(
    assessmentSessionRepository,
    scope
  )

  if (collection.error || assessments.error) {
    return (
      <section role="alert" className="comparison-selection__summary">
        <p>{collection.error ? 'Unable to load your skills.' : 'Unable to load your assessment records.'}</p>
        <button type="button" className="skill-comparison__back" onClick={collection.error ? collection.retry : assessments.reload}>Try Again</button>
      </section>
    )
  }

  if (!collection.skills || assessments.loading) {
    return <p role="status" className="comparison-selection__summary">Loading your skills…</p>
  }

  if (collection.skills.length === 0) {
    return (
      <section className="comparison-selection__summary">
        <h2>No Skills Yet</h2>
        <p>Add skills to your profile before starting a comparison.</p>
        <Link
          to={skillProfilePath}
          className="skill-comparison__start"
        >
          Go to My Skill Profile
        </Link>
      </section>
    )
  }

  const skills = projectSkillAssessments(
    collection.skills,
    assessments.records,
    scope
  )

  return <SelectionContent type={type} skills={skills} />
}

function SelectionContent({ type, skills }) {
  const nextStepId = useId()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [selectedIds, setSelectedIds] = useState([])

  const configuration = getComparisonType(type)

  const selection = reconcileComparisonSelection(
    selectedIds,
    skills,
    type
  )

  if (selection.length !== selectedIds.length) setSelectedIds(selection)

  const visibleSkills = selectVisibleSkills(skills, {
    ...DEFAULT_SKILL_QUERY,
    search,
    category,
  })

  const ready = canContinueComparison(
    selection,
    skills,
    type
  )

  return (
    <section className="comparison-selection">
      <div className="comparison-selection__summary">
        <h2>{configuration.title}</h2>
        <p>
          {configuration.max === 1
            ? 'Select one skill.'
            : `Select at least ${configuration.min} ${
                configuration.min === 1 ? 'skill' : 'skills'
              }.`}
        </p>
        <strong role="status">
          {selection.length} selected
        </strong>
        <button type="button" className="skill-comparison__back comparison-selection__clear"
          onClick={() => setSelectedIds([])} disabled={!selection.length}>Clear Selection</button>
      </div>

      <div className="comparison-selection__filters">
        <label>
          Search skills
          <span className="comparison-selection__search">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search your skills..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </span>
        </label>

        <label>
          Category
          <select
            value={category}
            onChange={event => setCategory(event.target.value)}
          >
            <option value="">All Categories</option>
            {SKILL_CATEGORIES.map(item => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <fieldset className="comparison-selection__list">
        <legend>Your Skills</legend>

        {visibleSkills.length === 0 && (
          <p role="status">No skills match your search and category filters.</p>
        )}

        {visibleSkills.map(skill => {
          const eligible = isComparisonSkillEligible(skill, type)
          const selected = selection.includes(skill.id)
          const { level, source } = getSkillProficiency(skill)
          const selfReported = getProficiencyDefinition(skill.proficiency)?.label

          return (
            <label
              key={skill.id}
              className={`comparison-type ${
                selected ? 'comparison-type--selected' : ''
              }`}
            >
              <input
                type={configuration.max === 1 ? 'radio' : 'checkbox'}
                name="comparison-skills"
                checked={selected}
                disabled={!eligible}
                onChange={() => setSelectedIds(previous =>
                  toggleComparisonSkill(previous, skill.id, skills, type)
                )}
              />

              <span className="comparison-type__copy">
                <strong>{skill.name}</strong>
                <span>
                  {getSkillCategory(skill.category)?.label ?? 'Uncategorized'}
                </span>
                <span>{level ? `${source} · ${level}` : 'Proficiency unavailable'}</span>
                {source === 'Assessed' && selfReported && <span>Self-reported · {selfReported}</span>}
                {!eligible && <span>{configuration.requiresAssessment
                  ? 'Requires both a self-reported level and a validated assessed level.'
                  : 'Requires a valid proficiency level.'}</span>}
              </span>
            </label>
          )
        })}
      </fieldset>

      <div className="comparison-types__actions">
        <button type="button" disabled aria-describedby={nextStepId}>
          Continue
        </button>

        <p id={nextStepId} role="status">
          {ready && 'Your selection is ready. '}The next step for this comparison is not available yet.
        </p>
      </div>
    </section>
  )
}
