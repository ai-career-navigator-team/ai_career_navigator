import {networkingUrl} from '../../services/networkingAssistant.js'
import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {CONTACT_KEY,readContacts,changeContacts} from '../../services/savedContacts.js'
import {STORAGE_KEY,readOrganizations} from '../../services/savedOrganizations.js'
import {organizationDetailsUrl} from '../../services/organizationDetails.js'
import '../../styles/opportunity-organizations.css'
const storage=()=>{try{return window.localStorage}catch{return null}}
export default function AllSavedContacts(){
 const [state,setState]=useState(()=>readContacts(storage()))
 const [orgs,setOrgs]=useState(()=>readOrganizations(storage()))
 const [query,setQuery]=useState('')
 const [favorites,setFavorites]=useState(false)
 useEffect(()=>{const refresh=e=>{if(e.key===CONTACT_KEY||e.key===null)setState(readContacts(storage()));if(e.key===STORAGE_KEY||e.key===null)setOrgs(readOrganizations(storage()))};window.addEventListener('storage',refresh);return()=>window.removeEventListener('storage',refresh)},[])
 const visible=state.items.filter(v=>(!favorites||v.favorite)&&[v.name,v.role,orgs.items.find(o=>o.id===v.organizationId)?.name??''].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 const apply=(type,v)=>setState(changeContacts(storage(),{type,id:v.id,organizationId:v.organizationId}))
 return <section className="opportunity-organizations"><section className="organizations-search saved-contacts"><h2>Saved Contacts</h2><Link to="/job-finder/networking">Open AI Networking Assistant</Link><p>Public professional information saved in this browser. Records are unverified and not private to your account.</p><Link to="/job-finder/organizations">Explore Organizations to add contacts</Link><label>Search contacts<input value={query} maxLength={160} onChange={e=>setQuery(e.target.value)}/></label><label className="contact-favorite-filter"><input type="checkbox" checked={favorites} onChange={e=>setFavorites(e.target.checked)}/>Favorites only</label>{state.error&&<p role="alert">{state.error}</p>}{orgs.error&&<p role="alert">{orgs.error}</p>}<p role="status">{visible.length} saved contacts</p><div className="organizations-grid">{visible.map(v=>{const org=orgs.items.find(o=>o.id===v.organizationId);return <article className="organizations-card" key={v.id}><h3>{v.name}</h3><p>{v.role}</p><p>{org?.name??'Organization unavailable'}</p><p>{v.notes}</p><a href={v.source} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Public source (new tab)</a>{org&&<><Link to={organizationDetailsUrl(org.id,'contacts')}>View organization contacts</Link><Link to={networkingUrl(v.id)}>Prepare Message</Link></>}<button type="button" aria-pressed={v.favorite} onClick={()=>apply('favorite',v)}>{v.favorite?'Remove favorite':'Favorite'}</button><button type="button" onClick={()=>{if(window.confirm('Remove this contact?'))apply('remove',v)}}>Remove</button></article>})}</div></section></section>
}
