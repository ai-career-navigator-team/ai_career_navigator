import { useUser } from '../context/UserContext'
import { isCVWorkspaceActive } from '../services/cvWorkspace'
import CareerSelector from '../components/shared/CareerSelector'
import { useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Clock3,
  GraduationCap,
  Plus,
  Save,
  Target,
  Trash2
} from 'lucide-react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { createRoadmapRequest } from '../features/career-roadmap/models/roadmapRequest.js'
import RoadmapArtwork from '../components/career-roadmap/RoadmapArtwork'
import CareerRoadmapHeader from '../components/career-roadmap/CareerRoadmapHeader'
import '../styles/career-path-setup.css'

const DRAFT_KEY = 'career-roadmap-career-growth-draft'


const educationLevels = [
  'High school',
  'Some college',
  'Associate degree',
  "Bachelor's degree",
  "Master's degree",
  'Doctoral degree',
  'Trade or professional certification',
  'Prefer not to say'
]

const experienceLevels = [
  'No professional experience',
  'Less than 2 years',
  '2–5 years',
  '6–10 years',
  'More than 10 years'
]

const careerLevels = ['Entry level', 'Mid level', 'Senior level', 'Lead / Principal', 'Executive']
const completionTimelines = ['3 months', '6 months', '9 months', '12 months', '18 months', 'Flexible']
const learningPreferences = [
  'Video courses',
  'Reading and guides',
  'Hands-on projects',
  'Mentorship',
  'Group learning',
  'Structured courses'
]

const emptyForm = {
  currentCareer: '',
  currentPosition: '',
  skillsToDevelop: '',
  careerGoals: '',
  growthAreas: '',
  targetPosition: '',
  education: '',
  experience: '',
  skills: [],
  targetLevel: '',
  timeline: '',
  studyHours: '',
  preferences: [],
  personalGoals: ''
}

function readDraft(workspaceId) {
  if (!isCVWorkspaceActive(workspaceId)) return null
  try {
    const savedDraft = window.localStorage.getItem(DRAFT_KEY + ':' + workspaceId)
    if (!savedDraft) return null

    const parsedDraft = JSON.parse(savedDraft)
    if (!parsedDraft || typeof parsedDraft !== 'object') return null

    return {
      ...emptyForm,
      ...parsedDraft,
      skills: Array.isArray(parsedDraft.skills) ? parsedDraft.skills : [],
      preferences: Array.isArray(parsedDraft.preferences)
        ? parsedDraft.preferences
        : []
    }
  } catch {
    return null
  }
}

export default function CareerGrowthSetup() {
  const { cvWorkspace } = useUser()
  if (!isCVWorkspaceActive(cvWorkspace)) {
    return <p role="alert">Workspace unavailable.</p>
  }
  return <CareerGrowthSetupWorkspace key={cvWorkspace} workspaceId={cvWorkspace} />
}

function CareerGrowthSetupWorkspace({ workspaceId }) {
  const navigate = useNavigate()
  const { state } = useLocation()

  const [form, setForm] = useState(() => {
    if (
      state?.roadmapType === 'career-growth' &&
      state?.form &&
      typeof state.form === 'object'
    ) {
      return { ...emptyForm, ...state.form }
    }

    return emptyForm
  })
  const [skillInput, setSkillInput] = useState('')
  const [draftAvailable, setDraftAvailable] = useState(() => readDraft(workspaceId) !== null)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('status')
  const [preferencesError, setPreferencesError] = useState('')
  const preferenceRef = useRef(null)

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    setMessage('')
  }

  function addSkill(event) {
    event.preventDefault()
    const skill = skillInput.trim()
    if (!skill) return

    setForm((current) => ({
      ...current,
      skills: current.skills.some((item) => item.toLowerCase() === skill.toLowerCase())
        ? current.skills
        : [...current.skills, skill]
    }))
    setSkillInput('')
  }

  function removeSkill(skillToRemove) {
    setForm((current) => ({
      ...current,
      skills: current.skills.filter((skill) => skill !== skillToRemove)
    }))
  }

  function togglePreference(preference) {
    setForm((current) => ({
      ...current,
      preferences: current.preferences.includes(preference)
        ? current.preferences.filter((item) => item !== preference)
        : [...current.preferences, preference]
    }))
    setPreferencesError('')
    setMessage('')
  }

  function saveDraft() {
    try {
      if (!isCVWorkspaceActive(workspaceId)) throw new Error('Inactive workspace')
      window.localStorage.setItem(DRAFT_KEY + ':' + workspaceId, JSON.stringify(form))
      setDraftAvailable(true)
      setMessage('Your Career Growth draft has been saved in this browser.')
      setMessageType('status')
    } catch {
      setMessage('Could not save your draft in this browser. Check local storage settings and try again.')
      setMessageType('error')
    }
  }

  function restoreDraft() {
    const draft = readDraft(workspaceId)
    if (!draft) {
      setDraftAvailable(false)
      setMessage('No saved Career Growth draft was found in this browser.')
      setMessageType('error')
      return
    }

    setForm(draft)
    setSkillInput('')
    setPreferencesError('')
    setMessage('Your saved Career Growth draft has been restored.')
    setMessageType('status')
  }

  function continueSetup(event) {
    event.preventDefault()
    if (!event.currentTarget.reportValidity()) return

    if (form.preferences.length === 0) {
      setPreferencesError('Choose at least one learning preference.')
      preferenceRef.current?.focus()
      return
    }

    setPreferencesError('')
    const request = createRoadmapRequest('career-growth', form)

    if (!request.success) {
      setMessage(Object.values(request.errors).join(' '))
      setMessageType('error')
      return
    }

    setMessage('')

    navigate('/roadmap/generator/generating', {
      state: {
        roadmapType: 'career-growth',
        form: request.data.setup
      }
    })
  }

  const summaryItems = [
    ['Current career', form.currentCareer],
    ['Current position', form.currentPosition],
    ['Target position', form.targetPosition],
    ['Skills to develop', form.skillsToDevelop],
    ['Career growth goals', form.careerGoals],
    ['Growth areas', form.growthAreas],
    ['Education', form.education],
    ['Experience', form.experience],
    ['Career level', form.targetLevel],
    ['Timeline', form.timeline],
    ['Study time', form.studyHours ? `${form.studyHours} hours / week` : ''],
    ['Learning style', form.preferences.join(', ')],
    ['Current skills', form.skills.join(', ')]
  ]

  return (
    <div className="career-path-setup-page">
      <CareerRoadmapHeader />

      <main className="career-path-setup-main">
        <div className="career-path-setup-layout">
          <div className="career-path-setup-artwork" aria-hidden="true">
            <RoadmapArtwork />
          </div>

          <section className="career-path-setup-content" aria-labelledby="career-path-setup-title">
            <div className="career-path-setup-navigation">
              <Link className="career-roadmap-generator-back" to="/roadmap/generator">
                <ArrowLeft size={17} strokeWidth={2} aria-hidden="true" />
                <span>Back</span>
              </Link>
              <nav aria-label="Breadcrumb">
                <ol className="career-roadmap-generator-breadcrumb">
                  <li><Link to="/roadmap">Career Roadmap</Link></li>
                  <li><Link to="/roadmap/generator">AI Roadmap Generator</Link></li>
                  <li aria-current="page">Career Growth</li>
                </ol>
              </nav>
            </div>

            <header className="career-path-setup-intro">
              <span className="career-path-setup-eyebrow">ROADMAP SETUP · 3 OF 4</span>
              <h1 id="career-path-setup-title">Plan your Career Growth</h1>
              <p>Advance your career, strengthen your skills and unlock new opportunities.</p>
            </header>

            <div className="career-path-setup-workspace">
              <form className="career-path-setup-form" onSubmit={continueSetup}>
                <div className="career-path-field">
                  <label htmlFor="currentCareer">
                    Current career <span aria-hidden="true">*</span>
                  </label>
                  <CareerSelector
                    id="currentCareer"
                    name="currentCareer"
                    value={form.currentCareer}
                    onChange={updateField}
                    placeholder="Enter your current profession"
                    required
                  />
                </div>

                <div className="career-path-field">
                  <label htmlFor="currentPosition">
                    Current position <span aria-hidden="true">*</span>
                  </label>
                  <CareerSelector
                    id="currentPosition"
                    name="currentPosition"
                    value={form.currentPosition}
                    onChange={updateField}
                    placeholder="Search or enter your current position"
                    required
                  />
                </div>

                <div className="career-path-field">
                  <label htmlFor="targetPosition">Target position <span aria-hidden="true">*</span></label>
                  <CareerSelector
                    id="targetPosition"
                    name="targetPosition"
                    value={form.targetPosition}
                    onChange={updateField}
                    placeholder="Search or enter your desired position"
                    required
                  />
                </div>

                <div className="career-path-field-grid">
                  <div className="career-path-field">
                    <label htmlFor="education">Current education <span aria-hidden="true">*</span></label>
                    <select id="education" name="education" value={form.education} onChange={updateField} required>
                      <option value="">Select education</option>
                      {educationLevels.map((level) => <option key={level}>{level}</option>)}
                    </select>
                  </div>
                  <div className="career-path-field">
                    <label htmlFor="experience">Experience level <span aria-hidden="true">*</span></label>
                    <select id="experience" name="experience" value={form.experience} onChange={updateField} required>
                      <option value="">Select experience</option>
                      {experienceLevels.map((level) => <option key={level}>{level}</option>)}
                    </select>
                  </div>
                </div>

                <div className="career-path-field">
                  <label htmlFor="skillInput">Current skills <span className="career-path-optional">Optional</span></label>
                  <div className="career-path-skill-entry">
                    <input
                      id="skillInput"
                      type="text"
                      value={skillInput}
                      onChange={(event) => setSkillInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') addSkill(event)
                      }}
                      placeholder="Add a skill, e.g. Python"
                    />
                    <button type="button" onClick={addSkill} aria-label="Add skill">
                      <Plus size={19} aria-hidden="true" />
                    </button>
                  </div>
                  {form.skills.length > 0 && (
                    <ul className="career-path-skill-list" aria-label="Added skills">
                      {form.skills.map((skill) => (
                        <li key={skill}>
                          <span>{skill}</span>
                          <button type="button" onClick={() => removeSkill(skill)} aria-label={`Remove ${skill}`}>
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="career-path-field-grid">
                  <div className="career-path-field">
                    <label htmlFor="targetLevel">Target career level <span aria-hidden="true">*</span></label>
                    <select id="targetLevel" name="targetLevel" value={form.targetLevel} onChange={updateField} required>
                      <option value="">Select target level</option>
                      {careerLevels.map((level) => <option key={level}>{level}</option>)}
                    </select>
                  </div>
                  <div className="career-path-field">
                    <label htmlFor="timeline">Growth timeline <span aria-hidden="true">*</span></label>
                    <select id="timeline" name="timeline" value={form.timeline} onChange={updateField} required>
                      <option value="">Select timeline</option>
                      {completionTimelines.map((timeline) => <option key={timeline}>{timeline}</option>)}
                    </select>
                  </div>
                </div>

                <div className="career-path-field">
                  <label htmlFor="studyHours">Available study hours per week <span aria-hidden="true">*</span></label>
                  <div className="career-path-hours-control">
                    <Clock3 size={18} aria-hidden="true" />
                    <input
                      id="studyHours"
                      name="studyHours"
                      type="number"
                      min="1"
                      max="80"
                      step="1"
                      value={form.studyHours}
                      onChange={updateField}
                      placeholder="e.g. 8"
                      required
                    />
                    <span>hours / week</span>
                  </div>
                </div>

                <fieldset
                  className="career-path-preferences"
                  aria-invalid={Boolean(preferencesError)}
                  aria-describedby={preferencesError ? 'learning-preferences-error' : undefined}
                >
                  <legend>Learning preferences <span aria-hidden="true">*</span></legend>
                  <div className="career-path-preference-options" ref={preferenceRef} tabIndex={-1}>
                    {learningPreferences.map((preference) => (
                      <label key={preference} className={form.preferences.includes(preference) ? 'is-checked' : ''}>
                        <input
                          type="checkbox"
                          checked={form.preferences.includes(preference)}
                          onChange={() => togglePreference(preference)}
                        />
                        <span className="career-path-custom-checkbox" aria-hidden="true">
                          {form.preferences.includes(preference) && <Check size={13} />}
                        </span>
                        <span>{preference}</span>
                      </label>
                    ))}
                  </div>
                  {preferencesError && (
                    <p className="career-path-field-error" id="learning-preferences-error" role="alert">
                      {preferencesError}
                    </p>
                  )}
                </fieldset>

                <div className="career-path-field">
                  <label htmlFor="personalGoals">Additional personal goals <span className="career-path-optional">Optional</span></label>
                  <textarea
                    id="personalGoals"
                    name="personalGoals"
                    rows="3"
                    value={form.personalGoals}
                    onChange={updateField}
                    placeholder="Share any goals, constraints, or milestones you have in mind."
                  />
                </div>


                <div className="career-path-field">
                  <label htmlFor="skillsToDevelop">
                    Skills to develop
                    <span className="career-path-optional">Optional</span>
                  </label>
                  <textarea
                    id="skillsToDevelop"
                    name="skillsToDevelop"
                    rows="3"
                    value={form.skillsToDevelop}
                    onChange={updateField}
                    placeholder="Which skills do you want to develop?"
                  />
                </div>

                <div className="career-path-field">
                  <label htmlFor="careerGoals">
                    Career growth goals
                    <span className="career-path-optional">Optional</span>
                  </label>
                  <textarea
                    id="careerGoals"
                    name="careerGoals"
                    rows="3"
                    value={form.careerGoals}
                    onChange={updateField}
                    placeholder="What do you want to achieve in your current career?"
                  />
                </div>

                <div className="career-path-field">
                  <label htmlFor="growthAreas">
                    Growth areas
                    <span className="career-path-optional">Optional</span>
                  </label>
                  <textarea
                    id="growthAreas"
                    name="growthAreas"
                    rows="3"
                    value={form.growthAreas}
                    onChange={updateField}
                    placeholder="Leadership, management, technical expertise or other areas"
                  />
                </div>

                <div className="career-path-actions">
                  <Link className="career-path-secondary-button" to="/roadmap/generator">
                    <ArrowLeft size={16} aria-hidden="true" />
                    Back
                  </Link>
                  <div className="career-path-action-group">
                    <button className="career-path-secondary-button" type="button" onClick={restoreDraft} disabled={!draftAvailable}>
                      Restore draft
                    </button>
                    <button className="career-path-secondary-button career-path-save-button" type="button" onClick={saveDraft}>
                      <Save size={16} aria-hidden="true" />
                      Save draft
                    </button>
                    <button className="career-path-primary-button" type="submit">
                      Continue
                      <ArrowRight size={17} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {message && (
                  <p className={`career-path-feedback is-${messageType}`} role={messageType === 'error' ? 'alert' : 'status'}>
                    {message}
                  </p>
                )}
              </form>

              <aside className="career-path-summary" aria-labelledby="career-path-summary-title">
                <div className="career-path-summary-heading">
                  <Target size={19} aria-hidden="true" />
                  <h2 id="career-path-summary-title">Your roadmap setup</h2>
                </div>
                <p className="career-path-summary-intro">Your choices update here as you go.</p>
                <dl>
                  {summaryItems.map(([label, value]) => (
                    <div key={label} className={value ? 'has-value' : ''}>
                      <dt>{label}</dt>
                      <dd>{value || 'Not set'}</dd>
                    </div>
                  ))}
                </dl>
                {form.personalGoals && (
                  <div className="career-path-summary-goals">
                    <BookOpen size={16} aria-hidden="true" />
                    <span>{form.personalGoals}</span>
                  </div>
                )}
                <p className="career-path-summary-note">
                  <GraduationCap size={17} aria-hidden="true" />
                  Drafts are stored in this browser only when you choose Save draft.
                </p>
              </aside>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
