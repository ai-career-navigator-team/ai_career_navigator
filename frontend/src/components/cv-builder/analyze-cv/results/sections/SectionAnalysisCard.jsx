import { useId, useState } from 'react'
import {
  Award, BadgeCheck, BookOpen, BriefcaseBusiness, ChevronDown, ClipboardList, FileText,
  FolderOpen, GraduationCap, HeartHandshake, Languages, Sparkles, UserRound, Users
} from 'lucide-react'
import { standardSections } from '../../../create-cv/studio/sections/sectionCatalog'
import { findingPriorities, sectionAssessmentLabels } from '../../analysisResultValidation'
import { availabilityLabels, scoreClassification } from '../../analysisScoreCatalog'
import FeedbackEvidence from '../feedback/FeedbackEvidence'

const sectionIcons = {
  personal: UserRound, summary: FileText, experience: BriefcaseBusiness, education: GraduationCap,
  skills: Sparkles, languages: Languages, certifications: BadgeCheck, projects: FolderOpen,
  volunteering: HeartHandshake, awards: Award, publications: BookOpen, interests: ClipboardList,
  references: Users
}

function SectionInsights({ heading, kind, items }) {
  if (!items?.length) return null
  return (
    <div className="analysis-section-insights" data-kind={kind}>
      <h4>{heading}</h4>
      <ul>
        {items.map((item, index) => (
          <li key={index}>
            <p dir="auto">{item.text}</p>
            {item.priority && <span className="analysis-feedback-priority" data-priority={item.priority}>
              {findingPriorities[item.priority]} priority
            </span>}
            <FeedbackEvidence evidence={item.evidence} />
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function SectionAnalysisCard({ record, relatedFindings, onOpenFeedback, onOpenRecommendations }) {
  const id = useId()
  const [expanded, setExpanded] = useState(false)
  const Icon = Object.hasOwn(standardSections, record.sectionType) ? sectionIcons[record.sectionType] ?? FileText : FileText
  const scored = record.availability === 'available'
  const classification = scored ? scoreClassification(record.score).label : null
  const status = record.assessment ? sectionAssessmentLabels[record.assessment] :
    scored ? sectionAssessmentLabels.analyzed : availabilityLabels[record.availability]

  return (
    <article className="analysis-section-card" data-band={record.classification}>
      <h3>
        <button type="button" className="analysis-section-trigger"
          aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(value => !value)}>
          <Icon size={19} aria-hidden="true" className="analysis-section-icon" />
          <span className="analysis-feedback-label">
            <span dir="auto">{record.label}</span>
            {status !== classification && <small>{status}</small>}
          </span>
          {scored && <span className="analysis-section-score">
            <span>{Math.round(record.score)} / 100</span>
            <span className="analysis-score-label">{classification}</span>
          </span>}
          <ChevronDown size={17} aria-hidden="true" className="analysis-feedback-chevron" />
        </button>
      </h3>
      {scored && <progress className="analysis-section-progress" aria-label={record.label + ' score'}
        max={100} value={Math.round(record.score)} />}
      <div id={id} className="analysis-section-body" hidden={!expanded}>
        {record.explanation && <div><h4>Assessment</h4><p dir="auto">{record.explanation}</p></div>}
        <SectionInsights heading="What's working well" kind="strength" items={record.strengths} />
        <SectionInsights heading="What to improve" kind="improvement" items={record.improvements} />
        <FeedbackEvidence evidence={record.evidence} />
        {relatedFindings.length > 0 && <div>
          <h4>Related feedback</h4>
          <ul className="analysis-section-related">
            {relatedFindings.map(finding => (
              <li key={finding.id}>
                <button type="button" onClick={() => onOpenFeedback(finding.type, finding.id)} dir="auto">{finding.title}</button>
                {finding.priority && <span className="analysis-feedback-priority" data-priority={finding.priority}>
                  {findingPriorities[finding.priority]} priority
                </span>}
              </li>
            ))}
          </ul>
        </div>}
        {record.recommendation && <div className="analysis-feedback-recommendation">
          <h4>Recommendation</h4><p dir="auto">{record.recommendation}</p>
        </div>}
        <div className="analysis-section-recommendations">
          <button type="button" className="analyze-cv-button" aria-describedby={onOpenRecommendations ? undefined : id + '-recommendations'}
            disabled={!onOpenRecommendations} onClick={onOpenRecommendations}>
            View AI Recommendations
          </button>
          {!onOpenRecommendations && <p id={id + '-recommendations'}>No detailed recommendations are available for this section.</p>}
        </div>
      </div>
    </article>
  )
}
