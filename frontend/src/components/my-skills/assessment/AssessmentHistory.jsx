import { History } from 'lucide-react'
import { Link } from 'react-router-dom'
import { assessmentHistorySegment, skillAssessmentPath } from '../mySkillsSections.js'

export default function AssessmentHistory() {
  return (
    <section className="skill-profile__panel skill-assessment__setup">
      <h2>Assessment History</h2>
      <p>Find previous attempts and continue assessments in progress.</p>
      <div className="skill-assessment__session-actions">
        <Link className="skill-assessment__continue" to={`${skillAssessmentPath}/${assessmentHistorySegment}`}>
          <History size={17} aria-hidden="true" /> View Assessment History
        </Link>
      </div>
    </section>
  )
}
