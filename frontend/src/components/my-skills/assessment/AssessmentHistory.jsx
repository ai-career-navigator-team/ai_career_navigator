import { History } from 'lucide-react'
import { useId } from 'react'

export default function AssessmentHistory() {
  const titleId = useId()

  return (
    <section className="skill-profile__panel" aria-labelledby={titleId}>
      <h2 id={titleId}>Assessment History</h2>
      <div className="skill-profile__empty">
        <span className="skill-profile__icon"><History size={22} aria-hidden="true" /></span>
        <h3>No assessments yet.</h3>
        <p>Complete your first skill assessment.</p>
      </div>
    </section>
  )
}
