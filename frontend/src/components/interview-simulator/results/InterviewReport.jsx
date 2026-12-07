import { EvaluationBreakdown, EvaluationFeedback } from './EvaluationSections'
import { QuestionReviewContent, UndeliveredNote } from './QuestionReview'
import ResultsFacts from './ResultsFacts'
import { questionStatus } from '../../../services/interviewPresentation'
import { useLocale } from '../../../lib/locale'

export default function InterviewReport({ results, configuration, evaluation }) {
  const { t } = useLocale()
  const evaluations = new Map(evaluation.questions?.map(item => [item.questionId, item]))
  return (
    <article className="interview-print-report">
      <h1>{t('Interview report', '面试报告')}</h1>
      <h2>{t('Interview configuration', '面试设置')}</h2>
      <ResultsFacts entries={[...results.overview, ...results.setup]} />
      <h2>{t('Session statistics', '面试统计')}</h2>
      <ResultsFacts entries={results.stats} />
      <p>{t('Completion rate and word statistics use submitted answers.', '完成率和词数根据已提交的答案计算。')}</p>
      <h2>{t('Evaluation', '评估')}</h2>
      {evaluation.status === 'completed' ? (
        <>
          <p>{t('Overall score', '总分')} · {evaluation.overallScore == null ? t('Unavailable', '暂不可用') : evaluation.overallScore + '%'}</p>
          <EvaluationBreakdown configuration={configuration} evaluation={evaluation} />
          <EvaluationFeedback evaluation={evaluation} />
        </>
      ) : <p>{t('Evaluation unavailable. AI feedback and recommendations are unavailable.', '评估暂不可用，暂无 AI 反馈和建议。')}</p>}
      <h2>{t('Questions and answers', '问题与答案')}</h2>
      <UndeliveredNote count={results.undelivered} />
      {results.review.length ? results.review.map(question => {
        const item = evaluations.get(question.id)
        return (
          <section className="interview-print-question" key={question.id}>
            <h3>{t('Question', '问题')} {question.number} · {question.category} · {questionStatus(question.status, t)}
              {item?.score != null && ` · ${item.score}%`}
            </h3>
            <p className="interview-review-text">{question.content}</p>
            <QuestionReviewContent question={question} evaluation={item} />
          </section>
        )
      }) : <p>{t('No questions were delivered.', '未呈现任何题目。')}</p>}
    </article>
  )
}
