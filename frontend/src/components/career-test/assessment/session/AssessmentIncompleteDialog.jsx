import { useId } from 'react'
import { AssessmentProgressMeter } from './AssessmentProgress'

function QuestionButtons({ indices, onReview }) {
  if (!indices.length) return null

  return (
    <ul className="career-test-incomplete-questions">
      {indices.map(index => (
        <li key={index}>
          <button type="button" aria-label={`Question ${index + 1}`} onClick={() => onReview(index)}>
            {index + 1}
          </button>
        </li>
      ))}
    </ul>
  )
}

export default function AssessmentIncompleteDialog({ dialogRef, progress, validation, onReview }) {
  const titleId = useId()
  const firstIndex = validation?.firstQuestionToReview ?? null

  return (
    <dialog
      className="career-test-incomplete-dialog"
      ref={dialogRef}
      aria-labelledby={titleId}
    >
      <div className="career-test-save-exit-content">
        <h2 id={titleId}>Incomplete Assessment</h2>
        <div className="career-test-session-progress career-test-save-exit-progress">
          <div className="career-test-session-progress-summary">
            <span>Assessment progress</span>
            <span>{progress.percentage}%</span>
          </div>
          <AssessmentProgressMeter progress={progress} />
        </div>
        {Boolean(validation?.unansweredRequired.length) && (
          <section className="career-test-incomplete-section" aria-label="Unanswered required questions">
            <h3>Unanswered required questions</h3>
            <QuestionButtons indices={validation.unansweredRequired} onReview={onReview} />
          </section>
        )}
        {Boolean(validation?.invalidAnswers.length || validation?.hasUnknownAnswers) && (
          <section className="career-test-incomplete-section" aria-label="Answers to review">
            <h3>Answers to review</h3>
            <QuestionButtons indices={validation.invalidAnswers} onReview={onReview} />
            {validation.hasUnknownAnswers && <p>Some answers could not be matched to this assessment.</p>}
          </section>
        )}
        <div className="career-test-save-exit-actions">
          <button type="button" onClick={() => dialogRef.current.close()}>Cancel</button>
          <button type="button" disabled={firstIndex === null} onClick={() => onReview(firstIndex)}>Continue</button>
        </div>
      </div>
    </dialog>
  )
}
