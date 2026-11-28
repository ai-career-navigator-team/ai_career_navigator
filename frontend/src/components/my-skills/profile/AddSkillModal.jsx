import { useEffect, useId, useRef, useState } from 'react'
import SkillProficiencyMeter from './SkillProficiencyMeter'
import { SKILL_CATEGORIES, SKILL_PROFICIENCY_LEVELS, validateNewSkill } from './skillModel.js'
import { findSkillSuggestions } from './skillSuggestions.js'
import '../../../styles/add-skill-modal.css'

const emptyFields = { name: '', category: '', proficiency: '', description: '' }

function FieldError({ id, children }) {
  return children ? <p id={id} className="add-skill-dialog__error" role="alert">{children}</p> : null
}

export default function AddSkillModal({ skills, onAdd, onDismiss }) {
  const id = useId()
  const dialogRef = useRef(null)
  const nameRef = useRef(null)
  const submitted = useRef(false)
  const [fields, setFields] = useState(emptyFields)
  const [errors, setErrors] = useState({})
  const [showSuggestions, setShowSuggestions] = useState(true)
  const suggestions = showSuggestions ? findSkillSuggestions(fields.name) : []

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    nameRef.current.focus()
    return () => dialog.close()
  }, [])

  function dismiss() {
    dialogRef.current.close()
    onDismiss()
  }

  function updateField(event) {
    const { name, value } = event.currentTarget
    setFields(previous => ({ ...previous, [name]: value }))
    setErrors(previous => ({ ...previous, [name]: undefined }))
    if (name === 'name') setShowSuggestions(true)
  }

  function selectSuggestion({ name, category }) {
    setFields(previous => ({ ...previous, name, category }))
    setErrors(previous => ({ ...previous, name: undefined, category: undefined }))
    setShowSuggestions(false)
    nameRef.current.focus()
  }

  function submit(event) {
    event.preventDefault()
    if (submitted.current || !dialogRef.current.open) return

    const { values, errors: validationErrors } = validateNewSkill(fields, skills)
    const [firstInvalid] = Object.keys(validationErrors)
    setErrors(validationErrors)
    if (firstInvalid) {
      event.currentTarget.elements.namedItem(firstInvalid).focus()
      return
    }

    submitted.current = true
    onAdd(values)
    dismiss()
  }

  function trapTab(event) {
    if (event.key !== 'Tab') return

    const controls = [...event.currentTarget.querySelectorAll(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)'
    )]
    const first = controls[0]
    const last = controls.at(-1)
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  function errorAttributes(field) {
    return {
      'aria-invalid': errors[field] ? true : undefined,
      'aria-describedby': errors[field] ? `${id}-${field}-error` : undefined,
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="add-skill-dialog"
      aria-labelledby={`${id}-title`}
      onCancel={event => { event.preventDefault(); dismiss() }}
      onKeyDown={trapTab}
    >
      <h2 id={`${id}-title`}>Add Skill</h2>

      <form noValidate onSubmit={submit}>
        <div className="add-skill-dialog__field">
          <label htmlFor={`${id}-name`}>Skill Name</label>
          <input
            ref={nameRef}
            id={`${id}-name`}
            name="name"
            value={fields.name}
            onChange={updateField}
            placeholder="Search suggestions or enter a custom skill"
            autoComplete="off"
            required
            {...errorAttributes('name')}
          />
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
            <FieldError id={`${id}-proficiency-error`}>{errors.proficiency}</FieldError>
          </div>
        </div>

        <div className="add-skill-dialog__field">
          <label htmlFor={`${id}-description`}>Description <span>(optional)</span></label>
          <textarea id={`${id}-description`} name="description" value={fields.description} onChange={updateField} rows={2} />
        </div>

        <div className="add-skill-dialog__actions">
          <button type="button" onClick={dismiss}>Cancel</button>
          <button type="submit">Add Skill</button>
        </div>
      </form>
    </dialog>
  )
}
