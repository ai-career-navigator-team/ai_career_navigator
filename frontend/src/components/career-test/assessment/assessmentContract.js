const kinds = {
  scenario: 'single',
  multiple_choice: 'multiple',
  yes_no_unsure: 'yes_no_unsure',
  preference_scale: 'scale',
  open_ended: 'open'
}

export function questionView(question, language) {
  return {
    kind: kinds[question.type] ?? 'single',
    prompt: question.text,
    options: question.options,
    language,
    allowCustom: question.allows_custom_answer,
    max: question.max_selections
  }
}

export function toAnswerFields(question, response) {
  if (response.kind === 'text') return { custom_answer: response.text }
  return question.kind === 'multiple'
    ? { option_ids: response.optionIds }
    : { option_id: response.optionIds[0] }
}
