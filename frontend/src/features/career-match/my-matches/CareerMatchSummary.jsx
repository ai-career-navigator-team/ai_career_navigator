import {
  Activity,
  BookmarkCheck,
  CheckSquare,
  Compass,
  Star
} from 'lucide-react'
import { getMatchLevelLabel } from './careerMatchUtils'

function SummaryCard({ icon: Icon, title, value, description, variant = '' }) {
  return (
    <article className={`my-matches-summary-card ${variant}`}>
      <div className="my-matches-summary-card__header">
        <span className="my-matches-summary-card__icon" aria-hidden="true">
          <Icon size={18} />
        </span>
        <h3>{title}</h3>
      </div>
      <p className="my-matches-summary-card__value">{value}</p>
      <p className="my-matches-summary-card__description">{description}</p>
    </article>
  )
}

function CareerMatchSummary({ stats, savedReady }) {
  const bestMatch = stats.bestMatch

  return (
    <section className="my-matches-summary" aria-labelledby="my-matches-summary-title">
      <h2 id="my-matches-summary-title">Career Match Summary</h2>
      <div className="my-matches-summary__cards">
        <SummaryCard
          icon={Compass}
          title="Total Matches"
          value={stats.totalMatches}
          description="Recommendations in your current dataset."
        />
        <SummaryCard
          icon={CheckSquare}
          title="Strong Matches"
          value={stats.strongMatches}
          description={`${stats.strongMatches} of ${stats.totalMatches} matches score 85% or higher.`}
        />
        <SummaryCard
          icon={Star}
          title="Best Match"
          value={bestMatch?.name ?? '—'}
          description={bestMatch
            ? `${bestMatch.compatibilityPercent}% compatibility · ${getMatchLevelLabel(bestMatch.compatibilityPercent)}`
            : 'No valid compatibility scores are available.'
          }
          variant="my-matches-summary-card--best"
        />
        <SummaryCard
          icon={Activity}
          title="Average Compatibility"
          value={stats.averageCompatibility === null
            ? '—'
            : `${stats.averageCompatibility}%`
          }
          description={stats.ratedMatches
            ? `Average of ${stats.ratedMatches} rated ${stats.ratedMatches === 1 ? 'match' : 'matches'}.`
            : 'No valid compatibility scores are available.'
          }
        />
        <SummaryCard
          icon={BookmarkCheck}
          title="Saved Careers"
          value={savedReady ? stats.savedCareers : '—'}
          description={savedReady
            ? 'Unique careers in your saved list.'
            : 'Saved career data could not be loaded.'
          }
        />
      </div>
    </section>
  )
}

export default CareerMatchSummary
