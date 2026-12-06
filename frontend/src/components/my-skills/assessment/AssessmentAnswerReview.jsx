import { useEffect, useRef } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import AssessmentQuestion from './AssessmentQuestion'
import AssessmentQuestionNavigator from './AssessmentQuestionNavigator'
import { getAssessmentProgress } from './assessmentSession.js'
import { evaluationLabels } from './assessmentEvaluation.js'

const outcomes = { correct: 'Correct', partiallyCorrect: 'Partially correct', incorrect: 'Incorrect' }

export default function AssessmentAnswerReview({ record, skill, evaluation, preview, questionId, onJump }) {
  const { session, submission } = record
  const { questionRefs, answers } = submission.snapshot
  const requested = questionRefs.indexOf(questionId)
  const index = Math.max(0, requested)
  const question = session.questions[index]
  const answer = answers.find(item => item.questionId === question.id)
  const { questions } = getAssessmentProgress(session)
  const { result } = evaluation
  const classification = result?.metrics.classifications?.find(item => item.questionId === question.id)
  const feedback = result?.answerFeedback.find(item => item.questionId === question.id)
  const heading = useRef(null)
  useEffect(() => { heading.current?.focus() }, [question.id])

  return (
    <>
      <section className="skill-profile__panel skill-assessment__setup">
        <h2>{skill.name}</h2>
        {preview && <p className="skill-assessment__fixture-label">Development fixture · simulated evaluation data</p>}
        <p role="status">Question {index + 1} of {questionRefs.length} · {evaluationLabels[evaluation.status]}</p>
        {questionId && requested < 0 && <p role="status">That question is unavailable. Showing the first question.</p>}
      </section>
      <AssessmentQuestion question={question} answer={answer} preview={preview} headingRef={heading} submitted />
      <section className="skill-profile__panel skill-assessment__setup">
        <h2>Evaluator Feedback</h2>
        {classification ? <p><strong>{outcomes[classification.outcome]}</strong></p> : (
          <p>{answer ? 'No correctness classification is available for this response.' : 'This question was unanswered.'}</p>
        )}
        {feedback ? (
          <>
            <h3>Explanation</h3>
            <p className="skill-assessment__submitted-text">{feedback.explanation}</p>
            {feedback.mistakes.length > 0 && (
              <>
                <h3>Mistakes identified by the evaluator</h3>
                <ul className="skill-assessment__instructions-list">
                  {feedback.mistakes.map((mistake, index) => <li key={index}>{mistake}</li>)}
                </ul>
              </>
            )}
          </>
        ) : <p>No evaluator explanation is available for this question.</p>}
      </section>
      <section className="skill-profile__panel skill-assessment__setup">
        <div className="skill-assessment__session-actions">
          <button type="button" className="skill-assessment__continue" disabled={index === 0} onClick={() => onJump(questionRefs[index - 1])}>
            <ArrowLeft size={17} aria-hidden="true" /> Previous Question
          </button>
          <button type="button" className="skill-assessment__continue" disabled={index === questionRefs.length - 1} onClick={() => onJump(questionRefs[index + 1])}>
            Next Question <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
        <AssessmentQuestionNavigator questions={questions.map(item => ({ ...item, current: item.id === question.id }))} onJump={onJump} />
      </section>
    </>
  )
}
