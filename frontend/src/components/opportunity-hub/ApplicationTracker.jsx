import {useState} from 'react'
import {Link} from 'react-router-dom'
import {ClipboardList} from 'lucide-react'
import {APPLICATION_STAGES,summarizeApplications} from '../../services/applicationTracker.js'
import '../../styles/opportunity-organizations.css'
import '../../styles/application-tracker.css'
const applications = []
function ApplicationCard({item}) {return <article className="organizations-card"><h3>{item.title}</h3><p>{item.organization}</p><p>{item.status}</p></article>}
export default function ApplicationTracker({interviewsOnly=false}) {
 const [view,setView]=useState('board')
 const stats=summarizeApplications(applications)
 const stages=interviewsOnly?['Interview']:APPLICATION_STAGES
 const visible=interviewsOnly?stats.groups.Interview:applications
 return <section className="opportunity-organizations application-tracker"><header className="organizations-hero"><div><h2>Application Tracker</h2><p>Track your applications. Manage your next steps.</p></div><ClipboardList size={64} aria-hidden="true"/></header>
 <div className="tracker-stats">{[['Total Applications',stats.total],['In Progress',stats.inProgress],['Interviews',stats.interviews],['Offers',stats.offers]].map(([label,value])=><div className="organizations-card" key={label}><p>{label}</p><strong>{value}</strong></div>)}</div>
 <div className="tracker-controls"><button type="button" disabled>+ Add Application</button><Link to="/job-finder/my-opportunities?section=saved">Browse Saved Opportunities</Link></div><p role="status">Application creation and storage will be enabled in the next implementation step. No applications are loaded.</p>
 <div className="tracker-controls" aria-label="Display mode"><button type="button" aria-pressed={view==='board'} onClick={()=>setView('board')}>Board View</button><button type="button" aria-pressed={view==='list'} onClick={()=>setView('list')}>List View</button></div>
 {interviewsOnly&&<Link to="/job-finder/my-opportunities?section=applied">View all applications</Link>}
 {view==='board'?<div className="tracker-board">{stages.map(stage=><section className="organizations-directory tracker-stage" key={stage}><h3>{stage} ({stats.groups[stage].length})</h3>{stats.groups[stage].length?stats.groups[stage].map(item=><ApplicationCard key={item.id} item={item}/>):<p>No applications</p>}</section>)}</div>:<section className="organizations-directory"><h3>Application List</h3>{visible.length?visible.map(item=><ApplicationCard key={item.id} item={item}/>):<p>No applications tracked yet.</p>}</section>}
 </section>
}
