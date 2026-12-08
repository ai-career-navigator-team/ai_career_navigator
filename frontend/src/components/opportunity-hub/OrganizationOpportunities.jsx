import { Link } from 'react-router-dom'
import { organizationOpportunityLinks } from '../../services/organizationOpportunities.js'
export default function OrganizationOpportunities({item}) {
  const links=organizationOpportunityLinks(item)
  return <div className="organization-opportunity-content"><p>Explore search options for {item.name}. These are suggested categories, not confirmed openings or affiliations.</p><a href={item.website} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Visit user-provided website (new tab)</a><div className="organizations-grid">{links.map(link=><Link className="organizations-card" key={link.category} to={link.url}><h3>{link.label}</h3><p>Prepare an external opportunity search</p></Link>)}</div>{!links.length && <p role="status">No search options available.</p>}</div>
}
