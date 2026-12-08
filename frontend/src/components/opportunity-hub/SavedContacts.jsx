import {useEffect,useState} from 'react'
import {CONTACT_CATEGORIES} from '../../services/organizationContacts.js'
import {CONTACT_KEY,readContacts,changeContacts} from '../../services/savedContacts.js'
const storage=()=>{try{return window.localStorage}catch{return null}}
const blank={name:'',role:'',location:'',category:'hr',source:'',notes:''}
export default function SavedContacts({item}){
  const [state,setState]=useState(()=>readContacts(storage()))
  const [draft,setDraft]=useState(blank)
  const [editing,setEditing]=useState(null)
  const [favorites,setFavorites]=useState(false)
  useEffect(()=>{const refresh=e=>{if(e.key===CONTACT_KEY||e.key===null)setState(readContacts(storage()))};window.addEventListener('storage',refresh);return()=>window.removeEventListener('storage',refresh)},[])
  const apply=action=>{const next=changeContacts(storage(),action);setState(next);return !next.error}
  const visible=state.items.filter(v=>v.organizationId===item.id&&(!favorites||v.favorite))
  const reset=()=>{setDraft(blank);setEditing(null)}
  return <section className="organizations-search saved-contacts"><h3>Saved Contacts</h3><p>Save public professional information manually. Records are unverified and stored in this browser, not privately in your account. Do not include confidential information.</p>
  <form onSubmit={e=>{e.preventDefault();const record={...draft,id:editing?.id??crypto.randomUUID(),organizationId:item.id,favorite:editing?.favorite??false};if(apply(editing?{type:'edit',id:editing.id,expected:editing,record}:{type:'add',record}))reset()}}><h3>{editing?'Edit Contact':'Add Contact'}</h3><div className="organizations-search-fields">{[['name','Name',160],['role','Professional role',160],['location','Location',160],['source','Public profile or source URL',2048]].map(([key,label,max])=><label key={key}>{label}<input required={key!=='location'} type={key==='source'?'url':'text'} maxLength={max} value={draft[key]} onChange={e=>setDraft({...draft,[key]:e.target.value})}/></label>)}<label>Category<select value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})}>{CONTACT_CATEGORIES.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label><label>Notes<textarea maxLength={2000} value={draft.notes} onChange={e=>setDraft({...draft,notes:e.target.value})}/></label></div><div className="organizations-search-actions"><button type="submit">{editing?'Save Changes':'Save Contact'}</button><button type="button" onClick={reset}>Cancel</button></div></form>
  {state.error&&<p role="alert">{state.error}</p>}<label className="contact-favorite-filter"><input type="checkbox" checked={favorites} onChange={e=>setFavorites(e.target.checked)}/> Favorites only</label><p role="status">{visible.length} saved contacts</p><div className="organizations-grid">{visible.map(v=><article className="organizations-card" key={v.id}><h3>{v.name}</h3><p>{v.role} · {item.name}</p><p>{v.location}</p><a href={v.source} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">Public source (new tab)</a><p>{v.notes}</p><button type="button" aria-pressed={v.favorite} onClick={()=>apply({type:'favorite',id:v.id,organizationId:item.id})}>{v.favorite?'Remove favorite':'Favorite'}</button><button type="button" onClick={()=>{setEditing(v);setDraft(v)}}>Edit</button><button type="button" onClick={()=>{if(window.confirm('Remove this contact?')&&apply({type:'remove',id:v.id,organizationId:item.id})&&editing?.id===v.id)reset()}}>Remove</button></article>)}</div></section>
}
