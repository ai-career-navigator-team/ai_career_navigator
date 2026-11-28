import { assessmentResponseLabels } from '../../../../services/assessment/assessmentResponseDistribution'

const completionDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' })

function ReportList({ title, entries }) {
  if (!entries?.length) return null
  return (
    <>
      <h4>{title}</h4>
      <ul>{entries.map((entry, index) => <li key={index} dir="auto">{entry}</li>)}</ul>
    </>
  )
}

export default function AssessmentResultsReport({ viewModel }) {
  const { completedAt, answeredQuestions, totalQuestions, progressPercentage, profileSummary,
    responseDistribution, careerRecommendations, aiInsight, analysis, synthetic } = viewModel
  const { available, answeredLikertQuestions, categories } = responseDistribution

  return (
    <main className="assessment-report">
      <header>
        <p className="assessment-report-brand">AI Career</p>
        <h1>Assessment Results</h1>
        {synthetic && <p className="assessment-report-demo">DEMONSTRATION REPORT — SYNTHETIC DATA</p>}
        <dl>
          <div><dt>Completed</dt><dd><time dateTime={completedAt}>{completionDate.format(new Date(completedAt))}</time> (UTC)</dd></div>
          <div><dt>Progress</dt><dd>{answeredQuestions} of {totalQuestions} questions answered ({progressPercentage}%)</dd></div>
        </dl>
      </header>
      {!analysis.available && <p>Analysis is unavailable. This report includes your verified completion and response data.</p>}
      <section>
        <h2>Your Profile</h2>
        <p dir="auto">{profileSummary ?? 'Your profile summary is not available yet.'}</p>
      </section>
      <section>
        <h2>Your Responses</h2>
        <p>{available
          ? `Based on ${answeredLikertQuestions} valid rating-scale ${answeredLikertQuestions === 1 ? 'response' : 'responses'}.`
          : 'No rating-scale responses are available.'}</p>
        <table aria-label="Rating-scale response distribution">
          <thead><tr><th scope="col">Rating</th><th scope="col">Count</th>{available && <th scope="col">Percentage</th>}</tr></thead>
          <tbody>
            {categories.map(({ category, count, displayPercentage }) => (
              <tr key={category}>
                <th scope="row">{assessmentResponseLabels[category]}</th>
                <td>{count}</td>
                {available && <td>{displayPercentage}%</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <h2>AI Career Recommendations</h2>
        {careerRecommendations?.length ? careerRecommendations.map(career => (
          <article key={career.careerId}>
            <div className="assessment-report-career-heading">
              <h3 dir="auto">{career.title}</h3>
              {career.matchPercentage !== undefined && <p className="assessment-report-match">{career.matchPercentage}% Match</p>}
            </div>
            {career.shortDescription && <p dir="auto">{career.shortDescription}</p>}
            <ReportList title="Why This Career Matches You" entries={career.explanations} />
            <ReportList title="Relevant Skills" entries={career.relevantSkills} />
            <ReportList title="Development Areas" entries={career.developmentAreas} />
          </article>
        )) : (
          <p>{careerRecommendations
            ? 'No career recommendations are available for this assessment.'
            : 'Career recommendations are not available yet.'}</p>
        )}
      </section>
      <section>
        <h2>AI Insight</h2>
        <p dir="auto">{aiInsight ?? 'Your AI insight is not available yet.'}</p>
      </section>
    </main>
  )
}
