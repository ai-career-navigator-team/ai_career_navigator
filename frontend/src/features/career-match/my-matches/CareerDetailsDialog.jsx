import { useEffect, useRef } from 'react'
import {
  Bookmark,
  BookmarkCheck,
  BriefcaseBusiness,
  X
} from 'lucide-react'
import { getMatchLevel } from './careerMatchUtils'
import MatchScoreBreakdown from './MatchScoreBreakdown'

const DETAIL_SECTIONS = [
  {
    title: 'Required Skills',
    description: 'Verified career skill requirements are not available yet.'
  },
  {
    title: 'Personal Strengths',
    description: 'Connect your profile and assessment results to identify relevant strengths.'
  },
  {
    title: 'Skill Gaps',
    description: 'A personalized skills comparison is not available yet.'
  },
  {
    title: 'Education & Qualifications',
    description: 'Verified education and qualification requirements are not available yet.'
  },
  {
    title: 'Salary & Job Outlook',
    description: 'Verified salary and regional labor market data are not available yet.'
  },
  {
    title: 'AI Recommendations',
    description: 'Personalized recommendations require a connected matching engine.'
  }
]

export default function CareerDetailsDialog({
  career,
  source,
  isSaved,
  savedReady,
  isCompared,
  comparisonDisabled,
  saveError,
  onToggleSaved,
  onToggleCompared,
  onClose
}) {
  const dialogRef = useRef(null)
  const score = career.demoCompatibilityPercent
  const level = getMatchLevel(score)

  useEffect(() => {
    const dialog = dialogRef.current
    const previousFocus = document.activeElement

    if (!dialog.open) {
      dialog.showModal()
    }

    return () => {
      if (dialog.open) {
        dialog.close()
      }

      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus()
      }
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="career-details-dialog"
      aria-labelledby="career-details-title"
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onClose()
        }
      }}
      onCancel={event => {
        event.preventDefault()
        onClose()
      }}
    >
      <header className="career-details-dialog__header">
        <span className="career-details-dialog__icon">
          <BriefcaseBusiness size={25} aria-hidden="true" />
        </span>

        <div className="career-details-dialog__heading">
          <h2 id="career-details-title">{career.name}</h2>
          <p>{career.category}</p>
        </div>

        <button
          type="button"
          className="career-details-dialog__close"
          aria-label="Close career details"
          onClick={onClose}
        >
          <X size={22} aria-hidden="true" />
        </button>
      </header>

      <div className="career-details-dialog__body">
        <section className="career-details-dialog__score">
          <div>
            <h3>Overall Compatibility</h3>
            <p>
              {level
                ? level.label + (source === 'demonstration' ? ' · Demo' : '')
                : 'Compatibility unavailable'}
            </p>
          </div>

          <strong>{level ? score + '%' : 'N/A'}</strong>

          {level && (
            <progress
              value={score}
              max={100}
              aria-label={source === 'demonstration'
                ? 'Demonstration compatibility'
                : 'Overall compatibility'}
            />
          )}
        </section>

        {source === 'demonstration' && (
          <p className="career-details-dialog__notice">
            Demonstration data. These results are not personalized or AI-generated.
          </p>
        )}

        <section className="career-details-dialog__section">
          <h3>Career Overview</h3>
          <p>{career.description}</p>
        </section>

        <section className="career-details-dialog__section">
          <h3>Career Keywords</h3>

          <ul className="career-details-dialog__keywords">
            {(career.keywords ?? []).map(keyword => (
              <li key={keyword}>{keyword}</li>
            ))}
          </ul>
        </section>

        <MatchScoreBreakdown career={career} source={source} />

        <div className="career-details-dialog__sections">
          {DETAIL_SECTIONS.map(section => (
            <details key={section.title}>
              <summary>{section.title}</summary>
              <p>{section.description}</p>
            </details>
          ))}
        </div>
      </div>

      <footer className="career-details-dialog__footer">
        {saveError && (
          <p role="alert" className="career-details-dialog__error">
            {saveError}
          </p>
        )}

        <div className="career-details-dialog__actions">
          <button
            type="button"
            disabled={!savedReady}
            aria-pressed={isSaved}
            onClick={() => onToggleSaved(career.id)}
          >
            {isSaved
              ? <BookmarkCheck size={18} aria-hidden="true" />
              : <Bookmark size={18} aria-hidden="true" />}
            {isSaved ? 'Remove Saved Career' : 'Save Career'}
          </button>

          <button
            type="button"
            aria-pressed={isCompared}
            disabled={comparisonDisabled && !isCompared}
            onClick={() => onToggleCompared(career.id)}
          >
            {isCompared ? 'Remove from Compare' : 'Add to Compare'}
          </button>
        </div>

        <p className="career-details-dialog__hint">
          {comparisonDisabled && !isCompared
            ? 'You can compare up to three careers. Remove one from the selection to add this career.'
            : isCompared
              ? 'This career is selected for comparison.'
              : 'Select up to three careers to review together.'
          }
        </p>
      </footer>
    </dialog>
  )
}
