import { useId, useRef, useState } from 'react'
import SkillDialog from './SkillDialog'
import SkillProficiencyMeter from './SkillProficiencyMeter'
import { SKILL_CATEGORIES, SKILL_PROFICIENCY_LEVELS, validateSkillForm } from './skillModel.js'
import { findSkillSuggestions } from './skillSuggestions.js'

const emptyFields = { name: '', category: '', proficiency: '', description: '' }

function FieldError({ id, children }) {
  return children ? <p id={id} className="add-skill-dialog__error" role="alert">{children}</p> : null
}

export default function SkillFormModal({ skills, skill = null, onSave, onDismiss }) {
  const id = useId()
  const nameRef = useRef(null)
  const submitted = useRef(false)
  const [fields, setFields] = useState(() => skill ? {
    name: skill.name,
    category: skill.category,
    proficiency: skill.proficiency ?? '',
    description: skill.description ?? '',
  } : emptyFields)
  const [errors, setErrors] = useState({})
  const [showSuggestions, setShowSuggestions] = useState(!skill)
  const suggestions = showSuggestions ? findSkillSuggestions(fields.name) : []
  const hasAssessment = Boolean(skill?.assessment)

  function updateField(event) {
    const { name, value } = event.currentTarget
    setFields(previous => ({ ...previous, [name]: value }))
    setErrors(previous => ({ ...previous, [name]: undefined }))
    if (name === 'name' && !hasAssessment) setShowSuggestions(true)
  }

  function selectSuggestion({ name, category }) {
    setFields(previous => ({ ...previous, name, category }))
    setErrors(previous => ({ ...previous, name: undefined, category: undefined }))
    setShowSuggestions(false)
    nameRef.current.focus()
  }

  function submit(event) {
    event.preventDefault()
    if (submitted.current) return

    const { values, errors: validationErrors } = validateSkillForm(fields, skills, skill)
    const [firstInvalid] = Object.keys(validationErrors)
    setErrors(validationErrors)
    if (firstInvalid) {
      event.currentTarget.elements.namedItem(firstInvalid).focus()
      return
    }

    submitted.current = true
    onSave(values)
    onDismiss()
  }

  function errorAttributes(field) {
    return {
      'aria-invalid': errors[field] ? true : undefined,
      'aria-describedby': errors[field] ? `${id}-${field}-error` : undefined,
    }
  }

  return (
    <SkillDialog
      className="add-skill-dialog"
      titleId={`${id}-title`}
      initialFocus={nameRef}
      onDismiss={onDismiss}
    >
      <h2 id={`${id}-title`}>{skill ? 'Edit Skill' : 'Add Skill'}</h2>

      <form noValidate onSubmit={submit}>
        <div className="add-skill-dialog__field">
          <label htmlFor={`${id}-name`}>Skill Name</label>
          <input
            ref={nameRef}
            id={`${id}-name`}
            name="name"
            value={fields.name}
            onChange={updateField}
            placeholder={hasAssessment ? undefined : 'Search suggestions or enter a custom skill'}
            autoComplete="off"
            required
            {...errorAttributes('name')}
            aria-describedby={[
              hasAssessment && `${id}-assessment-name`,
              errors.name && `${id}-name-error`,
            ].filter(Boolean).join(' ') || undefined}
          />
          {hasAssessment && (
            <p id={`${id}-assessment-name`}>Only capitalization or spacing can change for a skill with an assessment.</p>
          )}
          <FieldError id={`${id}-name-error`}>{errors.name}</FieldError>
        </div>

        {showSuggestions && (
          <div className="add-skill-dialog__suggestions">
            <p id={`${id}-suggestions`}>Skill Suggestions</p>
            {suggestions.length ? (
              <ul role="list" aria-labelledby={`${id}-suggestions`}>
                {suggestions.map(suggestion => (
                  <li key={suggestion.name}>
                    <button type="button" onClick={() => selectSuggestion(suggestion)}>
                      {suggestion.name}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p role="status">No matches. You can add this as a custom skill.</p>
            )}
          </div>
        )}

        <div className="add-skill-dialog__columns">
          <div className="add-skill-dialog__field">
            <label htmlFor={`${id}-category`}>Category</label>
            <select
              id={`${id}-category`}
              name="category"
              value={fields.category}
              onChange={updateField}
              required
              {...errorAttributes('category')}
            >
              <option value="">Choose a category</option>
              {SKILL_CATEGORIES.map(category => <option key={category}>{category}</option>)}
            </select>
            <FieldError id={`${id}-category-error`}>{errors.category}</FieldError>
          </div>

          <div className="add-skill-dialog__field">
            <label htmlFor={`${id}-proficiency`}>Proficiency Level</label>
            <select
              id={`${id}-proficiency`}
              name="proficiency"
              value={fields.proficiency}
              onChange={updateField}
              required
              {...errorAttributes('proficiency')}
            >
              <option value="">Choose a level</option>
              {SKILL_PROFICIENCY_LEVELS.map(level => <option key={level}>{level}</option>)}
            </select>
            {fields.proficiency && <SkillProficiencyMeter level={fields.proficiency} />}
            {skill?.assessment?.status === 'completed' && skill.assessment.proficiency && (
              <p>Assessed level: {skill.assessment.proficiency}. This field edits your self-reported level.</p>
            )}
            <FieldError id={`${id}-proficiency-error`}>{errors.proficiency}</FieldError>
          </div>
        </div>

        <div className="add-skill-dialog__field">
          <label htmlFor={`${id}-description`}>Description <span>(optional)</span></label>
          <textarea id={`${id}-description`} name="description" value={fields.description} onChange={updateField} rows={2} />
        </div>

        <div className="skill-dialog__actions add-skill-dialog__actions">
          <button type="button" onClick={onDismiss}>Cancel</button>
          <button type="submit">{skill ? 'Save Changes' : 'Add Skill'}</button>
        </div>
      </form>
    </SkillDialog>
  )
}
