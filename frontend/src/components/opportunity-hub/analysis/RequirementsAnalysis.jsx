import { SECTION_STATUS as S } from '../../../services/opportunity-analyzer/models.js'
import { validateRequirementsPayload } from '../../../services/opportunity-analyzer/sectionPayloads.js'
import {
  getSectionRelevance, REQUIREMENT_CATEGORIES, REQUIREMENT_IMPORTANCE
} from '../../../services/opportunity-analyzer/sectionRelevance.js'
import AnalysisSection, { ClaimProvenance } from './AnalysisSection'

const detailLabels = {
  level: 'Level', discipline: 'Discipline', document: 'Document', proficiency: 'Proficiency',
  minimumYears: 'Minimum years', maximumYears: 'Maximum years', quantity: 'Quantity', deadline: 'Deadline'
}

function Requirement({ item }) {
  return (
    <li className="opportunity-analysis-requirement">
      <p>{item.description}</p>
      {item.details && Object.keys(item.details).length > 0 && (
        <dl className="opportunity-analysis-requirement-details">
          {Object.entries(item.details).map(([key, value]) => (
            <div key={key}><dt>{detailLabels[key]}</dt><dd>{value}</dd></div>
          ))}
        </dl>
      )}
      <ClaimProvenance claim={item} />
    </li>
  )
}

export default function RequirementsAnalysis({ section, category }) {
  const hasData = section && [S.AVAILABLE, S.PARTIAL].includes(section.status)
  const supported = !hasData || validateRequirementsPayload(section.data, section.evidence ?? [])
  const items = hasData && supported ? section.data.items : []
  const categories = [...new Set([...getSectionRelevance(category).requirements, ...Object.keys(REQUIREMENT_CATEGORIES)])]
  const groups = Object.entries(REQUIREMENT_IMPORTANCE).map(([importance, label]) => ({
    importance, label, items: items.filter(item => item.importance === importance)
  }))

  return (
    <AnalysisSection title="Requirements Analysis" section={section} supported={supported}>
      {groups.map(group => (
        <div key={group.importance} className="opportunity-analysis-block">
          <h3 className="opportunity-analysis-importance" data-importance={group.importance}>{group.label}</h3>
          {group.items.length === 0 ? <p>No requirements reported in this group.</p> :
            categories.map(categoryId => {
              const matching = group.items.filter(item => item.category === categoryId)
              if (!matching.length) return null
              return (
                <div key={categoryId} className="opportunity-analysis-requirement-group">
                  <h4>{REQUIREMENT_CATEGORIES[categoryId]}</h4>
                  <ul>{matching.map(item => <Requirement key={item.id} item={item} />)}</ul>
                </div>
              )
            })}
        </div>
      ))}
    </AnalysisSection>
  )
}
