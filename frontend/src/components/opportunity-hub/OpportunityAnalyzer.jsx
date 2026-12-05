import { useRef, useState } from 'react'
import {
  ArrowLeft, ClipboardCheck, FileSearch, History, ListChecks, ScanSearch,
  ShieldAlert, Sparkles, Target, TextSearch, UserRoundCheck
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { EXPLORE_CATEGORY_DISCOVERY } from '../../services/opportunityExploreCriteria'
import OpportunityHubLayout from './OpportunityHubLayout'
import '../../styles/opportunity-analyzer.css'

const plannedFeatures = [
  [FileSearch, 'Opportunity Overview', 'Understand the opportunity, organization, location and important details.'],
  [ListChecks, 'Requirements Analysis', 'Identify required qualifications, experience, skills and languages.'],
  [UserRoundCheck, 'Profile Compatibility', 'Understand how the opportunity aligns with your professional profile.'],
  [Target, 'Skill Gap Analysis', 'Discover skills and qualifications that may need improvement.'],
  [ClipboardCheck, 'Eligibility Check', 'Understand mandatory requirements and eligibility conditions.'],
  [Sparkles, 'AI Recommendations', 'Receive personalized guidance for improving your application.'],
  [TextSearch, 'Application Action Plan', 'Prepare documents, tasks and next steps for your application.'],
  [ShieldAlert, 'Opportunity Risk Check', 'Identify potential warning signs and information that requires further verification.']
]

function hasValidOpportunityUrl(value) {
  if (!/^https?:\/\//i.test(value) || /\s/.test(value)) return false

  try {
    const url = new URL(value)
    return Boolean(url.hostname && !url.username && !url.password)
  } catch {
    return false
  }
}

export default function OpportunityAnalyzer() {
  const descriptionField = useRef(null)
  const [method, setMethod] = useState('description')
  const [description, setDescription] = useState('')
  const [url, setUrl] = useState('')
  const [validateUrl, setValidateUrl] = useState(false)
  const urlError = validateUrl && Boolean(url.trim()) && !hasValidOpportunityUrl(url.trim())

  return (
    <OpportunityHubLayout title="Opportunity Analyzer">
      <div className="opportunity-analyzer">
        <Link className="opportunity-hub-destination-back" to="/job-finder">
          <ArrowLeft size={17} aria-hidden="true" />
          Back to Job and Internship Hub
        </Link>

        <header className="opportunity-analyzer-hero">
          <div>
            <p>AI CAREER · OPPORTUNITY ANALYZER</p>
            <h1>Know Your Opportunity. <span>Make Your Next Move.</span></h1>
            <p>Understand requirements, discover your potential and make more informed career decisions.</p>
          </div>
          <ScanSearch size={108} strokeWidth={1.15} aria-hidden="true" />
        </header>

        <section className="opportunity-analyzer-card" aria-labelledby="analyzer-input-title">
          <h2 id="analyzer-input-title">Analyze an Opportunity</h2>
          <p>Add an opportunity description or link to understand its requirements and discover how it aligns with your career goals.</p>

          <fieldset className="opportunity-analyzer-methods">
            <legend>Input method</legend>
            {[
              ['description', 'Paste Description'],
              ['url', 'Opportunity URL']
            ].map(([value, label]) => (
              <label key={value}>
                <input type="radio" name="opportunity-input-method" value={value}
                  checked={method === value} onChange={() => setMethod(value)} />
                {label}
              </label>
            ))}
          </fieldset>

          {method === 'description' ? (
            <div className="opportunity-analyzer-field">
              <label htmlFor="analyzer-description">Opportunity description</label>
              <textarea id="analyzer-description" ref={descriptionField} value={description} rows={6}
                placeholder="Paste a job, internship, scholarship or program description here..."
                aria-describedby="analyzer-character-count"
                onChange={event => setDescription(event.target.value)} />
              <div className="opportunity-analyzer-description-actions">
                <span id="analyzer-character-count">{description.length.toLocaleString()} {description.length === 1 ? 'character' : 'characters'}</span>
                <button type="button" disabled={!description} onClick={() => {
                  setDescription('')
                  descriptionField.current?.focus()
                }}>Clear description</button>
              </div>
            </div>
          ) : (
            <div className="opportunity-analyzer-field">
              <label htmlFor="analyzer-url">Opportunity URL</label>
              <input id="analyzer-url" type="url" autoComplete="off" value={url}
                placeholder="https://example.com/opportunity"
                aria-invalid={urlError || undefined}
                aria-describedby="analyzer-url-help analyzer-url-feedback"
                onChange={event => setUrl(event.target.value)}
                onBlur={() => setValidateUrl(true)} />
              <p id="analyzer-url-help">Automatic content extraction requires backend integration.</p>
              <p id="analyzer-url-feedback" role="status">
                {urlError ? 'Enter a valid URL starting with https:// or http://.' : ''}
              </p>
            </div>
          )}

          <div className="opportunity-analyzer-field opportunity-analyzer-category">
            <label htmlFor="analyzer-category">Opportunity category</label>
            <select id="analyzer-category" aria-describedby="analyzer-category-help" defaultValue="">
              <option value="">Auto-detect (planned)</option>
              {Object.entries(EXPLORE_CATEGORY_DISCOVERY).map(([id, { name }]) => (
                <option value={id} key={id}>{name.replace(' and ', ' & ')}</option>
              ))}
            </select>
            <p id="analyzer-category-help">Auto-detection will be available with future analysis integration.</p>
          </div>

          <div className="opportunity-analyzer-action">
            <button type="button" disabled aria-describedby="analyzer-action-help">
              <ScanSearch size={19} aria-hidden="true" />
              Analyze Opportunity
            </button>
            <p id="analyzer-action-help">AI-powered analysis requires backend integration.</p>
          </div>
        </section>

        <section className="opportunity-analyzer-features" aria-labelledby="analyzer-features-title">
          <h2 id="analyzer-features-title">What You Can Discover</h2>
          <p>Planned capabilities for future analysis.</p>
          <ul>
            {plannedFeatures.map(([Icon, title, detail]) => (
              <li key={title} className="opportunity-analyzer-card">
                <Icon size={22} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{detail}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="opportunity-analyzer-card opportunity-analyzer-history" aria-labelledby="analyzer-history-title">
          <h2 id="analyzer-history-title"><History size={22} aria-hidden="true" /> Recent Analyses</h2>
          <div className="opportunity-analyzer-empty">
            <h3>No analyses yet</h3>
            <p>Your analyzed opportunities will appear here.</p>
          </div>
        </section>
      </div>
    </OpportunityHubLayout>
  )
}
