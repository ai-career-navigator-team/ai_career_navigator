import { assessmentResponseLabels } from '../../../../services/assessment/assessmentResponseDistribution'

export default function AssessmentResultsResponses({ viewModel }) {
  const { available, answeredLikertQuestions, categories } = viewModel.responseDistribution
  return (
    <>
      <p>{viewModel.answeredQuestions} of {viewModel.totalQuestions} questions answered</p>
      <p className="career-test-results-caption">
        {available
          ? `Based on ${answeredLikertQuestions} valid rating-scale ${answeredLikertQuestions === 1 ? 'response' : 'responses'}.`
          : 'No rating-scale responses are available.'}
      </p>
      <dl className="career-test-results-distribution">
        {categories.map(({ category, count, percentage, displayPercentage }) => (
          <div key={category} data-category={category}>
            <dt>{assessmentResponseLabels[category]}</dt>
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
    </>
  )
}
