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

function CategoryDetails({ category, result, onClose }) {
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
            <span>{award ? award.points + ' / ' + criterion.max + ' points' : 'Max ' + criterion.max + ' points'}</span></li>
        })}
      </ul>
      <button type="button" autoFocus className="analyze-cv-button" onClick={onClose}>Close details</button>
    </CVDialog>
  )
}

export default function ScoreBreakdown({ categories }) {
  const [details, setDetails] = useState(null)
  const trigger = useRef(null)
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
              <p><ScoreLabel result={result} /> {available && <strong>{Math.round(result.score)} / 100</strong>}</p>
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
      {details && <CategoryDetails {...details} onClose={() => {
        setDetails(null)
        requestAnimationFrame(() => trigger.current?.focus())
      }} />}
    </section>
  )
}
