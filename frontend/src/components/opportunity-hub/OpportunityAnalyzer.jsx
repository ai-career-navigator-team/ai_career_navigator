import {
  ArrowLeft, ClipboardCheck, FileSearch, History, ListChecks, ScanSearch,
  ShieldAlert, Sparkles, Target, TextSearch, UserRoundCheck
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { ANALYZER_SECTIONS } from '../../services/opportunityAnalyzerConfiguration'
import OpportunityAnalyzerSetup from './OpportunityAnalyzerSetup'
import OpportunityHubLayout from './OpportunityHubLayout'
import '../../styles/opportunity-analyzer.css'

const plannedFeatures = [
  [FileSearch, ANALYZER_SECTIONS.overview, 'Understand the opportunity, organization, location and important details.'],
  [ListChecks, ANALYZER_SECTIONS.requirements, 'Identify required qualifications, experience, skills and languages.'],
  [UserRoundCheck, ANALYZER_SECTIONS.compatibility, 'Understand how the opportunity aligns with your professional profile.'],
  [Target, ANALYZER_SECTIONS.skillGaps, 'Discover skills and qualifications that may need improvement.'],
  [ClipboardCheck, ANALYZER_SECTIONS.eligibility, 'Understand mandatory requirements and eligibility conditions.'],
  [Sparkles, ANALYZER_SECTIONS.recommendations, 'Receive personalized guidance for improving your application.'],
  [TextSearch, ANALYZER_SECTIONS.actionPlan, 'Prepare documents, tasks and next steps for your application.'],
  [ShieldAlert, ANALYZER_SECTIONS.risk, 'Identify potential warning signs and information that requires further verification.']
]

export default function OpportunityAnalyzer() {
  return (
    <OpportunityHubLayout title="Opportunity Analyzer">
      <div className="opportunity-analyzer">
        <Link className="opportunity-hub-destination-back" to="/job-finder">
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Job and Internship Hub
        </Link>

        <header className="opportunity-analyzer-hero">
          <div>
            <p>AI CAREER · OPPORTUNITY ANALYZER</p>
            <h1>Know Your Opportunity. <span>Make Your Next Move.</span></h1>
            <p>Understand requirements, discover your potential and make more informed career decisions.</p>
          </div>
          <ScanSearch size={108} strokeWidth={1.15} aria-hidden="true" />
        </header>

        <OpportunityAnalyzerSetup />

        <section className="opportunity-analyzer-features" aria-labelledby="analyzer-features-title">
          <h2 id="analyzer-features-title">What You Can Discover</h2>
          <p>Planned capabilities for future analysis.</p>
          <ul>
            {plannedFeatures.map(([Icon, title, detail]) => (
              <li key={title} className="opportunity-analyzer-card">
                <Icon size={22} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{detail}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="opportunity-analyzer-card opportunity-analyzer-history" aria-labelledby="analyzer-history-title">
          <h2 id="analyzer-history-title"><History size={22} aria-hidden="true" /> Recent Analyses</h2>
          <div className="opportunity-analyzer-empty">
            <h3>No analyses yet</h3>
            <p>Your analyzed opportunities will appear here.</p>
          </div>
        </section>
      </div>
    </OpportunityHubLayout>
  )
}
