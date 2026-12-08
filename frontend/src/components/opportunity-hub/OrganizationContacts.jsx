import {Link} from 'react-router-dom'
import SavedContacts from './SavedContacts'
import {useState} from 'react'
import {Users,BriefcaseBusiness,Search,Building2,GraduationCap,BookOpen,CalendarDays,UserRound} from 'lucide-react'
import {CONTACT_CATEGORIES,selectContactCategory,filterContacts,preparePeopleSearch} from '../../services/organizationContacts.js'
const icons=[Users,Search,Building2,BriefcaseBusiness,GraduationCap,BookOpen,CalendarDays,UserRound]
function ContactCard({contact}) {
  return <article className="organizations-card"><UserRound size={26} aria-hidden="true"/><h3>{contact.name}</h3><p>{contact.role}</p><p>{contact.organization}</p>{contact.location && <p>{contact.location}</p>}<p>{selectContactCategory(contact.category)?.label}</p><p>{contact.source || 'Source not provided'}</p></article>
}
export default function OrganizationContacts({item,contacts=[]}) {
  const [category,setCategory]=useState('')
  const [name,setName]=useState('')
  const [plan,setPlan]=useState(null)
  const [error,setError]=useState('')
  const visible=filterContacts(contacts,category)
  return <div className="organization-contacts">
    <p>Explore professional connections associated with {item.name}. Verify roles and affiliations before contacting anyone.</p>
    <div className="organizations-heading"><h3>Browse by Professional Category</h3><button type="button" aria-pressed={!category} onClick={()=>{setCategory('');setPlan(null)}}>All professionals</button></div>
    <div className="organizations-grid">{CONTACT_CATEGORIES.map((entry,index)=>{const Icon=icons[index];return <button type="button" className="organizations-card contact-category" key={entry.id} aria-pressed={category===entry.id} onClick={()=>{setCategory(entry.id);setPlan(null)}}><Icon size={26} aria-hidden="true"/><strong>{entry.label}</strong><p>{entry.description}</p></button>})}</div>
    <section className="organizations-search" aria-label="Find professionals">
      <h3>Find Professionals</h3><p>Search public professional profiles for {item.name}. Search terms are sent to Google only when you open a result link.</p>
      <form onSubmit={event=>{event.preventDefault();const next=preparePeopleSearch(item.name,name,category);setPlan(next);setError(next?'':'Enter valid search criteria.')}}>
        <div className="organizations-search-fields"><label>Professional name or keywords<input maxLength={160} value={name} onChange={event=>{setName(event.target.value);setPlan(null);setError('')}}/></label></div>
        <p>Category: {selectContactCategory(category)?.label ?? 'All professionals'}</p>
        <div className="organizations-search-actions"><button type="submit">Prepare Search</button><button type="button" onClick={()=>{setName('');setCategory('');setPlan(null);setError('')}}>Clear Search</button></div>
      </form>
      {error && <p role="alert">{error}</p>}
      {plan && <div className="organizations-search-preview"><h3>External Search Preview</h3><p>{plan.query}</p><p>Results are not verified contacts or confirmed affiliations.</p><a href={plan.google} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Search on Google (new tab)</a><a href={plan.profiles} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Find LinkedIn profiles via Google (new tab)</a></div>}
    </section>
    <SavedContacts item={item}/>
    <Link to="/job-finder/networking">Open AI Networking Assistant</Link>
    <div className="organizations-directory"><h3>{selectContactCategory(category)?.label ?? 'People Directory'}</h3>{visible.length ? <div className="organizations-grid">{visible.map(contact=><ContactCard key={contact.id} contact={contact}/>)}</div> : <div className="organizations-empty" role="status"><Users size={32} aria-hidden="true"/><strong>No contacts available</strong><p>No professional directory is connected yet. No contact information has been retrieved.</p></div>}</div>
  </div>
}
