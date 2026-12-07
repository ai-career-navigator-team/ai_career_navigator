import { useEffect, useMemo, useRef, useState } from 'react'
import { CircleAlert, CircleCheck, TrendingUp } from 'lucide-react'
import { useLocale } from '../../../../lib/locale'
import { findingTypes } from '../analysisScoreCatalog'
import { getFindingCounts } from '../analysisResultValidation'
import AnalysisDocumentSummary from './AnalysisDocumentSummary'
import ScoreBreakdown from './ScoreBreakdown'
import ScoreOverview from './ScoreOverview'
import DetailedFeedback from './feedback/DetailedFeedback'
import AIRecommendations from './recommendations/AIRecommendations'
import AnalysisActions from '../actions/AnalysisActions'
import SectionAnalysis from './sections/SectionAnalysis'

const findingIcons = [CircleCheck, TrendingUp, CircleAlert]

export default function AnalysisResults({ result, workspaceId, actions, onRecommendationDirty }) {
  const { t } = useLocale()
  const heading = useRef(null)
  const tabRefs = useRef({})
  const findingRefs = useRef(new Map())
  const [workingCopy, setWorkingCopy] = useState(null)
  const [activeFeedback, setActiveFeedback] = useState('strength')

  const [recommendationPriority, setRecommendationPriority] = useState('all')
  const [recommendationSection, setRecommendationSection] = useState('')
  const [sectionJump, setSectionJump] = useState(null)
  const [expandedFeedback, setExpandedFeedback] = useState(() => new Set())

  function toggleFeedback(findingId) {
    setExpandedFeedback(previous => {
      const next = new Set(previous)
      if (next.has(findingId)) next.delete(findingId)
      else next.add(findingId)
      return next
    })
  }

  function openFeedback(type, findingId, reveal = false) {
    if (reveal) setExpandedFeedback(previous => new Set(previous).add(findingId))
    setActiveFeedback(type)
    requestAnimationFrame(() => {
      const target = findingRefs.current.get(findingId) ?? tabRefs.current[type]
      target?.focus({ preventScroll: true })
      target?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
    })
  }
  useEffect(() => {
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [])
  const counts = useMemo(() => getFindingCounts(result.findings), [result.findings])

  return (
    <div className="analysis-results">
      <header className="analysis-results-header">
        <div>
          <h1 ref={heading} tabIndex={-1}>{t('CV Analysis Results', '简历分析结果')}</h1>
          <p>{t('Understand your performance. Improve your potential.', '了解简历表现并找出可改进的方向。')}</p>
        </div>
      </header>
      {result.status === 'partial' && <p className="analysis-results-notice" role="status">
        <strong>{t('Partial Results.', '部分结果。')}</strong> {t('Some evaluations are unavailable. Use Analyze Again to return to setup and retry.', '部分评估暂不可用。选择“重新分析”返回设置并重试。')}
      </p>}
      <AnalysisDocumentSummary context={result.context} completedAt={result.completedAt} repository={actions.repository} historical={actions.historical} simulated={actions.simulated} />
      <ScoreOverview overall={result.overall} />
      <section>
        <h2>{t('Findings Summary', '评估发现概览')}</h2>
        <div className="analysis-findings-grid">
          {findingTypes.map(({ id, label }, index) => {
            const Icon = findingIcons[index]
            return (
              <article key={id} className="analysis-findings-card" data-kind={id}>
                <Icon size={20} aria-hidden="true" />
                <div>
                  <h3><button type="button" className="analysis-findings-jump" onClick={() => openFeedback(id)}
                    aria-label={'View ' + label + ' in Detailed Feedback'}>{label}</button></h3>
                  <p>{counts?.[id] ?? t('Count unavailable', '数量暂不可用')}</p>
                </div>
              </article>
            )
          })}
        </div>
      </section>
      <ScoreBreakdown categories={result.categories} findings={result.findings?.records ?? []}
        activeFeedback={activeFeedback} onOpenFeedback={openFeedback} />
      <DetailedFeedback findings={result.findings} counts={counts} active={activeFeedback}
        onChange={setActiveFeedback} tabRefs={tabRefs} findingRefs={findingRefs}
        expanded={expandedFeedback} onToggle={toggleFeedback} />
      <SectionAnalysis sections={result.sections} findings={result.findings}
        onOpenFeedback={(type, id) => openFeedback(type, id, true)}
        recommendations={result.recommendations?.records}
        onOpenRecommendations={id => {
          setRecommendationSection(id)
          setRecommendationPriority('all')
          setSectionJump({ id })
        }} />
      <AIRecommendations result={result} workspaceId={workspaceId} sectionJump={sectionJump}
        priority={recommendationPriority} setPriority={setRecommendationPriority}
        section={recommendationSection} setSection={setRecommendationSection}
        openFeedback={openFeedback} onDirty={onRecommendationDirty}
        workingCopy={workingCopy} setWorkingCopy={setWorkingCopy} historical={actions.historical} onSaveSuggestion={actions.saveSuggestion} resolveApplication={actions.resolveApplication} />
      <section className="analyze-cv-card analysis-results-summary">
        <h2>{t('Analysis Summary', '分析总结')}</h2>
        <p dir="auto">{result.summary ?? t('Summary unavailable.', '暂无法提供总结。')}</p>
      </section>
      {result.limitations.length > 0 && <section className="analyze-cv-card analysis-results-summary">
        <h2>{t('Analysis limitations', '分析限制')}</h2>
        <ul>{result.limitations.map(({ code, message }) => <li key={code}>{message}</li>)}</ul>
      </section>}
      <AnalysisActions result={result} actions={actions} workingCopy={workingCopy} />
    </div>
  )
}
