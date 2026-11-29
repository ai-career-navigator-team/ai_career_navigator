import { Clipboard } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getAssessmentProgress } from '../../../../services/assessment/assessmentAnswers'
import { AssessmentProgressMeter } from '../session/AssessmentProgress'

export default function AssessmentResumeCard({ draft, onStartNew, deleteAction }) {
  const { session, answers, questionIndex, updatedAt } = draft
  const progress = getAssessmentProgress(session, answers)
  const search = new URLSearchParams({ resume: session.id }).toString()

  return (
    <section className="career-test-assessment-resume" aria-labelledby="assessment-resume-title">
      <div className="career-test-assessment-resume-heading">
        <Clipboard size={24} aria-hidden="true" />
        <div>
          <h2 id="assessment-resume-title">Assessment in Progress</h2>
          <p>Last saved <time dateTime={updatedAt}>{new Date(updatedAt).toLocaleDateString()}</time></p>
        </div>
        {deleteAction}
      </div>
      <div className="career-test-session-progress">
        <div className="career-test-session-progress-summary">
          <span>Question {questionIndex + 1} of {progress.totalQuestions}</span>
          <span>{progress.percentage}%</span>
        </div>
        <AssessmentProgressMeter progress={progress} />
      </div>
      <div className="career-test-assessment-resume-actions">
        <button type="button" aria-haspopup="dialog" onClick={onStartNew}>Start New</button>
        <Link className="career-test-introduction-start" to={{ pathname: 'session', search: `?${search}` }}>
          Resume
        </Link>
      </div>
    </section>
  )
}
