export default function AssessmentProgress({ currentQuestion, progress }) {
  const { totalQuestions, percentage } = progress

  return (
    <div className="career-test-session-progress">
      <div className="career-test-session-progress-summary">
        <span>Question {currentQuestion} of {totalQuestions}</span>
        <span>{percentage}%</span>
      </div>
      <AssessmentProgressMeter progress={progress} />
    </div>
  )
}

export function AssessmentProgressMeter({ progress }) {
  const { answeredQuestions, totalQuestions, percentage } = progress
  const answeredText = `${answeredQuestions} of ${totalQuestions} questions answered`

  return (
    <>
      <div
        className="career-test-session-progress-track"
        role="progressbar"
        aria-label="Assessment progress"
        aria-valuemin={0}
        aria-valuemax={totalQuestions}
        aria-valuenow={answeredQuestions}
        aria-valuetext={`${answeredText} (${percentage}%)`}
      >
        <div className="career-test-session-progress-fill" style={{ width: `${percentage}%` }} />
      </div>
      <p>{answeredText}</p>
    </>
  )
}
