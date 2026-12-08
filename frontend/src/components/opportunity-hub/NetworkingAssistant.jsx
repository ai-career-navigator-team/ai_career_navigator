import NetworkingDrafts from './NetworkingDrafts'
import {useEffect,useState} from 'react'
import {generateNetworkingMessage} from '../../services/networkingMessages.js'
import {Link} from 'react-router-dom'
import {MessageSquare,ArrowLeft,UserRound,BriefcaseBusiness,Users,GraduationCap,Lightbulb,Mail} from 'lucide-react'
import OpportunityHubLayout from './OpportunityHubLayout'
import {MESSAGE_TYPES,resolveNetworkingContact} from '../../services/networkingAssistant.js'
import {CONTACT_KEY,readContacts} from '../../services/savedContacts.js'
import {STORAGE_KEY,readOrganizations} from '../../services/savedOrganizations.js'
import '../../styles/opportunity-organizations.css'
import '../../styles/networking-assistant.css'
const storage=()=>{try{return window.localStorage}catch{return null}}
const icons=[UserRound,BriefcaseBusiness,Users,GraduationCap,Lightbulb,Mail]
export default function NetworkingAssistant({params}) {
  const [contacts,setContacts]=useState(()=>readContacts(storage()))
  const [orgs,setOrgs]=useState(()=>readOrganizations(storage()))
  const initial=resolveNetworkingContact(params,contacts.items,orgs.items)
  const [organization,setOrganization]=useState(initial.contact?.organizationId??'')
  const [contact,setContact]=useState(initial.contact?.id??'')
  const [type,setType]=useState('introduce')
  const [sender,setSender]=useState('')
  const [context,setContext]=useState('')
  const [language,setLanguage]=useState('en')
  const [tone,setTone]=useState('formal')
  const [length,setLength]=useState('short')
  const [output,setOutput]=useState(null)
  useEffect(()=>{const refresh=e=>{if(e.key===CONTACT_KEY||e.key===null)setContacts(readContacts(storage()));if(e.key===STORAGE_KEY||e.key===null)setOrgs(readOrganizations(storage()))};window.addEventListener('storage',refresh);return()=>window.removeEventListener('storage',refresh)},[])
  const selectedOrg=orgs.items.find(o=>o.id===organization)
  const available=contacts.items.filter(c=>selectedOrg&&c.organizationId===selectedOrg.id)
  const selected=available.find(c=>c.id===contact)
  const input={type,sender,context,language,tone,length,recipient:selected?.name??'',organization:selectedOrg?.name??''}
  const signature=JSON.stringify(input)
  const current=output?.signature===signature?output:null
  return <OpportunityHubLayout title="AI Networking Assistant"><div className="opportunity-organizations networking-assistant">
    <Link className="opportunity-hub-destination-back" to="/job-finder"><ArrowLeft size={17} aria-hidden="true"/> Back to Job and Internship Hub</Link>
    <header className="organizations-hero"><div><p>AI CAREER · PROFESSIONAL NETWORKING</p><h1>Build Meaningful <span>Connections.</span></h1><p>Prepare professional messages for your next career opportunity.</p></div><MessageSquare size={80} aria-hidden="true"/></header>
    <section aria-labelledby="networking-types"><div className="organizations-heading"><h2 id="networking-types">Choose a Message Type</h2></div><div className="organizations-grid networking-types">{MESSAGE_TYPES.map((v,i)=>{const Icon=icons[i];return <button type="button" className="organizations-card" key={v.id} aria-pressed={type===v.id} onClick={()=>setType(v.id)}><Icon size={26} aria-hidden="true"/><strong>{v.label}</strong><p>{v.description}</p></button>})}</div></section>
    <section className="organizations-search"><h2>Personalize Your Message</h2><p>Selected type: {MESSAGE_TYPES.find(v=>v.id===type).label}</p>
    {(contacts.error||orgs.error||initial.error)&&<p role="alert">{contacts.error||orgs.error||initial.error}</p>}
    <div className="organizations-search-fields"><label>Organization (optional)<select value={selectedOrg?.id??''} onChange={e=>{setOrganization(e.target.value);setContact('')}}><option value="">No saved organization selected</option>{orgs.items.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label><label>Saved contact (optional)<select disabled={!selectedOrg} value={selected?.id??''} onChange={e=>setContact(e.target.value)}><option value="">No saved contact selected</option>{available.map(c=><option key={c.id} value={c.id}>{c.name} — {c.role}</option>)}</select></label><label>Your name<input maxLength={160} value={sender} onChange={e=>setSender(e.target.value)}/></label></div>
    <label>Professional context<textarea maxLength={2000} value={context} onChange={e=>setContext(e.target.value)} placeholder="Your background, goals and reason for reaching out"/></label><p>{context.length}/2000 characters</p>
    <div className="organizations-search-fields"><label>Language<select value={language} onChange={e=>setLanguage(e.target.value)}><option value="en">English</option><option value="pt">Portuguese</option><option value="zh">Chinese (Simplified)</option></select></label><label>Tone<select value={tone} onChange={e=>setTone(e.target.value)}><option value="formal">Formal</option><option value="friendly">Friendly</option></select></label><label>Length<select value={length} onChange={e=>setLength(e.target.value)}><option value="short">Short</option><option value="detailed">Detailed</option></select></label></div><Link to="/job-finder/my-opportunities?section=contacts">Manage saved contacts</Link><p>Saved professional information is unverified. Check affiliations before contacting anyone. Context is processed locally. Message text is stored only when you explicitly save a draft; nothing is sent. Enter your context in the selected language; it is not automatically translated.</p><div className="organizations-search-actions"><button className="networking-primary" type="button" onClick={()=>setOutput({...generateNetworkingMessage(input),signature})}>Generate Message</button><button type="button" onClick={()=>{setSender('');setContext('');setOrganization('');setContact('');setType('introduce');setLanguage('en');setTone('formal');setLength('short');setOutput(null)}}>Clear Context</button></div><p role="status">Local message templates, not live AI. Review every message before sending manually.</p>{current?.error&&<p role="alert">{current.error}</p>}{output&&!current&&<p role="status">Context changed. Generate a new message.</p>}<NetworkingDrafts message={current?.message??''} metadata={{type,recipient:input.recipient,organization:input.organization}}/></section>
  </div></OpportunityHubLayout>
}
