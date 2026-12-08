import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Headset, Bug, MessageSquareHeart, ArrowRight, ArrowLeft } from 'lucide-react'
import DashboardLayout from '../components/dashboard/DashboardLayout'
import '../styles/support-page.css'

const options = [
  { id: 'help', title: 'Help Center', description: 'Learn how to use AI Career.', Icon: BookOpen, tone: 'blue' },
  { id: 'contact', title: 'Contact Support', description: 'Get help from our team.', Icon: Headset, tone: 'purple' },
  { id: 'problem', title: 'Report a Problem', description: 'Report technical issues.', Icon: Bug, tone: 'yellow' },
  { id: 'feedback', title: 'Send Feedback', description: 'Help us improve AI Career.', Icon: MessageSquareHeart, tone: 'green' },
]
const guides = [
  ['Career Test', 'Explore your interests and strengths by completing the assessment.', '/career-test'],
  ['AI Career Match', 'Explore and compare potential career paths.', '/career-match'],
  ['My Roadmap', 'Create a career plan and explore your progress.', '/roadmap'],
  ['Learning Hub', 'Explore learning resources and practice projects.', '/learning-hub'],
  ['Job and Internship Hub', 'Explore categories of career opportunities.', '/job-finder'],
  ['Interview Simulator', 'Choose an interview type and practice your answers.', '/interview-simulator'],
  ['My Resume', 'Create and manage your resume.', '/resume'],
  ['My Profile', 'Review and update your personal information.', '/profile'],
]

function Support() {
  const [active, setActive] = useState(null)
  const selected = options.find(option => option.id === active)
  return (
    <DashboardLayout>
      <section className="support-page" lang="en" aria-labelledby="support-title">
        <div className="support-content">
          <header className="support-intro">
            <h1 id="support-title">How can we <span>help you?</span></h1>
            <p>We're here to support your career journey.</p>
          </header>
          {!selected ? (
            <div className="support-grid">
              {options.map(({ id, title, description, Icon, tone }) => (
                <button key={id} type="button" className={`support-card support-${tone}`} onClick={() => setActive(id)}>
                  <span className="support-icon"><Icon aria-hidden="true" /></span>
                  <h2>{title}</h2><p>{description}</p>
                  <ArrowRight className="support-arrow" aria-hidden="true" />
                </button>
              ))}
            </div>
          ) : (
            <section className="support-panel" aria-labelledby="support-panel-title">
              <button type="button" className="support-back" onClick={() => setActive(null)}><ArrowLeft size={18} /> Back to Support</button>
              <h2 id="support-panel-title">{selected.title}</h2>
              <p>{selected.description}</p>
              {active === 'contact' && <p className="support-email">Email us directly: <a href="mailto:aicareer735@gmail.com">aicareer735@gmail.com</a></p>}
              {active === 'help' ? (
                <div className="support-guides">
                  {guides.map(([title, description, path]) => (
                    <Link key={path} to={path}><strong>{title}</strong><span>{description}</span><ArrowRight size={18} aria-hidden="true" /></Link>
                  ))}
                </div>
              ) : (
                <form key={active} className="support-form" onSubmit={event => event.preventDefault()}>
                  <label>Email address<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>
                  <label>{active === 'problem' ? 'Issue title' : 'Subject'}<input name="subject" required maxLength={120} /></label>
                  {active === 'problem' && <label>Affected feature<select name="feature" required defaultValue=""><option value="" disabled>Select a feature</option>{guides.map(([title]) => <option key={title}>{title}</option>)}<option>Other</option></select></label>}
                  <label>{active === 'problem' ? 'Describe the issue and steps to reproduce it' : active === 'feedback' ? 'Your feedback' : 'How can we help?'}<textarea name="message" rows={6} required maxLength={3000} /></label>
                  <p className="support-notice" role="status">Online submission is not available yet. Your message will not be sent or stored.</p>
                  <button type="submit" disabled> {active === 'feedback' ? 'Send Feedback' : active === 'problem' ? 'Submit Report' : 'Send Message'} </button>
                </form>
              )}
            </section>
          )}
        </div>
      </section>
    </DashboardLayout>
  )
}
export default Support
