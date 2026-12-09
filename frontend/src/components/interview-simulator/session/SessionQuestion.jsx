import { useEffect, useRef } from 'react'
import { useLocale } from '../../../lib/locale'
import mascot from '../../../assets/mascot.webp'

export default function SessionQuestion({ question, index, state, onRetry }) {
  const heading = useRef(null)
  const { t } = useLocale()
  const messages = {
    pending: t('The next question is being prepared.', '正在准备下一道题。'),
    unavailable: t('The question service is unavailable.', '题目服务暂不可用。'),
    error: t('The question could not be loaded. Try again.', '题目加载失败，请重试。')
  }

  useEffect(() => {
    heading.current.focus({ preventScroll: index === 0 })
  }, [index])

  return (
    <section className="interview-session-panel interview-session-question" aria-labelledby="interviewer-title">
      <img src={mascot} alt="" />
      <div>
        <h3 ref={heading} id="interviewer-title" tabIndex={-1}>{t('AI Interviewer', 'AI 面试官')}</h3>
        <p className="interview-session-category">
          {t('Question', '问题')} {index + 1}{question ? ` · ${question.category}` : ''}
        </p>
        {question ? (
          <p className="interview-question-text" lang={question.language}>{question.content}</p>
        ) : state === 'paused' ? (
          <p>{t('Resume the interview to load the next question.', '继续面试以加载下一道题。')}</p>
        ) : state === 'loading' ? (
          <p role="status">{t('Loading question…', '正在加载题目…')}</p>
        ) : (
          <>
            <p role="status">{messages[state]}</p>
            <button type="button" className="interview-secondary" onClick={onRetry}>
              {state === 'pending' ? t('Check for Question', '查看题目') : t('Retry Question', '重试加载题目')}
            </button>
          </>
        )}
      </div>
    </section>
  )
}
