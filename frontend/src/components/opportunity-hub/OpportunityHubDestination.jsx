import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { buildOpportunitySearchUrl } from '../../services/opportunitySearchLinks'
import {
  MY_OPPORTUNITY_SECTIONS,
  parseMyOpportunitySection,
  parseOpportunityExploreParams
} from '../../services/opportunityHubNavigation'
import OpportunityHubLayout from './OpportunityHubLayout'

const destinationTitles = new Map([
  ['explore', 'Explore Opportunities'],
  ['analyzer', 'Opportunity Analyzer'],
  ['organizations', 'Explore Organizations'],
  ['my-opportunities', 'My Opportunities']
])

function ExploreDestination({ params }) {
  const { query, category, error } = parseOpportunityExploreParams(params)
  const searchTerms = category?.terms ?? 'opportunities'
  const externalUrl = error ? null : buildOpportunitySearchUrl(searchTerms, query)

  return (
    <>
      {error ? (
        <p className="opportunity-hub-destination-alert" role="alert">{error}</p>
      ) : (
        <>
          {category && <p className="opportunity-hub-destination-category">Category: {category.name}</p>}
          {query && <p className="opportunity-hub-destination-query">Search: {query}</p>}
          <p>
            This preview does not fetch or invent listings. Continue to an external search provider
            to review current opportunities.
          </p>
          <a
            className="opportunity-hub-destination-action"
            href={externalUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            Search external websites
            <ArrowUpRight size={17} aria-hidden="true" />
          </a>
        </>
      )}
    </>
  )
}

function MyOpportunitiesDestination({ params }) {
  const { section, error } = parseMyOpportunitySection(params)

  return (
    <>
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
  const [searchParams] = useSearchParams()
  const title = destinationTitles.get(destination) ?? 'Section unavailable'

  return (
    <OpportunityHubLayout>
      <section className="opportunity-hub-destination" aria-labelledby="opportunity-hub-destination-title">
        <Link className="opportunity-hub-destination-back" to="/job-finder">
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Job and Internship Hub
        </Link>
        <h1 id="opportunity-hub-destination-title">{title}</h1>

        {destination === 'explore' ? (
          <ExploreDestination params={searchParams} />
        ) : destination === 'my-opportunities' ? (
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
