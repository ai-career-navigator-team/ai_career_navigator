import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { useLocale } from '../../../lib/locale'
import { validAnswer } from './answerValidation.js'

// Choice labels and ordering are supplied by the caller, including Yes/No/Unsure and scale labels.
function ChoiceFields({ id, question, selection, onToggle, onCustom, custom }) {
  const { t } = useLocale()
  const multiple = question.kind === 'multiple'
  return <div className="career-test-session-options">
    {question.options.map((option) => <label className="career-test-session-option" key={option.id}>
      <input type={multiple ? 'checkbox' : 'radio'} name={id} checked={!custom && selection.includes(option.id)}
        disabled={multiple && !selection.includes(option.id) && selection.length >= (question.max ?? question.options.length)}
        onChange={() => onToggle(option.id)} />
      <span lang={question.language}>{option.label}</span>
    </label>)}
    {question.allowCustom && <label className="career-test-session-option">
      <input type={multiple ? 'checkbox' : 'radio'} name={id} checked={custom} onChange={onCustom} />
      {t('Write my own answer', '填写自己的答案')}
    </label>}
  </div>
}

// This form uses view-model fields and emits UI values. The caller maps them to an API contract.
export default function QuestionForm({ question, busy, onSubmit, saveExit }) {
  const { t } = useLocale()
  const id = useId()
  const [selection, setSelection] = useState([])
  const [custom, setCustom] = useState(question.kind === 'open')
  const [text, setText] = useState('')
  const textLimit = question.textLimit ?? 1000
  const min = question.min ?? 1
  const max = question.max ?? question.options?.length ?? 0
  const response = custom ? { kind: 'text', text: text.trim() } : { kind: 'options', optionIds: selection }
  const valid = validAnswer(response, question)

  function toggle(optionId) {
    setSelection((current) => question.kind !== 'multiple' ? [optionId]
      : current.includes(optionId) ? current.filter((item) => item !== optionId) : [...current, optionId])
    setCustom(false)
  }

  return <form aria-busy={busy} onSubmit={(event) => {
    event.preventDefault()
    if (!busy && valid) void onSubmit(response)
  }}>
    {question.scenario && <p lang={question.language} id={id + '-scenario'}>{question.scenario}</p>}
    <fieldset className="career-test-session-question" disabled={busy} aria-describedby={question.scenario ? id + '-scenario' : undefined}>
      <legend lang={question.language}>{question.prompt}</legend>
      {question.kind === 'multiple' && <p>
        {min === max
          ? t(`Select ${min} options.`, `请选择 ${min} 项。`)
          : t(`Select ${min}–${max} options.`, `请选择 ${min} 到 ${max} 项。`)}
      </p>}
      {question.kind !== 'open' && <ChoiceFields id={id} question={question} selection={selection}
        onToggle={toggle} custom={custom} onCustom={() => {
          setSelection([])
          setCustom((current) => question.kind === 'multiple' ? !current : true)
        }} />}
      {custom && <label className="career-test-session-written" htmlFor={id + '-custom-answer'}>{t('Your answer', '您的答案')}
        <textarea id={id + '-custom-answer'} value={text} maxLength={textLimit}
          onChange={(event) => setText(event.target.value)} required />
      </label>}
    </fieldset>
    <div className="career-test-session-navigation">
      {saveExit && !busy && <Link to={saveExit}>{t('Save & Exit', '保存并退出')}</Link>}
      <button disabled={busy || !valid}>{busy ? t('Saving…', '正在保存…') : t('Submit answer', '提交答案')}</button>
    </div>
  </form>
}
