import { ArrowLeft } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  MY_OPPORTUNITY_SECTIONS,
  parseMyOpportunitySection
} from '../../services/opportunityHubNavigation'
import MyOpportunitiesDashboard from './MyOpportunitiesDashboard'
import OpportunityAnalyzer from './OpportunityAnalyzer'
import { useOpportunityHistory } from './useOpportunityHistory'
import AnalysisHistory from './analysis/AnalysisHistory.jsx'
import NetworkingAssistant from './NetworkingAssistant'
import OpportunityExplore from './OpportunityExplore'
import OpportunityOrganizations from './OpportunityOrganizations'
import SavedOrganizations from './SavedOrganizations'
import NetworkingDrafts from './NetworkingDrafts'
import '../../styles/networking-assistant.css'
import SavedOpportunities from './SavedOpportunities'
import ApplicationTracker from './ApplicationTracker'
import AllSavedContacts from './AllSavedContacts'
import OrganizationDetails from './OrganizationDetails'
import OpportunityHubLayout from './OpportunityHubLayout'

const destinationTitles = new Map([
  ['organizations', 'Explore Organizations'],
  ['my-opportunities', 'My Opportunities']
])

function MyOpportunitiesDestination({ params }) {
  const { section, error } = parseMyOpportunitySection(params)
  const { store, provider, capabilities, scope } = useOpportunityHistory()

  return (
    <>
      <Link to="/job-finder/my-opportunities">Back to My Opportunities</Link>
      <nav className="opportunity-hub-section-links" aria-label="My Opportunities sections">
        {MY_OPPORTUNITY_SECTIONS.map(item => (
          <Link
            key={item.id}
            to={`/job-finder/my-opportunities?section=${item.id}`}
            aria-current={section?.id === item.id ? 'page' : undefined}
          >
            {item.name}
          </Link>
        ))}
      </nav>
      {error ? (
        <p className="opportunity-hub-destination-alert" role="alert">{error}</p>
      ) : section.id === 'contacts' ? (
        <AllSavedContacts />
      ) : section.id === 'saved' ? (
        <SavedOpportunities />
      ) : section.id === 'organizations' ? (
        <SavedOrganizations />
      ) : section.id === 'messages' ? (
        <section className="opportunity-organizations networking-assistant"><h2>Saved Messages</h2><Link to="/job-finder/networking">Create a message</Link><NetworkingDrafts message="" metadata={{type:'introduce',recipient:'',organization:''}} historyOnly /></section>
      ) : section.id === 'analyses' ? (
        <section className="opportunity-organizations organizations-search"><Link to="/job-finder/analyzer">Open Opportunity Analyzer</Link>{store ? <AnalysisHistory key={scope} store={store} provider={provider} capabilities={capabilities} /> : <p role="status">Local analysis history is unavailable.</p>}</section>
      ) : section.id === 'applied' || section.id === 'interviews' ? (
        <ApplicationTracker key={section.id} interviewsOnly={section.id === 'interviews'} />
      ) : (
        <div className="opportunity-hub-empty-state" role="status">
          {section.emptyMessage}
        </div>
      )}
    </>
  )
}

function OpportunityHubDestination() {
  const { destination } = useParams()
  const { store, provider, scope } = useOpportunityHistory()
  const [searchParams] = useSearchParams()
  const title = destinationTitles.get(destination) ?? 'Section unavailable'

  if (destination === 'my-opportunities' && !searchParams.has('section')) {
    return <MyOpportunitiesDashboard />
  }

  if (destination === 'networking') {
    return <NetworkingAssistant key={searchParams.toString()} params={searchParams} />
  }

  if (destination === 'analyzer') {
    return <OpportunityAnalyzer key={scope ?? "unavailable"} provider={provider} historyStore={store} />
  }

  if (destination === 'organization') {
    return <OrganizationDetails params={searchParams} />
  }

  if (destination === 'organizations') {
    return <OpportunityOrganizations params={searchParams} />
  }

  if (destination === 'explore') {
    return <OpportunityExplore params={searchParams} />
  }

  return (
    <OpportunityHubLayout>
      <section className="opportunity-hub-destination" aria-labelledby="opportunity-hub-destination-title">
        <Link className="opportunity-hub-destination-back" to="/job-finder">
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Job and Internship Hub
        </Link>
        <h1 id="opportunity-hub-destination-title">{title}</h1>

        {destination === 'my-opportunities' ? (
          <MyOpportunitiesDestination params={searchParams} />
        ) : destinationTitles.has(destination) ? (
          <p className="opportunity-hub-destination-note" role="status">
            This section is not built yet. No listings or organization data are shown in this preview.
          </p>
        ) : (
          <p className="opportunity-hub-destination-alert" role="alert">
            This section is not recognized. Return to the Hub and choose an available section.
          </p>
        )}
      </section>
    </OpportunityHubLayout>
  )
}

export default OpportunityHubDestination
