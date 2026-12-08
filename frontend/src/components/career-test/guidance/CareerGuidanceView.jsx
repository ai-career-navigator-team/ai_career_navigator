import { useEffect, useRef } from 'react'
import { ArrowRight, BookOpen, ChevronRight, ClipboardList, Compass, History, Home, MessageCircle, Target, Wrench } from 'lucide-react'
import { Link } from 'react-router-dom'
import CareerGuidanceSaved from './CareerGuidanceSaved'
import CareerGuidanceCore from './CareerGuidanceCore'
import CareerGuidanceResources from './CareerGuidanceResources'
import CareerGuidanceAdvisor from './CareerGuidanceAdvisor'
import '../../../styles/career-guidance.css'

const interactiveSections = new Set([
  'careerPaths',
  'goals',
  'skills',
  'actionPlan'
])

const features = [
  { section: 'careerPaths', icon: Compass, title: 'Recommended Career Paths',
    description: 'Explore career directions aligned with your profile and interests.' },
  { section: 'goals', icon: Target, title: 'Career Goals',
    description: 'Define your professional objectives and future milestones.' },
  { section: 'skills', icon: Wrench, title: 'Skills to Develop',
    description: 'Discover the skills that could support your career development.' },
  { section: 'actionPlan', icon: ClipboardList, title: 'Action Plan',
    description: 'Turn your career goals into practical next steps.' },
  { section: 'learningResources', icon: BookOpen, title: 'Learning Resources',
    description: 'Explore relevant resources to support your professional growth.' },
  { section: 'advisor', icon: MessageCircle, title: 'AI Career Advisor',
    description: 'Get personalized support for your career decisions.' }
]

const messages = {
  empty: 'Complete a career assessment to use it as the starting point for personalized guidance.',
  loading: 'Checking your assessment history…',
  pending: 'Guidance is queued for this assessment.',
  processing: 'Guidance is being prepared for this assessment.',
  partial: 'Some guidance sections are unavailable for this assessment.',
  ready: 'Your personalized guidance is ready.',
  unavailable: 'Personalized guidance is currently unavailable for this assessment.',
  failed: 'Career guidance could not be loaded.',
  'workspace-unavailable': 'Career guidance is unavailable in the current workspace.',
  'missing-source': 'The selected assessment could not be found.',
  'incompatible-source': 'The completed assessment could not be verified for guidance.',
  'storage-failure': 'Your completed assessments could not be read.'
}

const analysisMessages = {
  pending: 'Assessment analysis is pending.',
  processing: 'Assessment analysis is in progress.',
  unavailable: 'Guidance requires verified analysis for this assessment.',
  failed: 'Assessment analysis could not be verified for guidance.'
}

function GuidanceAction({ guidance, demonstration }) {
  const { status, reason, sourceAssessmentId, cards } = guidance
  if (Object.values(cards ?? {}).some(card => card.availability === 'available')) {
    return <a className="career-test-completion-button career-guidance-action" href="#guidance-sections">View My Guidance <ArrowRight size={17} aria-hidden="true" /></a>
  }
  if (status === 'empty') {
    return <Link className="career-test-completion-button career-guidance-action" to="/career-test/assessment">Start Assessment <ArrowRight size={17} aria-hidden="true" /></Link>
  }
  if (demonstration) return null
  if (sourceAssessmentId) {
    const search = new URLSearchParams({ assessment: sourceAssessmentId })
    return <Link className="career-test-completion-button career-guidance-action" to={`/career-test/profile?${search}`}>View My Career Profile <ArrowRight size={17} aria-hidden="true" /></Link>
  }
  if (['missing-source', 'incompatible-source'].includes(reason)) {
    return <Link className="career-test-completion-button career-guidance-action" to="/career-test/profile?view=assessments">View Assessment History <ArrowRight size={17} aria-hidden="true" /></Link>
  }
  return null
}

function GuidanceEntries({ card }) {
  if (card?.availability === 'available') {
    return <ul className="career-guidance-entries">
      {card.entries.map(entry => <li key={entry.id}>
        <strong dir="auto">{entry.title}</strong>
        {entry.description && <p dir="auto">{entry.description}</p>}
      </li>)}
    </ul>
  }
  return <p className="career-guidance-availability">{card?.availability === 'empty' ? 'No entries yet' : 'Unavailable'}</p>
}

function GuidanceArchive({ cards }) {
  return (
    <section className="career-guidance-archive" aria-labelledby="guidance-archive-title">
      <span className="career-guidance-icon"><History size={21} aria-hidden="true" /></span>
      <div>
        <h2 id="guidance-archive-title">Guidance History &amp; Saved Plans</h2>
        <p>Revisit your guidance and development plans.</p>
        <dl className="career-guidance-archive-status">
          <div><dt>Guidance history</dt><dd><GuidanceEntries card={cards?.history} /></dd></div>
          <div><dt>Saved plans</dt><dd><GuidanceEntries card={cards?.savedPlans} /></dd></div>
        </dl>
      </div>
    </section>
  )
}

export default function CareerGuidanceView({ guidance, demonstration, workspaceId }) {
  const heading = useRef(null)
  useEffect(() => { heading.current?.focus() }, [])
  const { status, reason, summary, cards } = guidance
  const message = reason === 'source-analysis' ? analysisMessages[status] : messages[reason] ?? messages[status]

  return (
    <>
      {demonstration && <p className="career-guidance-demo">Development preview · synthetic guidance data</p>}
      <nav className="career-test-breadcrumb career-guidance-breadcrumb" aria-label="Breadcrumb">
        <ol>
          <li><Link to="/dashboard"><Home size={16} aria-hidden="true" /> Home</Link></li>
          <li><ChevronRight size={14} aria-hidden="true" /><Link to="/career-test">AI Career Test</Link></li>
          <li><ChevronRight size={14} aria-hidden="true" /><span aria-current="page">Career Guidance</span></li>
        </ol>
      </nav>

      <div className="career-guidance">
        <header className="career-guidance-heading">
          <h1 ref={heading} tabIndex={-1}>Career Guidance</h1>
          <p>Turn your career insights into meaningful goals and actionable next steps.</p>
        </header>

        <section className="career-guidance-overview" aria-labelledby="guidance-overview-title">
          <span className="career-guidance-icon"><Compass size={24} aria-hidden="true" /></span>
          <div className="career-guidance-overview-copy">
            <h2 id="guidance-overview-title">Personalized Guidance</h2>
            <div role="status">
              {summary && <p dir="auto">{summary}</p>}
              {(!summary || status === 'partial') && <p className="career-guidance-status">{message}</p>}
            </div>
          </div>
          <GuidanceAction guidance={guidance} demonstration={demonstration} />
        </section>

        <section id="guidance-sections" tabIndex={-1} aria-labelledby="guidance-sections-title">
          <h2 id="guidance-sections-title">Explore Your Next Steps</h2>
          <ul className="career-guidance-cards" role="list">
            {features.map(({ section, icon: Icon, title, description }) => (
              <li className="career-guidance-card" key={section}>
                <span className="career-guidance-icon"><Icon size={21} aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p>{description}</p>
                {interactiveSections.has(section) &&
                  (cards?.[section]?.availability === 'available' ||
                    (['goals', 'actionPlan'].includes(section) &&
                     cards?.[section]?.availability === 'empty')) ? (
                  <CareerGuidanceCore
                    key={JSON.stringify([
                      workspaceId,
                      guidance.sourceAssessmentId,
                      guidance.guidanceId,
                      guidance.createdAt,
                      section,
                      cards[section].entries
                    ])}
                    section={section}
                    demonstration={demonstration}
                    workspaceId={workspaceId}
                    sourceAssessmentId={guidance.sourceAssessmentId}
                    guidanceId={guidance.guidanceId}
                    createdAt={guidance.createdAt}
                    entries={cards[section].entries}
                  />
                ) : (
                  section === 'learningResources' && cards?.[section]?.availability === 'available' ? (
                    <CareerGuidanceResources key={JSON.stringify([workspaceId, guidance.sourceAssessmentId, guidance.guidanceId, guidance.createdAt, cards[section].entries])} entries={cards[section].entries} demonstration={demonstration} />
                  ) : section === 'advisor' && ['available', 'empty'].includes(cards?.[section]?.availability) ? (
                    <CareerGuidanceAdvisor key={JSON.stringify([workspaceId, guidance.sourceAssessmentId, guidance.guidanceId, guidance.createdAt, cards[section].entries])} entries={cards[section].entries} demonstration={demonstration} />
                  ) : <GuidanceEntries card={cards?.[section]} />
                )}
              </li>
            ))}
          </ul>
        </section>

        <GuidanceArchive cards={cards} />
        {(demonstration && cards || workspaceId && !demonstration && !['loading', 'empty'].includes(status) && reason !== 'workspace-unavailable') && <CareerGuidanceSaved key={JSON.stringify([workspaceId, guidance.sourceAssessmentId, guidance.guidanceId, guidance.createdAt])} {...{ guidance, demonstration, workspaceId }} />}
      </div>
    </>
  )
}
