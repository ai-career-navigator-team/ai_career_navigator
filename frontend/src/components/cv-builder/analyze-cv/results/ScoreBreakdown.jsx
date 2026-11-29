import { useRef, useState } from 'react'
import { Award, BookOpen, FileSearch, Layers, PenLine, Target } from 'lucide-react'
import { CVDialog } from '../../my-cvs/CVManagementDialog'
import { scoreCategories } from '../analysisScoreCatalog'
import { ScoreLabel } from './ScoreOverview'

const icons = [FileSearch, PenLine, Layers, Target, Award, BookOpen]
const explanations = {
  not_applicable: 'This category did not apply to this evaluation.',
  unable: 'This category could not be evaluated.',
  pending: 'This category has yet to be evaluated.'
}

function CategoryDetails({ category, result, onClose, onOpenFeedback }) {
  return (
    <CVDialog label={category.label} className="analysis-category-dialog" onClose={onClose}>
      <h2>{category.label}</h2>
      <p>{category.description}</p>
      <p><ScoreLabel result={result} /> {result.availability === 'available' && '· ' + Math.round(result.score) + ' / 100'}</p>
      <p>Rubric weight {category.weight}%{result.effectiveWeight != null && ' · Effective weight ' + result.effectiveWeight + '%'}</p>
      <h3>Evaluation criteria</h3>
      <ul>
        {category.criteria.map(criterion => {
          const award = result.criteria?.find(item => item.id === criterion.id)
          return <li key={criterion.id}><span>{criterion.label}</span>
            <span>{award?.points != null ? award.points + ' / ' + criterion.max : award?.status === 'not_applicable' ? 'Not applicable' : 'Unavailable'}{award && ' · ' + (award.source === 'ai' ? 'AI' : 'Rule-based')}</span>
            {award?.explanation && <p dir="auto">{award.explanation}</p>}</li>
        })}
      </ul>
      <div className="analysis-result-heading">
        <button type="button" autoFocus className="analyze-cv-button" onClick={onClose}>Close details</button>
        {onOpenFeedback && <button type="button" className="analyze-cv-button" onClick={onOpenFeedback}>View category feedback</button>}
      </div>
    </CVDialog>
  )
}

export default function ScoreBreakdown({ categories, findings, activeFeedback, onOpenFeedback }) {
  const [details, setDetails] = useState(null)
  const trigger = useRef(null)
  const related = details ? findings.filter(item => item.categoryId === details.category.id) : []
  const finding = related.find(item => item.type === activeFeedback) ?? related[0]
  return (
    <section>
      <h2>Score Breakdown</h2>
      <div className="analysis-category-grid">
        {scoreCategories.map((category, index) => {
          const Icon = icons[index]
          const result = categories.find(item => item.id === category.id)
          const available = result.availability === 'available'
          return (
            <article key={category.id} className="analyze-cv-card analysis-category-card">
              <div className="analysis-result-heading"><Icon size={20} aria-hidden="true" /><h3>{category.label}</h3></div>
              <p>Rubric weight {category.weight}%{result.effectiveWeight != null && ' · Effective weight ' + result.effectiveWeight + '%'}</p>
              <p><ScoreLabel result={result} /> {available && <strong>{Math.round(result.score)} / 100</strong>}{result.partial && ' · Partial'}</p>
              {available ? <progress value={Math.round(result.score)} max="100" aria-label={category.label + ' score'} />
                : <p>{explanations[result.availability]}</p>}
              <button type="button" className="analyze-cv-button" aria-haspopup="dialog"
                aria-label={'View details for ' + category.label} onClick={event => {
                  trigger.current = event.currentTarget
                  setDetails({ category, result })
                }}>View Details</button>
            </article>
          )
        })}
      </div>
      {details && <CategoryDetails {...details} onOpenFeedback={finding ? () => {
        setDetails(null)
        onOpenFeedback(finding.type, finding.id)
      } : undefined} onClose={() => {
        setDetails(null)
        requestAnimationFrame(() => trigger.current?.focus())
      }} />}
    </section>
  )
}
