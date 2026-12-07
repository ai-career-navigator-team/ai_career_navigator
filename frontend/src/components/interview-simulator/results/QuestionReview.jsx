import { useState } from 'react'
import { questionStatus } from '../../../services/interviewPresentation'
import { useLocale } from '../../../lib/locale'

const filters = [
  ['all', 'All Questions'],
  ['answered', 'Answered'],
  ['skipped', 'Skipped'],
  ['unanswered', 'Unanswered'],
  ['needs-improvement', 'Needs Improvement']
]

export function QuestionReviewContent({ question, evaluation }) {
  const { t } = useLocale()
  return (
    <div className="interview-review-content">
      <div>
        <h4>{t('Your answer', '您的答案')}</h4>
        <p className="interview-review-text">{question.answer ?? t('No submitted answer.', '未提交答案。')}</p>
        {question.draft && (
          <>
            <h4>{t('Unfinished draft', '未完成的草稿')}</h4>
            <p className="interview-review-text">{question.draft}</p>
          </>
        )}
      </div>
      <div>
        <h4>{t('AI evaluation', 'AI 评估')}</h4>
        <p className="interview-review-text">{evaluation?.feedback ?? t('Unavailable', '暂不可用')}</p>
      </div>
      <div>
        <h4>{t('Suggested answer', '参考答案')}</h4>
        <p className="interview-review-text">{evaluation?.suggestedAnswer ?? t('Unavailable', '暂不可用')}</p>
      </div>
      <div>
        <h4>{t('How to improve', '如何改进')}</h4>
        <p className="interview-review-text">{evaluation?.howToImprove ?? t('Unavailable', '暂不可用')}</p>
      </div>
    </div>
  )
}

export function UndeliveredNote({ count }) {
  const { t } = useLocale()
  return count > 0 && (
    <p className="interview-results-note">
      {t(`${count} configured ${count === 1 ? 'question was not shown' : 'questions were not shown'} and will not appear in the review.`,
        `有 ${count} 道预设题目未呈现，因此不在回顾中。`)}
    </p>
  )
}

export default function QuestionReview({ questions, undelivered, evaluation }) {
  const { t } = useLocale()
  const [filter, setFilter] = useState('all')
  const evaluations = new Map(evaluation.questions?.map(item => [item.questionId, item]))
  const needsImprovementAvailable = evaluation.status === 'completed' &&
    evaluation.questions.some(item => typeof item.needsImprovement === 'boolean')
  const groups = {
    all: questions,
    answered: questions.filter(question => question.status === 'Answered'),
    skipped: questions.filter(question => question.status === 'Skipped'),
    unanswered: questions.filter(question => question.status === 'Unanswered' || question.status === 'Unfinished'),
    'needs-improvement': questions.filter(question => evaluations.get(question.id)?.needsImprovement)
  }
  const current = filter === 'needs-improvement' && !needsImprovementAvailable ? 'all' : filter
  const visible = groups[current]

  return (
    <section className="interview-results-panel" aria-labelledby="result-review-title">
      <h3 id="result-review-title">{t('Question-by-question review', '逐题回顾')}</h3>
      <div className="interview-results-filters" aria-label={t('Question filters', '题目筛选')} role="group">
        {filters.filter(([value]) => value !== 'needs-improvement' || needsImprovementAvailable).map(([value, label]) => (
          <button key={value} type="button" className="interview-secondary"
            aria-pressed={current === value} onClick={() => setFilter(value)}>
            {t(label, { all: '所有问题', answered: '已回答', skipped: '已跳过', unanswered: '未回答', 'needs-improvement': '需要改进' }[value])} ({groups[value].length})
          </button>
        ))}
      </div>
      <UndeliveredNote count={undelivered} />
      <div className="interview-review-list">
        {visible.length ? visible.map(question => {
          const questionEvaluation = evaluations.get(question.id)
          return (
            <details key={question.id}>
              <summary>
                <span>
                  <small>{t('Question', '问题')} {question.number} · {question.category}</small>
                  <strong>{question.content}</strong>
                </span>
                <span className="interview-review-status">
                  {questionStatus(question.status, t)}
                  {questionEvaluation?.score != null && <span>{questionEvaluation.score}%</span>}
                </span>
              </summary>
              <QuestionReviewContent question={question} evaluation={questionEvaluation} />
            </details>
          )
        }) : <p className="interview-results-note" role="status">
          {questions.length ? t('No delivered questions match this filter.', '没有符合筛选条件的已呈现题目。')
            : t('No questions were delivered in this interview.', '本次面试未呈现题目。')}
        </p>}
      </div>
    </section>
  )
}
