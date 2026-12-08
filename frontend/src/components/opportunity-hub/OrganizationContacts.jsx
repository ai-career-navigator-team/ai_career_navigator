import {useState} from 'react'
import {Users,BriefcaseBusiness,Search,Building2,GraduationCap,BookOpen,CalendarDays,UserRound} from 'lucide-react'
import {CONTACT_CATEGORIES,selectContactCategory,filterContacts} from '../../services/organizationContacts.js'
const icons=[Users,Search,Building2,BriefcaseBusiness,GraduationCap,BookOpen,CalendarDays,UserRound]
function ContactCard({contact}) {
  return <article className="organizations-card"><UserRound size={26} aria-hidden="true"/><h3>{contact.name}</h3><p>{contact.role}</p><p>{contact.organization}</p>{contact.location && <p>{contact.location}</p>}<p>{selectContactCategory(contact.category)?.label}</p><p>{contact.source || 'Source not provided'}</p></article>
}
export default function OrganizationContacts({item,contacts=[]}) {
  const [category,setCategory]=useState('')
  const visible=filterContacts(contacts,category)
  return <div className="organization-contacts">
    <p>Explore professional connections associated with {item.name}. Verify roles and affiliations before contacting anyone.</p>
    <div className="organizations-heading"><h3>Browse by Professional Category</h3><button type="button" aria-pressed={!category} onClick={()=>setCategory('')}>All professionals</button></div>
    <div className="organizations-grid">{CONTACT_CATEGORIES.map((entry,index)=>{const Icon=icons[index];return <button type="button" className="organizations-card contact-category" key={entry.id} aria-pressed={category===entry.id} onClick={()=>setCategory(entry.id)}><Icon size={26} aria-hidden="true"/><strong>{entry.label}</strong><p>{entry.description}</p></button>})}</div>
    <div className="organizations-directory"><h3>{selectContactCategory(category)?.label ?? 'People Directory'}</h3>{visible.length ? <div className="organizations-grid">{visible.map(contact=><ContactCard key={contact.id} contact={contact}/>)}</div> : <div className="organizations-empty" role="status"><Users size={32} aria-hidden="true"/><strong>No contacts available</strong><p>No professional directory is connected yet. No contact information has been retrieved.</p></div>}</div>
  </div>
}
