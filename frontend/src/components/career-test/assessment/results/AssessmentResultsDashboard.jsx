import { useState } from 'react'
import { ArrowLeft, BriefcaseBusiness, ChartNoAxesColumn, ChevronRight, RotateCcw, Sparkles, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'

import AssessmentResultsResponses from './AssessmentResultsResponses'
import AssessmentResultsDownload from './AssessmentResultsDownload'
import { resolveCareerDestination } from '../../../../services/assessment/careerDestination'
import CareerRecommendationDetails, { CareerMatchBadge } from './CareerRecommendationDetails'

function ResultsSection({ id, title, icon: Icon, children }) {
  return (
    <section className="career-test-results-section" aria-labelledby={id}>
      <h2 id={id}><Icon size={19} aria-hidden="true" />{title}</h2>
      {children}
    </section>
  )
}

export default function AssessmentResultsDashboard({ viewModel, headingRef, canExport, verifyExport, retakeAction, careerIntegration, canExplore, profileReturn }) {
  const { profileSummary, careerRecommendations, aiInsight } = viewModel
  const [selection, setSelection] = useState(null)
  if (selection && selection.model !== viewModel) setSelection(null)
  const selectedCareer = selection?.model === viewModel
    ? careerRecommendations?.find(career => career.careerId === selection.careerId)
    : undefined
  const partial = [profileSummary, careerRecommendations, aiInsight].some(section => section === null)

  return (
    <section className="career-test-results-dashboard career-test-results-panel" aria-labelledby="assessment-results-title">
      <div className="career-test-results-heading">
        <h1 id="assessment-results-title" ref={headingRef} tabIndex={-1}>Your Assessment Results</h1>
        <p>Here&apos;s a summary of your profile and personalized career recommendations.</p>
        {profileReturn && <Link className="career-profile-history-link" to={profileReturn.to} state={profileReturn.state}>
          <ArrowLeft size={17} aria-hidden="true" /> {profileReturn.label}
        </Link>}
      </div>
      {partial && (
        <p className="career-test-results-partial">
          <strong>Partial Results.</strong> Some analysis sections are not available yet. You can still view your available results.
        </p>
      )}
      <div className="career-test-results-grid">
        <div className="career-test-results-column">
          <ResultsSection id="assessment-results-profile" title="Your Profile" icon={UserRound}>
            <p dir="auto">{profileSummary ?? 'Your profile summary is not available yet.'}</p>
          </ResultsSection>
          <ResultsSection id="assessment-results-responses" title="Your Responses" icon={ChartNoAxesColumn}>
            <AssessmentResultsResponses viewModel={viewModel} />
          </ResultsSection>
        </div>
        <div className="career-test-results-column">
          <ResultsSection id="assessment-results-recommendations" title="AI Career Recommendations" icon={Sparkles}>
            <p className="career-test-results-caption">Careers that match your interests, skills, and work preferences.</p>
            {careerRecommendations?.length ? (
              <ul className="career-test-results-recommendations" role="list">
                {careerRecommendations.map(({ careerId, title, shortDescription, matchPercentage }) => (
                  <li key={careerId}>
                    <BriefcaseBusiness size={18} aria-hidden="true" />
                    <div className="career-test-results-career">
                      <div className="career-test-results-career-heading">
                        <h3 dir="auto">{title}</h3>
                        <CareerMatchBadge percentage={matchPercentage} />
                      </div>
                      {shortDescription && <p dir="auto">{shortDescription}</p>}
                    </div>
                    <button
                      className="career-test-results-career-trigger"
                      type="button"
                      aria-label={title}
                      aria-haspopup="dialog"
                      onClick={event => {
                        const trigger = event.currentTarget
                        trigger.focus({ preventScroll: true })
                        setSelection({ careerId, model: viewModel, trigger })
                      }}
                    >
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p>{careerRecommendations
                ? 'No career recommendations are available for this assessment.'
                : 'Career recommendations are not available yet.'}</p>
            )}
          </ResultsSection>
          <ResultsSection id="assessment-results-insight" title="AI Insight" icon={Sparkles}>
            <p className="career-test-results-caption career-test-results-insight-text" dir="auto">
              {aiInsight ?? 'Your AI insight is not available yet.'}
            </p>
          </ResultsSection>
        </div>
      </div>
      <div className="career-test-results-footer">
        <AssessmentResultsDownload viewModel={viewModel} canExport={canExport} verifyExport={verifyExport} />
        {retakeAction || (
          <button className="career-test-completion-button career-test-results-retake" type="button" disabled>
            <RotateCcw size={16} aria-hidden="true" /> Retake Assessment
          </button>
        )}
      </div>
      {selectedCareer && (
        <CareerRecommendationDetails
          recommendation={selectedCareer}
          trigger={selection.trigger}
          onDismiss={() => setSelection(null)}
          canExplore={typeof careerIntegration?.open === 'function' &&
            resolveCareerDestination(selectedCareer.careerId, careerIntegration).status === 'available' && canExplore?.()}
          onExplore={() => {
            if (typeof careerIntegration?.open !== 'function' || !canExplore?.()) return false
            const destination = resolveCareerDestination(selectedCareer.careerId, careerIntegration)
            if (destination.status !== 'available') return false
            setSelection(null)
            careerIntegration.open(destination.careerId)
            return true
          }}
        />
      )}
    </section>
  )
}
