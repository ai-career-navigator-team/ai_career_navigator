import {useEffect,useState} from 'react'
import {MESSAGE_TYPES} from '../../services/networkingAssistant.js'
import {DRAFT_KEY,readDrafts,changeDrafts} from '../../services/networkingDrafts.js'
const storage=()=>{try{return window.localStorage}catch{return null}}
export default function NetworkingDrafts({message,metadata,historyOnly=false}){
 const [state,setState]=useState(()=>readDrafts(storage()))
 const [edit,setEdit]=useState(null)
 const [text,setText]=useState(null)
 const [query,setQuery]=useState('')
 const [filter,setFilter]=useState('')
 const [notice,setNotice]=useState('')
 const value=text??message
 const dirty=text!==null&&text!==(edit?.message??message)
 const mayDiscard=()=>!dirty||window.confirm('Discard unsaved message edits?')
 useEffect(()=>{if(!dirty)return;const warn=e=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn)},[dirty])
 useEffect(()=>{const refresh=e=>{if(e.key===DRAFT_KEY||e.key===null)setState(readDrafts(storage()))};window.addEventListener('storage',refresh);return()=>window.removeEventListener('storage',refresh)},[])
 const apply=action=>{const next=changeDrafts(storage(),action);setState(next);return next.error?null:next}
 const save=()=>{const record={...(edit?{type:edit.type,recipient:edit.recipient,organization:edit.organization}:metadata),id:edit?.id??crypto.randomUUID(),message:value,updatedAt:new Date().toISOString()};const next=apply({type:'save',id:record.id,record,expected:edit});if(next){setEdit(record);setText(record.message);setNotice('Draft saved.')}}
 const visible=state.items.filter(v=>(!filter||v.type===filter)&&[v.recipient,v.organization,v.message].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 return <div className="organizations-search">{(!historyOnly||edit)&&<><h3>Message Editor</h3><p>Review before sending manually. Drafts are saved only on request in this browser, not privately in your account.</p><label>Message<textarea rows={12} maxLength={5000} value={value} onChange={e=>{setText(e.target.value);setNotice('')}}/></label><div className="organizations-search-actions"><button type="button" disabled={!value.trim()} onClick={async()=>{try{await navigator.clipboard.writeText(value);setNotice('Message copied.')}catch{setNotice('Copy unavailable. Select and copy the text manually.')}}}>Copy Message</button><button type="button" disabled={!value.trim()} onClick={save}>{edit?'Update Draft':'Save Draft'}</button><button type="button" onClick={()=>{if(mayDiscard()){setEdit(null);setText(null);setNotice('')}}}>Reset Editor</button></div></>}<p role="status">{notice}</p>{state.error&&<p role="alert">{state.error}</p>}<h3>Message History</h3><div className="organizations-search-fields"><label>Search drafts<input value={query} maxLength={160} onChange={e=>setQuery(e.target.value)}/></label><label>Message type<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All types</option>{MESSAGE_TYPES.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label></div><p role="status">{visible.length} saved drafts</p>{!visible.length&&<p>{state.items.length?'No matching drafts.':'No saved drafts yet.'}</p>}<div className="organizations-grid">{visible.map(v=><article className="organizations-card" key={v.id}><h3>{MESSAGE_TYPES.find(t=>t.id===v.type)?.label}</h3><p>{[v.recipient,v.organization].filter(Boolean).join(' · ')||'No recipient specified'}</p><p>{v.message.slice(0,160)}</p><button type="button" onClick={()=>{if(mayDiscard()){setEdit(v);setText(v.message);setNotice('Draft opened.')}}}>Open Draft</button><button type="button" onClick={()=>{if(window.confirm('Delete this draft?')&&apply({type:'remove',id:v.id,expected:v})){if(edit?.id===v.id){setEdit(null);setText(null)}setNotice('Draft deleted.')}}}>Delete</button></article>)}</div></div>
}
