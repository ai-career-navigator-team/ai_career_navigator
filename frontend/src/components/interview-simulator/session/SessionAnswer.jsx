import { useLocale } from '../../../lib/locale'
import { countAnswerWords } from '../../../services/interviewPresentation'

export default function SessionAnswer({
  answer, disabled, onChange, onSubmit, onSkip, canSkip, error
}) {
  const { t, locale } = useLocale()
  const words = countAnswerWords(answer, locale)
  const characters = [...answer].length

  return (
    <form className="interview-session-panel interview-session-answer" onSubmit={onSubmit}>
      <label htmlFor="session-answer">{t('Your answer', '您的答案')}</label>
      <textarea id="session-answer" value={answer} rows={6} maxLength={1500} required disabled={disabled}
        placeholder={t('Type your answer here…', '在此输入你的答案…')} aria-invalid={error ? true : undefined}
        aria-describedby={error ? 'session-answer-count session-answer-error' : 'session-answer-count'}
        onChange={event => onChange(event.target.value)} />
      <p id="session-answer-count">{t(words + ' words', words + ' 词')} · {t(characters + ' / 1500 characters', characters + ' / 1500 字符')}</p>
      {error && <p id="session-answer-error" className="interview-session-error" role="alert">{error}</p>}
      <div className="interview-session-actions">
        <button type="submit" className="interview-primary" disabled={disabled || !answer.trim()}>{t('Submit Answer', '提交答案')}</button>
        <button type="button" className="interview-secondary" disabled={!canSkip} onClick={onSkip}>{t('Skip Question', '跳过问题')}</button>
      </div>
    </form>
  )
}
