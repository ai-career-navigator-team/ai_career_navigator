import { useLocale } from '../../../lib/locale'
import { useId, useRef, useState } from 'react'
import SkillDialog from './SkillDialog'
import SkillProficiencyMeter from './SkillProficiencyMeter'
import { getProficiencyDefinition, getSkillCategory, SKILL_CATEGORIES, SKILL_PROFICIENCY_LEVELS } from './skillDefinitions.js'
import { getSkillProficiency, validateSkillForm } from './skillModel.js'
import { findSkillSuggestions } from './skillSuggestions.js'
import useSkillMutation, { getSkillMutationMessage } from './useSkillMutation.js'

const emptyFields = { name: '', category: 'other', proficiency: '', description: '' }

function FieldError({ id, children }) {
  return children ? <p id={id} className="add-skill-dialog__error" role="alert">{children}</p> : null
}

export default function SkillFormModal({ skills, skill = null, onSave, onDismiss }) {
  const { t } = useLocale()
  const id = useId()
  const nameRef = useRef(null)
  const { pending, error, perform, isPending } = useSkillMutation()
  const [fields, setFields] = useState(() => skill ? {
    name: skill.name,
    category: getSkillCategory(skill.category)?.id ?? 'other',
    proficiency: getProficiencyDefinition(skill.proficiency)?.label ?? '',
    description: skill.description ?? '',
  } : emptyFields)
  const [errors, setErrors] = useState({})
  const [showSuggestions, setShowSuggestions] = useState(!skill)
  const suggestions = showSuggestions ? findSkillSuggestions(fields.name) : []
  const hasAssessment = Boolean(skill?.assessment)
  const category = getSkillCategory(fields.category)
  const CategoryIcon = category?.icon
  const proficiency = getProficiencyDefinition(fields.proficiency)
  const effectiveProficiency = skill && getSkillProficiency(skill)
  const assessedLevel = effectiveProficiency?.source === 'Assessed' ? effectiveProficiency.level : null
  const [duplicateName, setDuplicateName] = useState('')
  const nameError = errors.name || (error?.code === 'duplicate' && fields.name === duplicateName
    ? 'This skill is already on your list.' : null)
  const storageMessage = getSkillMutationMessage(error, skill ? 'edit' : 'add')

  function updateField(event) {
    const { name, value } = event.currentTarget
    setFields(previous => ({ ...previous, [name]: value }))
    setErrors(previous => ({ ...previous, [name]: undefined }))
    if (name === 'name' && !hasAssessment) setShowSuggestions(true)
  }

  function selectSuggestion({ name }) {
    setFields(previous => ({ ...previous, name, category: 'other' }))
    setErrors(previous => ({ ...previous, name: undefined, category: undefined }))
    setShowSuggestions(false)
    nameRef.current.focus()
  }

  function submit(event) {
    event.preventDefault()
    if (isPending()) return

    const { values, errors: validationErrors } = validateSkillForm(fields, skills, skill)
    const [firstInvalid] = Object.keys(validationErrors)
    setErrors(validationErrors)
    if (firstInvalid) {
      event.currentTarget.elements.namedItem(firstInvalid).focus()
      return
    }

    setDuplicateName(fields.name)
    void perform(() => onSave(values), onDismiss)
  }

  function dismiss() {
    if (!isPending()) onDismiss()
  }

  function fieldAttributes(field, descriptionId) {
    const invalid = field === 'name' ? nameError : errors[field]
    return {
      'aria-invalid': invalid ? true : undefined,
      'aria-describedby': [descriptionId, invalid && `${id}-${field}-error`].filter(Boolean).join(' ') || undefined,
    }
  }

  return (
    <SkillDialog
      className="add-skill-dialog"
      titleId={`${id}-title`}
      initialFocus={nameRef}
      onDismiss={dismiss}
    >
      <h2 id={`${id}-title`}>{skill ? 'Edit Skill' : 'Add Skill'}</h2>

      <form noValidate onSubmit={submit}>
        <div className="add-skill-dialog__field">
          <label htmlFor={`${id}-name`}>{t('Skill Name','技能名称')}</label>
          <input
            ref={nameRef}
            id={`${id}-name`}
            name="name"
            value={fields.name}
            onChange={updateField}
            placeholder={hasAssessment ? undefined : 'Search suggestions or enter a custom skill'}
            autoComplete="off"
            readOnly={pending}
            required
            {...fieldAttributes('name', hasAssessment && `${id}-assessment-name`)}
          />
          {hasAssessment && (
            <p id={`${id}-assessment-name`}>Only capitalization or spacing can change for a skill with an assessment.</p>
          )}
          <FieldError id={`${id}-name-error`}>{nameError}</FieldError>
        </div>

        {showSuggestions && (
          <div className="add-skill-dialog__suggestions">
            <p id={`${id}-suggestions`}>Skill Suggestions</p>
            {suggestions.length ? (
              <ul role="list" aria-labelledby={`${id}-suggestions`}>
                {suggestions.map(suggestion => (
                  <li key={suggestion.name}>
                    <button type="button" disabled={pending} onClick={() => selectSuggestion(suggestion)}>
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
            <label htmlFor={`${id}-category`}>{t('Category','类别')} <small>· {t('Unassigned','未分配')}</small></label>
            <select
              id={`${id}-category`}
              name="category"
              value={fields.category}
              onChange={updateField}
              disabled
              {...fieldAttributes('category', category && `${id}-category-description`)}
            >
              <option value="">Choose a category</option>
              {SKILL_CATEGORIES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
            {category && (
              <p id={`${id}-category-description`} className="skill-profile__category">
                <CategoryIcon size={15} aria-hidden="true" />
                {category.description}
              </p>
            )}
            <FieldError id={`${id}-category-error`}>{errors.category}</FieldError>
          </div>

          <div className="add-skill-dialog__field">
            <label htmlFor={`${id}-proficiency`}>Proficiency Level</label>
            <select
              id={`${id}-proficiency`}
              name="proficiency"
              value={fields.proficiency}
              onChange={updateField}
              disabled={pending}
              required
              {...fieldAttributes('proficiency', (proficiency || assessedLevel) && `${id}-proficiency-description`)}
            >
              <option value="">Choose a level</option>
              {SKILL_PROFICIENCY_LEVELS.map(({ rank, label }) => <option key={rank}>{label}</option>)}
            </select>
            {proficiency && <SkillProficiencyMeter level={proficiency.label} />}
            {(proficiency || assessedLevel) && (
              <div id={`${id}-proficiency-description`}>
                {proficiency && <p>{proficiency.description}</p>}
                {assessedLevel && <p>Assessed level: {assessedLevel}. This field edits your self-reported level.</p>}
              </div>
            )}
            <FieldError id={`${id}-proficiency-error`}>{errors.proficiency}</FieldError>
          </div>
        </div>

        <div className="add-skill-dialog__field">
          <label htmlFor={`${id}-description`}>Description <span>(optional)</span></label>
          <textarea id={`${id}-description`} name="description" maxLength={1000} value={fields.description} onChange={updateField} readOnly={pending} rows={2} />
        </div>

        {pending && <p role="status">Saving changes…</p>}
        {storageMessage && <p className="add-skill-dialog__error" role="alert">{storageMessage}</p>}
        <div className="skill-dialog__actions add-skill-dialog__actions">
          <button type="button" onClick={dismiss} aria-disabled={pending || undefined}>{t('Cancel','取消')}</button>
          <button type="submit" aria-disabled={pending || undefined}>{skill ? 'Save Changes' : 'Add Skill'}</button>
        </div>
      </form>
    </SkillDialog>
  )
}
