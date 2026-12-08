import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Bookmark, Building2, Users, Mail, FileSearch, ClipboardList, CalendarDays } from 'lucide-react'
import OpportunityHubLayout from './OpportunityHubLayout'
import { useOpportunityHistory } from './useOpportunityHistory'
import { readRecentActivity } from '../../services/recentOpportunityActivity.js'
import { readDashboardCounts } from '../../services/myOpportunitiesDashboard.js'
import '../../styles/opportunity-organizations.css'
import '../../styles/my-opportunities.css'

const cards = [
  ['Saved Opportunities', Bookmark, 'opportunities', '/job-finder/my-opportunities?section=saved', 'Manage saved opportunities.'],
  ['Saved Organizations', Building2, 'organizations', '/job-finder/my-opportunities?section=organizations', 'Manage saved organizations.'],
  ['Saved Contacts', Users, 'contacts', '/job-finder/my-opportunities?section=contacts', 'Manage professional connections.'],
  ['Saved Messages', Mail, 'messages', '/job-finder/my-opportunities?section=messages', 'Review your message drafts.'],
  ['Saved Analyses', FileSearch, 'analyses', '/job-finder/my-opportunities?section=analyses', 'Review your saved analyses.'],
  ['Application Tracker', ClipboardList, 'applications', '/job-finder/my-opportunities?section=applied', 'Track your applications and next steps.'],
  ['Interviews', CalendarDays, 'interviews', '/job-finder/my-opportunities?section=interviews', 'Review applications at the interview stage.']
]
function readCounts() {
  try { return readDashboardCounts(window.localStorage) }
  catch { return {opportunities:null,organizations:null,contacts:null,messages:null,applications:null,interviews:null} }
}
export default function MyOpportunitiesDashboard() {
  const { store } = useOpportunityHistory()
  const [counts,setCounts]=useState(readCounts)
  const [analysisCount,setAnalysisCount]=useState(null)
  const [activity,setActivity]=useState({items:[],unavailable:false})
  useEffect(()=>{
    const refresh=()=>{try{setActivity(readRecentActivity(window.localStorage,store))}catch{setActivity({items:[],unavailable:true})}}
    refresh()
    window.addEventListener('storage',refresh)
    window.addEventListener('focus',refresh)
    return ()=>{window.removeEventListener('storage',refresh);window.removeEventListener('focus',refresh)}
  },[store])
  useEffect(() => {
    const refresh = () => { try { setAnalysisCount(store ? store.list().length : null) } catch { setAnalysisCount(null) } }
    refresh()
    window.addEventListener('storage', refresh)
    window.addEventListener('focus', refresh)
    return () => { window.removeEventListener('storage', refresh); window.removeEventListener('focus', refresh) }
  }, [store])
  useEffect(()=>{
    const refresh=()=>setCounts(readCounts())
    window.addEventListener('storage',refresh)
    window.addEventListener('focus',refresh)
    return ()=>{window.removeEventListener('storage',refresh);window.removeEventListener('focus',refresh)}
  },[])
  return <OpportunityHubLayout title="My Opportunities"><div className="opportunity-organizations my-opportunities-dashboard">
    <Link to="/job-finder"><ArrowLeft size={17} aria-hidden="true"/> Back to Job and Internship Hub</Link>
    <header className="organizations-hero"><div><p>YOUR PERSONAL WORKSPACE</p><h1>My <span>Opportunities</span></h1><p>Your opportunities. Your connections. Your next move.</p></div><Bookmark size={84} aria-hidden="true"/></header>
    <section aria-label="Your collections" className="my-opportunities-grid">{cards.map(([title,Icon,key,to,description])=><Link className="organizations-card" key={title} to={to}>
      <Icon size={24} aria-hidden="true"/><h2>{title}</h2><strong className="my-opportunities-count">{(key === 'analyses' ? analysisCount : counts[key]) ?? 'Unavailable'}</strong><p>{description}</p><span>Open section <ArrowRight size={16} aria-hidden="true"/></span>
    </Link>)}</section>
    <section className="organizations-directory"><h2>Recent Activity</h2>{activity.unavailable && <p role="status">Some activity records are unavailable.</p>}{activity.items.length ? <ul className="recent-opportunity-activity">{activity.items.map(item=><li key={item.key}><Link to={item.to}><span><strong>{item.label}</strong><span>{item.title}</span></span><time dateTime={item.at}>{new Date(item.at).toLocaleDateString('en-US')}</time><ArrowRight size={16} aria-hidden="true"/></Link></li>)}</ul> : <p>No dated recent activity available.</p>}<p>Based on current saved records in this browser. Older records without dates are not shown.</p></section>
    <p>Counts reflect saved records in this browser only. They are not synchronized with your account.</p>
  </div></OpportunityHubLayout>
}
