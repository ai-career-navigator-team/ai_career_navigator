import { useState } from 'react'
import { ORGANIZATION_CATEGORIES } from '../../services/opportunityOrganizations.js'
export default function OrganizationEditor({item,onApply,notesOnly=false}) {
  const [draft,setDraft]=useState(()=>({...item}))
  const [notes,setNotes]=useState(item.notes ?? '')
  const [message,setMessage]=useState('')
  function save(action) { setMessage(onApply(action) ? 'Changes saved on this browser.' : 'Changes could not be saved.') }
  return <form className="organization-editor" onSubmit={event=>{event.preventDefault();save(notesOnly?{type:'notes',id:item.id,notes}:{type:'edit',id:item.id,input:draft})}}>
    {notesOnly ? <><label>My Notes<textarea maxLength={2000} rows={6} value={notes} onChange={event=>setNotes(event.target.value)}/></label><p>{notes.length}/2000 characters. Browser-wide storage; do not enter confidential information.</p></> : <><h3>Edit Organization</h3><div className="organizations-search-fields">{[['name','Name'],['website','Website (HTTPS)'],['country','Country'],['city','City'],['industry','Industry']].map(([key,label])=><label key={key}>{label}<input required={key==='name'||key==='website'} maxLength={key==='website'?2048:160} value={draft[key]} onChange={event=>setDraft(previous=>({...previous,[key]:event.target.value}))}/></label>)}<label>Category<select value={draft.category} onChange={event=>setDraft(previous=>({...previous,category:event.target.value}))}>{ORGANIZATION_CATEGORIES.map(category=><option key={category.id} value={category.id}>{category.name}</option>)}</select></label></div></>}
    <div className="organizations-search-actions"><button type="submit">Save Changes</button>{notesOnly && <button type="button" onClick={()=>{if(window.confirm('Delete these notes?')) {setNotes('');save({type:'notes',id:item.id,notes:''})}}}>Delete Notes</button>}</div><p role="status">{message}</p>
  </form>
}
