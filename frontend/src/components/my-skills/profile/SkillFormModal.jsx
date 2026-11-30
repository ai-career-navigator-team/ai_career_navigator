import { skillLabel } from '../skillLabels'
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
  const nameError = errors.name
  const storageMessage = getSkillMutationMessage(error, skill ? 'edit' : 'add', t)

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
      <h2 id={`${id}-title`}>{skill ? t('Edit Skill', '编辑技能') : t('Add Skill', '添加技能')}</h2>

      <form noValidate onSubmit={submit}>
        <div className="add-skill-dialog__field">
          <label htmlFor={`${id}-name`}>{t('Skill Name','技能名称')}</label>
          <input
            ref={nameRef}
            id={`${id}-name`}
            name="name"
            value={fields.name}
            onChange={updateField}
            placeholder={hasAssessment ? undefined : t('Search suggestions or enter a custom skill', '搜索建议或输入自定义技能')}
            autoComplete="off"
            readOnly={pending}
            required
            {...fieldAttributes('name', hasAssessment && `${id}-assessment-name`)}
          />
          {hasAssessment && (
            <p id={`${id}-assessment-name`}>{t('Only capitalization or spacing can change for a skill with an assessment.', '已评估的技能名称仅可修改大小写或空格。')}</p>
          )}
          <FieldError id={`${id}-name-error`}>{nameError && skillLabel(t, nameError)}</FieldError>
        </div>

        {showSuggestions && (
          <div className="add-skill-dialog__suggestions">
            <p id={`${id}-suggestions`}>{t('Skill Suggestions', '技能建议')}</p>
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
              <p role="status">{t('No matches. You can add this as a custom skill.', '没有匹配项，可添加自定义技能。')}</p>
            )}
          </div>
        )}

        <div className="add-skill-dialog__columns">
          <div className="add-skill-dialog__field">
            <label htmlFor={`${id}-category`}>{t('Category','类别')}</label>
            <select
              id={`${id}-category`}
              name="category"
              value={fields.category}
              onChange={updateField}
              disabled={pending}
              {...fieldAttributes('category', category && `${id}-category-description`)}
            >
              <option value="">{t('Choose a category', '选择类别')}</option>
              {SKILL_CATEGORIES.map(({ id, label }) => <option key={id} value={id}>{skillLabel(t, label)}</option>)}
            </select>
            {category && (
              <p id={`${id}-category-description`} className="skill-profile__category">
                <CategoryIcon size={15} aria-hidden="true" />
                {skillLabel(t, category.description)}
              </p>
            )}
            <FieldError id={`${id}-category-error`}>{errors.category && skillLabel(t, errors.category)}</FieldError>
          </div>

          <div className="add-skill-dialog__field">
            <label htmlFor={`${id}-proficiency`}>{t('Self-reported proficiency', '自评熟练度')}</label>
            <select
              id={`${id}-proficiency`}
              name="proficiency"
              value={fields.proficiency}
              onChange={updateField}
              disabled={pending}
              {...fieldAttributes('proficiency', (proficiency || assessedLevel) && `${id}-proficiency-description`)}
            >
              <option value="">{t('Choose a level', '选择等级')}</option>
              {SKILL_PROFICIENCY_LEVELS.map(({ rank, label }) => <option key={rank} value={label}>{skillLabel(t, label)}</option>)}
            </select>
            {proficiency && <SkillProficiencyMeter level={proficiency.label} />}
            {(proficiency || assessedLevel) && (
              <div id={`${id}-proficiency-description`}>
                {proficiency && <p>{skillLabel(t, proficiency.description)}</p>}
                {assessedLevel && <p>{t(`Assessed level: ${assessedLevel}. This field edits your self-reported level.`, `实操等级：${skillLabel(t, assessedLevel)}。此字段用于编辑自评等级。`)}</p>}
              </div>
            )}
            <FieldError id={`${id}-proficiency-error`}>{errors.proficiency && skillLabel(t, errors.proficiency)}</FieldError>
          </div>
        </div>

        <div className="add-skill-dialog__field">
          <label htmlFor={`${id}-description`}>{t('Description (optional)', '描述（选填）')}</label>
          <textarea id={`${id}-description`} name="description" maxLength={1000} value={fields.description} onChange={updateField} readOnly={pending} rows={2} />
        </div>

        {pending && <p role="status">{t('Saving changes…', '正在保存…')}</p>}
        {storageMessage && <p className="add-skill-dialog__error" role="alert">{storageMessage}</p>}
        <div className="skill-dialog__actions add-skill-dialog__actions">
          <button type="button" onClick={dismiss} aria-disabled={pending || undefined}>{t('Cancel','取消')}</button>
          <button type="submit" aria-disabled={pending || undefined}>{skill ? t('Save Changes', '保存更改') : t('Add Skill', '添加技能')}</button>
        </div>
      </form>
    </SkillDialog>
  )
}
