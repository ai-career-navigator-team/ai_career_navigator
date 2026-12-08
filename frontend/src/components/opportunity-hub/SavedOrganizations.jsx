import { organizationDetailsUrl } from '../../services/organizationDetails.js'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ORGANIZATION_CATEGORIES, selectOrganizationCategory } from '../../services/opportunityOrganizations.js'
import { readOrganizations, changeOrganizations, STORAGE_KEY } from '../../services/savedOrganizations.js'
import '../../styles/opportunity-organizations.css'
const empty = {name:'',website:'',category:'',country:'',city:'',industry:''}
function storage() { try { return window.localStorage } catch { return null } }
export default function SavedOrganizations() {
  const [state,setState] = useState(() => readOrganizations(storage()))
  useEffect(() => {
    function refresh(event) { if (event.key === STORAGE_KEY || event.key === null) setState(readOrganizations(storage())) }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])
  const [draft,setDraft] = useState(empty)
  const [favorites,setFavorites] = useState(false)
  const [query,setQuery] = useState('')
  function apply(action) { const next = changeOrganizations(storage(),action); setState(next); return !next.error }
  const visible = state.items.filter(item => (!favorites || item.favorite) && [item.name,item.country,item.city,item.industry].join(' ').toLowerCase().includes(query.toLowerCase()))
  return <section className="opportunity-organizations organizations-saved" aria-label="Saved organizations">
    <div className="organizations-search"><h2>Add an Organization</h2><p>Save an organization you found. Information and website are user-provided, not verified.</p>
      <form onSubmit={event => { event.preventDefault(); if (apply({type:'add',input:draft,id:crypto.randomUUID()})) setDraft(empty) }}>
        <div className="organizations-search-fields">{[['name','Organization name'],['website','Website (HTTPS)'],['country','Country'],['city','City'],['industry','Industry']].map(([key,label]) => <label key={key}>{label}<input required={key==='name'||key==='website'} maxLength={key==='website'?2048:160} value={draft[key]} onChange={event=>setDraft(previous=>({...previous,[key]:event.target.value}))}/></label>)}
        <label>Category<select required value={draft.category} onChange={event=>setDraft(previous=>({...previous,category:event.target.value}))}><option value="">Choose category</option>{ORGANIZATION_CATEGORIES.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div>
        <p>Saved on this browser only. Not private account storage; do not enter confidential information.</p><button type="submit">Save Organization</button>
      </form>{state.error && <p role="alert">{state.error}</p>}
    </div>
    <div className="organizations-search"><h2 aria-live="polite">Saved Organizations ({state.items.length})</h2><label>Search saved organizations<input type="search" value={query} onChange={event=>setQuery(event.target.value)}/></label><label className="organizations-favorite-filter"><input type="checkbox" checked={favorites} onChange={event=>setFavorites(event.target.checked)}/> Favorites only</label>
      {!visible.length && <p role="status">{state.items.length?'No matching organizations.':'No saved organizations yet.'}</p>}
      <div className="organizations-grid">{visible.map(item=><article className="organizations-card" key={item.id}><h3>{item.name}</h3><p>{selectOrganizationCategory(item.category)?.name}</p><p>{[item.city,item.country,item.industry].filter(Boolean).join(' · ')}</p><Link to={organizationDetailsUrl(item.id)}>View Details</Link><a href={item.website} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Visit user-provided website (new tab)</a><div className="organizations-search-actions"><button type="button" aria-pressed={item.favorite} onClick={()=>apply({type:'favorite',id:item.id})}>{item.favorite?'Remove favorite':'Add to favorites'}</button><button type="button" onClick={()=>{if(window.confirm('Remove this saved organization?')) apply({type:'remove',id:item.id})}}>Remove</button></div></article>)}</div>
      <Link to="/job-finder/organizations">Explore Organizations</Link>
    </div>
  </section>
}
