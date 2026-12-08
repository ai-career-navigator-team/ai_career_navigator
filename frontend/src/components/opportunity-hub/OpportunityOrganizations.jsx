import { ArrowLeft, ArrowRight, Building2, GraduationCap, FlaskConical, HeartHandshake, Landmark, Globe, BookOpen, Users, SearchX } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ORGANIZATION_CATEGORIES, selectOrganizationCategory, organizationCategoryUrl, readOrganizationSearch, organizationSearchUrl, prepareOrganizationSearch } from '../../services/opportunityOrganizations.js'
import SavedOrganizations from './SavedOrganizations'
import OpportunityHubLayout from './OpportunityHubLayout'
import '../../styles/opportunity-organizations.css'

const icons = [Building2, GraduationCap, FlaskConical, HeartHandshake, Landmark, Globe, BookOpen, Users]

function OrganizationSearch({ initial }) {
  const navigate = useNavigate()
  const [draft, setDraft] = useState(initial ?? { category: '', query: '', country: '', city: '', industry: '' })
  const [error, setError] = useState(initial ? '' : 'Invalid search criteria. Please enter new criteria.')
  const plan = initial ? prepareOrganizationSearch(initial) : null
  const fields = [['query','Organization name or keywords'], ['country','Country'], ['city','City'], ['industry','Industry or specialization']]
  return <section className="organizations-search" aria-labelledby="organization-search-title">
    <h2 id="organization-search-title">Find Organizations</h2>
    <form onSubmit={event => { event.preventDefault(); const url = organizationSearchUrl(draft); if (!url) { setError('Enter valid criteria of up to 160 characters per field.'); return } setError(''); navigate(url) }}>
      <div className="organizations-search-fields">
        {fields.map(([key,label]) => <label key={key}>{label}<input value={draft[key]} maxLength={160} onChange={event => setDraft(previous => ({ ...previous, [key]: event.target.value }))} /></label>)}
        <label>Category<select value={draft.category} onChange={event => setDraft(previous => ({ ...previous, category: event.target.value }))}><option value="">All organizations</option>{ORGANIZATION_CATEGORIES.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      </div>
      <div className="organizations-search-actions"><button type="submit">Prepare Search</button><button type="button" onClick={() => { setDraft({category:'',query:'',country:'',city:'',industry:''}); setError(''); navigate(organizationCategoryUrl('')) }}>Clear Filters</button></div>
      {error && <p role="alert">{error}</p>}
    </form>
    {plan && Object.values(initial).some(Boolean) && <div className="organizations-search-preview"><h3>External Search Preview</h3><p>{plan.query}</p><p>Criteria are sent as search keywords, not verified platform filters. Results open on Google.</p><a href={plan.destination} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Search on Google (opens new tab)</a></div>}
  </section>
}

export default function OpportunityOrganizations({ params }) {
  const category = selectOrganizationCategory(params.get('category'))
  return <OpportunityHubLayout title="Explore Organizations">
    <div className="opportunity-organizations">
      <Link className="opportunity-hub-destination-back" to="/job-finder"><ArrowLeft size={17} aria-hidden="true" /> Back to Job and Internship Hub</Link>
      <header className="organizations-hero">
        <div><p>AI CAREER · ORGANIZATION DISCOVERY</p><h1>Explore Organizations<span>.</span></h1><p>Discover organizations that align with your ambitions and explore new professional connections.</p></div>
        <Building2 size={100} strokeWidth={1.2} aria-hidden="true" />
      </header>
      <OrganizationSearch key={params.toString()} initial={readOrganizationSearch(params)} />
      <section aria-labelledby="organizations-categories">
        <div className="organizations-heading"><h2 id="organizations-categories">Browse by Category</h2><Link to={organizationCategoryUrl('')} aria-current={!category ? 'true' : undefined}>All organizations</Link></div>
        <div className="organizations-grid">{ORGANIZATION_CATEGORIES.map((item, index) => {
          const Icon = icons[index]
          return <Link className="organizations-card" key={item.id} to={organizationCategoryUrl(item.id)} aria-current={category?.id === item.id ? 'true' : undefined}>
            <Icon size={26} aria-hidden="true" /><h3>{item.name}</h3><p>{item.description}</p><span>Explore <ArrowRight size={16} aria-hidden="true" /></span>
          </Link>
        })}</div>
      </section>
      <SavedOrganizations />
      <section className="organizations-directory" aria-labelledby="organizations-directory-title">
        <h2 id="organizations-directory-title">{category?.name ?? 'Organization Directory'}</h2>
        <div className="organizations-empty" role="status"><SearchX size={30} aria-hidden="true" /><h3>No organizations listed yet</h3><p>The directory is not connected to a data source yet. Use external search above to discover organizations on the web.</p></div>
      </section>
    </div>
  </OpportunityHubLayout>
}
