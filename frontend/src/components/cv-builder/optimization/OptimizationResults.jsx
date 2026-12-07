import { useEffect, useRef } from 'react'
import {
  ArrowLeft,
  CheckCircle,
  AlertCircle,
  TrendingUp,
  Sparkles,
} from 'lucide-react'

import {
  optimizationCategories,
  optimizationPriorities,
  optimizationSectionIds,
  validateOptimizationResult,
  getPotentialImprovement,
  getOptimizationSummary,
} from './optimizationResultValidation'

import '../../../styles/optimize-cv.css'

const sectionLabels = {
  summary: 'Professional Summary',
  experience: 'Work Experience',
  education: 'Education',
  technical: 'Technical Skills',
  soft: 'Soft Skills',
  projects: 'Projects',
  certifications: 'Certifications',
  languages: 'Languages',
  volunteering: 'Volunteering',
  awards: 'Awards',
  publications: 'Publications',
  other: 'Other Sections',
}

const sectionStatuses = {
  evaluated: 'Evaluated',
  needs_improvement: 'Needs Improvement',
  no_changes: 'No Changes Needed',
  unavailable: 'Unavailable',
}

const futureActions = [
  'View AI Optimization Suggestions',
  'Compare Before & After',
  'Review & Apply Changes',
  'Edit Optimized CV',
  'Save Optimized CV',
  'Export CV',
]

function formatScore(value) {
  return value == null ? 'Unavailable' : `${value}/100`
}

function ScoreCard({ label, value, description }) {
  return (
    <article className="optimize-cv-panel optimize-result-score">
      <p>{label}</p>
      <strong>{value}</strong>
      <p>{description}</p>
    </article>
  )
}

function ScoreBar({ label, value, projected = false }) {
  return (
    <div className="optimize-result-bar-row">
      <span>{label}</span>
      {value == null ? (
        <span>Unavailable</span>
      ) : (
        <>
          <progress
            className={projected ? 'is-projected' : ''}
            max={100}
            value={value}
            aria-label={label}
          />
          <strong>{value}/100</strong>
        </>
      )}
    </div>
  )
}

function FindingList({ title, findings, improvement = false }) {
  return (
    <section className="optimize-cv-panel">
      <h2>{title}</h2>

      {findings.length === 0 ? (
        <div className="optimize-cv-empty">
          <p>No findings available.</p>
        </div>
      ) : (
        <ul className="optimize-result-findings">
          {findings.map(item => (
            <li key={item.id}>
              <div className="optimize-result-finding-heading">
                {improvement ? (
                  <AlertCircle size={20} aria-hidden="true" />
                ) : (
                  <CheckCircle size={20} aria-hidden="true" />
                )}
                <h3>{item.title}</h3>
              </div>

              <div className="optimize-result-tags">
                <span>{sectionLabels[item.sectionId]}</span>
                {improvement && (
                  <span className="optimize-result-priority">
                    {optimizationPriorities[item.priority]} Priority
                  </span>
                )}
              </div>

              <p>{item.description}</p>

              <div className="optimize-result-evidence">
                <strong>Evidence</strong>
                <p>{item.evidence}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default function OptimizationResults({
  result,
  context,
  metadata,
  state = 'success',
  onBack,
  onOptimizeAgain,
  onViewSuggestions,
  onCompare,
  onReview,
}) {
  const heading = useRef(null)

  useEffect(() => {
    heading.current?.focus()
  }, [])

  const validated =
    state === 'success'
      ? validateOptimizationResult(result, context)
      : null

  const summary = validated
    ? getOptimizationSummary(validated, context)
    : null

  const improvement = validated
    ? getPotentialImprovement(validated.overall)
    : null

  const unavailableMessages = {
    loading: 'Optimization results are loading.',
    empty: 'No optimization results are available.',
    error: 'Optimization results could not be loaded.',
    unavailable: 'Optimization results are currently unavailable.',
    success: 'These optimization results could not be validated.',
  }

  const details = [
    ['Selected CV', metadata?.name],
    ['Optimization Goal', metadata?.goal],
    ['Optimization Level', metadata?.level],
    ['Industry', metadata?.industry],
    ['Target Market', metadata?.market],
    ['Language', metadata?.language],
    ['Date', metadata?.date],
  ]

  return (
    <div className="optimize-cv optimize-results">
      <button
        type="button"
        className="cv-builder-back-button optimize-cv-back"
        onClick={onBack}
        disabled={!onBack}
      >
        <ArrowLeft size={18} aria-hidden="true" />
        Back to Optimize CV
      </button>

      <section className="optimize-cv-hero">
        <div className="optimize-cv-icon">
          <Sparkles size={24} aria-hidden="true" />
        </div>

        <h1 ref={heading} tabIndex={-1}>
          Optimization Results
        </h1>

        <p>
          Review your CV evaluation, recommendations,
          and potential improvements.
        </p>

        {validated?.provenance === 'demo' && (
          <p className="optimize-result-notice">
            Development preview — illustrative data only.
            These are not actual CV evaluation results.
          </p>
        )}
      </section>

      {!validated ? (
        <section
          className="optimize-cv-panel"
          role="status"
          aria-live="polite"
        >
          <h2>Results Status</h2>
          <p>
            {unavailableMessages[state] ??
              'Optimization results are unavailable.'}
          </p>
        </section>
      ) : (
        <>
          <section className="optimize-cv-panel">
            <h2>Optimization Details</h2>

            <dl className="optimize-result-details">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    {typeof value === 'string' && value.trim()
                      ? value
                      : 'Unavailable'}
                  </dd>
                </div>
              ))}
            </dl>

            {summary.partial && (
              <p className="optimize-result-notice">
                Partial results — some evaluations are unavailable.
              </p>
            )}
          </section>

          <section className="optimize-result-score-grid"
            aria-label="Overall scores">
            <ScoreCard
              label="Original CV Score"
              value={formatScore(validated.overall.original)}
              description="Original CV evaluation"
            />

            <ScoreCard
              label="Projected Optimized CV Score"
              value={formatScore(validated.overall.projected)}
              description="Estimated score, not verified"
            />

            <ScoreCard
              label="Potential Improvement"
              value={
                improvement == null
                  ? 'Unavailable'
                  : `${improvement > 0 ? '+' : ''}${improvement} pts`
              }
              description="Projected score difference"
            />
          </section>

          <section className="optimize-cv-panel">
            <h2>Overall Assessment</h2>
            <p>
              {validated.summary ??
                'No overall assessment was provided.'}
            </p>
            <p>
              Projected scores do not guarantee actual
              improvement or recruitment outcomes.
            </p>
          </section>

          <section className="optimize-cv-panel">
            <h2>Score Breakdown</h2>

            <div className="optimize-result-breakdown">
              {Object.entries(optimizationCategories).map(
                ([id, label]) => {
                  const category = validated.categories.find(
                    item => item.id === id
                  )

                  return (
                    <article
                      className="optimize-result-category"
                      key={id}
                    >
                      <h3>{label}</h3>

                      <ScoreBar
                        label={`${label} — Original`}
                        value={category?.original}
                      />

                      <ScoreBar
                        label={`${label} — Projected`}
                        value={category?.projected}
                        projected
                      />
                    </article>
                  )
                }
              )}
            </div>
          </section>

          <section className="optimize-cv-panel">
            <h2>Optimization Summary</h2>

            <div className="optimize-result-summary-grid">
              {[
                ['Recommendations', summary.totalRecommendations],
                ['High Priority', summary.high],
                ['Medium Priority', summary.medium],
                ['Low Priority', summary.low],
                ['Sections Evaluated', summary.sectionsEvaluated],
                ['Needs Improvement', summary.sectionsNeedingImprovement],
                ['No Changes Needed', summary.sectionsWithoutChanges],
              ].map(([label, value]) => (
                <article key={label}>
                  <strong>{value}</strong>
                  <p>{label}</p>
                </article>
              ))}
            </div>
          </section>

          <FindingList
            title="CV Strengths"
            findings={validated.findings.filter(
              item => item.type === 'strength'
            )}
          />

          <FindingList
            title="Areas for Improvement"
            findings={validated.findings.filter(
              item => item.type === 'improvement'
            )}
            improvement
          />

          <section className="optimize-cv-panel">
            <h2>Section-by-Section Overview</h2>

            <div className="optimize-result-section-grid">
              {optimizationSectionIds
                .filter(id => context.sectionIds.includes(id))
                .map(id => {
                  const section = validated.sections.find(
                    item => item.id === id
                  )

                  const count = validated.findings.filter(
                    item =>
                      item.sectionId === id &&
                      item.type === 'improvement'
                  ).length

                  const difference =
                    getPotentialImprovement(section)

                  return (
                    <article
                      key={id}
                      className="optimize-result-section"
                    >
                      <h3>{sectionLabels[id]}</h3>

                      <p>
                        {sectionStatuses[
                          section?.status ?? 'unavailable'
                        ]}
                      </p>

                      <dl>
                        <div>
                          <dt>Original Score</dt>
                          <dd>{formatScore(section?.original)}</dd>
                        </div>
                        <div>
                          <dt>Projected Score</dt>
                          <dd>{formatScore(section?.projected)}</dd>
                        </div>
                        <div>
                          <dt>Potential Improvement</dt>
                          <dd>
                            {difference == null
                              ? 'Unavailable'
                              : `${difference > 0 ? '+' : ''}${difference} pts`}
                          </dd>
                        </div>
                        <div>
                          <dt>Recommendations</dt>
                          <dd>
                            {!section ||
                            section.status === 'unavailable'
                              ? 'Unavailable'
                              : count}
                          </dd>
                        </div>
                      </dl>

                      {section?.summary && (
                        <p>{section.summary}</p>
                      )}
                    </article>
                  )
                })}
            </div>

            {context.sectionIds.length === 0 && (
              <p>No CV sections were selected for evaluation.</p>
            )}
          </section>

          <section className="optimize-cv-panel">
            <h2>Next Steps</h2>

            <p id="optimize-result-actions-status">
              Additional optimization tools will become
              available in future steps.
            </p>

            <div className="optimize-cv-actions">
              {futureActions.map(label => (
                <button
                  key={label}
                  type="button"
                  disabled={
                    label === 'View AI Optimization Suggestions'
                      ? !onViewSuggestions
                      : label === 'Compare Before & After'
                        ? !onCompare
                        : label === 'Review & Apply Changes'
                          ? !onReview
                          : true
                  }
                  onClick={
                    label === 'View AI Optimization Suggestions'
                      ? onViewSuggestions
                      : label === 'Compare Before & After'
                        ? onCompare
                        : label === 'Review & Apply Changes'
                          ? onReview
                          : undefined
                  }
                  aria-describedby="optimize-result-actions-status"
                >
                  {label}
                </button>
              ))}
            </div>
          </section>
        </>
      )}

      <div className="optimize-cv-actions">
        <button
          type="button"
          onClick={onOptimizeAgain}
          disabled={!onOptimizeAgain}
        >
          <TrendingUp size={18} aria-hidden="true" />
          Optimize Again
        </button>

        <button
          type="button"
          onClick={onBack}
          disabled={!onBack}
        >
          Back to Optimize CV
        </button>
      </div>
    </div>
  )
}
