import { ChartNoAxesColumn, Download, Lightbulb, RotateCcw, Sparkles, UserRound } from 'lucide-react'

const responseLabels = {
  agree: 'Agree',
  neutral: 'Neutral',
  disagree: 'Disagree',
  stronglyAgree: 'Strongly Agree',
  stronglyDisagree: 'Strongly Disagree'
}

function ResultsSection({ id, title, icon: Icon, children }) {
  return (
    <section className="career-test-results-section" aria-labelledby={id}>
      <h2 id={id}><Icon size={19} aria-hidden="true" />{title}</h2>
      {children}
    </section>
  )
}

export default function AssessmentResultsDashboard({ viewModel, headingRef }) {
  const { profileSummary, responseDistribution, careerRecommendations, aiInsight } = viewModel
  const { available, answeredLikertQuestions, categories } = responseDistribution

  return (
    <section className="career-test-results-dashboard career-test-results-panel" aria-labelledby="assessment-results-title">
      <div className="career-test-results-heading">
        <h1 id="assessment-results-title" ref={headingRef} tabIndex={-1}>Your Assessment Results</h1>
        <p>Explore your career profile, response patterns, and recommended career paths.</p>
      </div>
      <div className="career-test-results-grid">
        <div className="career-test-results-column">
          <ResultsSection id="assessment-results-profile" title="Your Profile" icon={UserRound}>
            <p dir="auto">{profileSummary ?? 'Your profile summary is not available yet.'}</p>
          </ResultsSection>
          <ResultsSection id="assessment-results-responses" title="Your Responses" icon={ChartNoAxesColumn}>
            <p>{viewModel.answeredQuestions} of {viewModel.totalQuestions} questions answered</p>
            <p className="career-test-results-caption">
              {available
                ? `Based on ${answeredLikertQuestions} valid rating-scale ${answeredLikertQuestions === 1 ? 'response' : 'responses'}.`
                : 'No rating-scale responses are available.'}
            </p>
            <dl className="career-test-results-distribution">
              {categories.map(({ category, count, percentage, displayPercentage }) => (
                <div key={category} data-category={category}>
                  <dt>{responseLabels[category]}</dt>
                  <dd>
                    {count} {count === 1 ? 'response' : 'responses'}
                    {displayPercentage !== null && ` · ${displayPercentage}%`}
                  </dd>
                  {percentage !== null && (
                    <dd className="career-test-results-bar" aria-hidden="true">
                      <span style={{ width: `${percentage}%` }} />
                    </dd>
                  )}
                </div>
              ))}
            </dl>
          </ResultsSection>
        </div>
        <div className="career-test-results-column">
          <ResultsSection id="assessment-results-recommendations" title="AI Career Recommendations" icon={Sparkles}>
            {careerRecommendations?.length ? (
              <ul className="career-test-results-recommendations">
                {careerRecommendations.map(({ careerId, title, shortDescription, matchPercentage }) => (
                  <li key={careerId}>
                    <div>
                      <h3>{title}</h3>
                      {matchPercentage !== undefined && <span>{matchPercentage}% match</span>}
                    </div>
                    {shortDescription && <p>{shortDescription}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p>{careerRecommendations ? 'No career recommendations were provided.' : 'Career recommendations are unavailable.'}</p>
            )}
          </ResultsSection>
          <ResultsSection id="assessment-results-insight" title="AI Insight" icon={Lightbulb}>
            <p>{aiInsight ?? 'An AI insight is unavailable.'}</p>
          </ResultsSection>
        </div>
      </div>
      <div className="career-test-results-footer">
        <button className="career-test-completion-button" type="button" disabled>
          <Download size={16} aria-hidden="true" /> Download Results
        </button>
        <button className="career-test-completion-button" type="button" disabled>
          <RotateCcw size={16} aria-hidden="true" /> Retake Assessment
        </button>
      </div>
    </section>
  )
}
