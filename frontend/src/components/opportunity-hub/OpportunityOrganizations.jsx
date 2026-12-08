import { ArrowLeft, ArrowRight, Building2, GraduationCap, FlaskConical, HeartHandshake, Landmark, Globe, BookOpen, Users, SearchX } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ORGANIZATION_CATEGORIES, selectOrganizationCategory, organizationCategoryUrl } from '../../services/opportunityOrganizations.js'
import OpportunityHubLayout from './OpportunityHubLayout'
import '../../styles/opportunity-organizations.css'

const icons = [Building2, GraduationCap, FlaskConical, HeartHandshake, Landmark, Globe, BookOpen, Users]

export default function OpportunityOrganizations({ params }) {
  const category = selectOrganizationCategory(params.get('category'))
  return <OpportunityHubLayout title="Explore Organizations">
    <div className="opportunity-organizations">
      <Link className="opportunity-hub-destination-back" to="/job-finder"><ArrowLeft size={17} aria-hidden="true" /> Back to Job and Internship Hub</Link>
      <header className="organizations-hero">
        <div><p>AI CAREER · ORGANIZATION DISCOVERY</p><h1>Explore Organizations<span>.</span></h1><p>Discover organizations that align with your ambitions and explore new professional connections.</p></div>
        <Building2 size={100} strokeWidth={1.2} aria-hidden="true" />
      </header>
      <section aria-labelledby="organizations-categories">
        <div className="organizations-heading"><h2 id="organizations-categories">Browse by Category</h2><Link to={organizationCategoryUrl('')} aria-current={!category ? 'true' : undefined}>All organizations</Link></div>
        <div className="organizations-grid">{ORGANIZATION_CATEGORIES.map((item, index) => {
          const Icon = icons[index]
          return <Link className="organizations-card" key={item.id} to={organizationCategoryUrl(item.id)} aria-current={category?.id === item.id ? 'true' : undefined}>
            <Icon size={26} aria-hidden="true" /><h3>{item.name}</h3><p>{item.description}</p><span>Explore <ArrowRight size={16} aria-hidden="true" /></span>
          </Link>
        })}</div>
      </section>
      <section className="organizations-directory" aria-labelledby="organizations-directory-title">
        <h2 id="organizations-directory-title">{category?.name ?? 'Organization Directory'}</h2>
        <div className="organizations-empty" role="status"><SearchX size={30} aria-hidden="true" /><h3>No organizations listed yet</h3><p>The directory is not connected to a data source yet. Search and discovery tools will be added in the next stage.</p></div>
      </section>
    </div>
  </OpportunityHubLayout>
}
