import { GitCompareArrows, X } from 'lucide-react'
import { getMatchLevel } from './careerMatchUtils'
import { MAX_CAREER_COMPARISON_SELECTION } from './careerComparisonUtils'

function getCompatibilityLabel(career, source) {
  const score = career.demoCompatibilityPercent

  if (!getMatchLevel(score)) return 'Compatibility unavailable'
  return `${score}%${source === 'demonstration' ? ' · Demo' : ''}`
}

function CareerComparisonBar({
  careers,
  source,
  onRemove,
  onClear,
  onCompare
}) {
  if (!careers.length) return null

  const canCompare = careers.length >= 2
  const selectionAtLimit = careers.length >= MAX_CAREER_COMPARISON_SELECTION

  return (
    <section className="career-comparison" aria-labelledby="career-comparison-title">
      <header className="career-comparison__header">
        <div>
          <h2 id="career-comparison-title">Compare Careers</h2>
          <p>{careers.length}/{MAX_CAREER_COMPARISON_SELECTION} careers selected</p>
        </div>
        <button
          type="button"
          className="career-comparison__clear"
          onClick={onClear}
        >
          Clear All
        </button>
      </header>

      <ul className="career-comparison__list">
        {careers.map(career => (
          <li className="career-comparison__item" key={career.id}>
            <div className="career-comparison__career">
              <span className="career-comparison__name">{career.name}</span>
              <span className="career-comparison__score">
                {getCompatibilityLabel(career, source)}
              </span>
            </div>
            <button
              type="button"
              className="career-comparison__remove"
              aria-label={`Remove ${career.name} from comparison`}
              onClick={() => onRemove(career.id)}
            >
              <X size={17} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>

      <div className="career-comparison__footer">
        <p>
          {selectionAtLimit
            ? 'You can compare up to three careers. Remove one to add another.'
            : canCompare
              ? 'Your selection is ready to review.'
              : 'Select at least one more career to compare.'
          }
        </p>
        <button
          type="button"
          className="career-comparison__action"
          disabled={!canCompare}
          onClick={onCompare}
        >
          <GitCompareArrows size={17} aria-hidden="true" />
          Compare Careers
        </button>
      </div>
    </section>
  )
}

export default CareerComparisonBar
