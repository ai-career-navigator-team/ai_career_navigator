import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Building2 } from 'lucide-react'
import OrganizationContacts from './OrganizationContacts'
import OrganizationEditor from './OrganizationEditor'
import OrganizationOpportunities from './OrganizationOpportunities'
import OpportunityHubLayout from './OpportunityHubLayout'
import { readOrganizations, changeOrganizations, STORAGE_KEY } from '../../services/savedOrganizations.js'
import { selectOrganizationCategory } from '../../services/opportunityOrganizations.js'
import { ORGANIZATION_TABS, organizationDetailsUrl, readOrganizationDetails } from '../../services/organizationDetails.js'
import '../../styles/opportunity-organizations.css'
function storage() { try { return window.localStorage } catch { return null } }
export default function OrganizationDetails({params}) {
  const [state,setState]=useState(()=>readOrganizations(storage()))
  const [actionError,setActionError]=useState('')
  useEffect(()=>{
    function refresh(event) { if(event.key===STORAGE_KEY || event.key===null) { setState(readOrganizations(storage())); setActionError('') } }
    window.addEventListener('storage',refresh)
    return ()=>window.removeEventListener('storage',refresh)
  },[])
  function apply(action) { const next=changeOrganizations(storage(),action); setActionError(next.error ?? ''); if(!next.error) setState(next); return !next.error }
  const {item,tab,error}=readOrganizationDetails(params,state)
  return <OpportunityHubLayout title="Organization Details"><div className="opportunity-organizations organization-details">
    <Link className="opportunity-hub-destination-back" to="/job-finder/organizations"><ArrowLeft size={17} aria-hidden="true"/> Back to Explore Organizations</Link>
    {!item ? <section className="organizations-search"><h1>Organization unavailable</h1><p role="alert">{error}</p><Link to="/job-finder/my-opportunities?section=organizations">Saved Organizations</Link></section> : <>
      <header className="organizations-hero"><div><p>AI CAREER · ORGANIZATION PROFILE</p><h1>{item.name}</h1><p>{selectOrganizationCategory(item.category)?.name}</p><p>{[item.city,item.country,item.industry].filter(Boolean).join(' · ') || 'Location and industry not provided'}</p></div><Building2 size={80} aria-hidden="true"/></header>
      <section className="organizations-search"><p>User-provided information · Not verified · Saved on this browser</p><div className="organizations-search-actions"><a href={item.website} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Visit Website (new tab)</a><button type="button" aria-pressed={item.favorite} onClick={()=>{const next=changeOrganizations(storage(),{type:'favorite',id:item.id}); setActionError(next.error ?? ''); if(!next.error) setState(next); else setState(readOrganizations(storage()))}}>{item.favorite?'Remove favorite':'Add to favorites'}</button></div>{actionError && <p role="alert">{actionError}</p>}</section>
      <nav className="organization-detail-nav" aria-label="Organization sections">{ORGANIZATION_TABS.map(section=><Link key={section.id} to={organizationDetailsUrl(item.id,section.id)} aria-current={tab===section.id?'page':undefined}>{section.label}</Link>)}</nav>
      <section className="organizations-search"><h2>{ORGANIZATION_TABS.find(section=>section.id===tab)?.label}</h2>{tab==='overview'?<><dl className="organization-detail-fields">{[['Name',item.name],['Category',selectOrganizationCategory(item.category)?.name],['Country',item.country],['City',item.city],['Industry',item.industry],['Website',item.website]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value || 'Not provided'}</dd></div>)}</dl><OrganizationEditor key={item.id} item={item} onApply={apply}/></>:tab==='opportunities'?<OrganizationOpportunities item={item}/>:tab==='notes'?<OrganizationEditor key={item.id} item={item} onApply={apply} notesOnly/>:<OrganizationContacts key={item.id} item={item}/>}</section>
    </>}
  </div></OpportunityHubLayout>
}
