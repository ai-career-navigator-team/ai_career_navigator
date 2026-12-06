import { ChartNoAxesCombined, GitCompareArrows, History } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function CareerProfileHistory({ assessmentsView, compareView, evolutionView }) {
  return (
    <div className="career-profile-history">
      <section className="career-profile-card" aria-labelledby="career-profile-assessment-history">
        <h2 id="career-profile-assessment-history"><History size={18} aria-hidden="true" />Assessment History</h2>
        <p>Review completed assessments and revisit a profile from an earlier date.</p>
        <Link className="career-profile-history-link" to={assessmentsView}>View Assessment History</Link>
      </section>
      <section className="career-profile-card" aria-labelledby="career-profile-compare-results">
        <h2 id="career-profile-compare-results"><GitCompareArrows size={18} aria-hidden="true" />Compare Results</h2>
        <p>Explore similarities and differences between two completed assessments.</p>
        <Link className="career-profile-history-link" to={compareView}>Compare Results</Link>
      </section>
      <section className="career-profile-card" aria-labelledby="career-profile-evolution">
        <h2 id="career-profile-evolution"><ChartNoAxesCombined size={18} aria-hidden="true" />Profile Evolution</h2>
        <p>Explore how your career profile changes across assessments over time.</p>
        <Link className="career-profile-history-link" to={evolutionView}>View Profile Evolution</Link>
      </section>
    </div>
  )
}
