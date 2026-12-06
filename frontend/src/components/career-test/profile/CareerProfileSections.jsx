import { useId, useState } from 'react'
import { Brain, Building2, ChartNoAxesColumn, ChevronDown, Compass, Heart, Info, Sparkles, Star, Target, TrendingUp, Users, Zap } from 'lucide-react'

import CareerProfileRiasec from './CareerProfileRiasec'

function ProfileCard({ icon: Icon, title, children, insight = false }) {
  const id = useId()
  const [open, setOpen] = useState(true)

  return (
    <section className={`career-profile-card${insight ? ' career-profile-insight' : ''}`} aria-labelledby={`${id}-heading`}>
      <h2 id={`${id}-heading`}>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}>
          <Icon size={18} aria-hidden="true" />
          <span>{title}</span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </h2>
      <div id={id} className="career-profile-card-content" hidden={!open}>
        {children}
      </div>
    </section>
  )
}

function TextList({ entries }) {
  return entries?.length > 0 && (
    <ul>
      {entries.map((entry, index) => <li key={index} dir="auto">{entry}</li>)}
    </ul>
  )
}

function Group({ title, entries }) {
  return (
    <div>
      <h3>{title}</h3>
      {entries?.length ? <TextList entries={entries} /> : <p>Not available yet.</p>}
    </div>
  )
}

function CareerPersonality({ personality }) {
  const { summary, characteristics, behavioralTendencies, explanations } = personality ?? {}
  if (!summary && ![characteristics, behavioralTendencies, explanations].some(entries => entries?.length)) {
    return <p>Career personality information is not available yet.</p>
  }

  return (
    <div className="career-profile-personality">
      <div>
        <h3>Personality Summary</h3>
        {summary ? <p dir="auto">{summary}</p> : <p>A personality summary is not available yet.</p>}
      </div>
      <div className="career-profile-groups">
        <Group title="Key Characteristics" entries={characteristics} />
        <Group title="Behavioral Tendencies" entries={behavioralTendencies} />
      </div>
      <Group title="Personality Explanation" entries={explanations} />
      <p className="career-profile-personality-notice">
        <strong>Assessment interpretation.</strong> This section reflects an interpretation of your assessment responses.
        Use it as a starting point for career exploration.
      </p>
    </div>
  )
}

function ProfileTextPanel({ icon: Icon, title, entries, variant, unavailable, empty, paragraphs = false, children }) {
  return (
    <div className={`career-profile-interest-panel career-profile-interest-panel--${variant}`}>
      <h3><Icon size={16} aria-hidden="true" />{title}</h3>
      {entries?.length ? (paragraphs
        ? entries.map((entry, index) => <p dir="auto" key={index}>{entry}</p>)
        : <TextList entries={entries} />)
        : <p>{entries === undefined ? unavailable : empty}</p>}
      {children}
    </div>
  )
}

function InterestsAndStrengths({ content }) {
  return (
    <div className="career-profile-interests">
      <p>Explore the interests and personal strengths identified in this assessment.</p>
      {content && Object.keys(content).length > 0 ? (
        <>
          <div className="career-profile-groups">
            <ProfileTextPanel icon={Heart} title="Professional Interests" variant="interests"
              entries={content.interests} unavailable="Professional interests are unavailable."
              empty="No professional interests were identified." />
            <ProfileTextPanel icon={Star} title="Personal Strengths" variant="strengths"
              entries={content.strengths} unavailable="Personal strengths are unavailable."
              empty="No personal strengths were identified." />
          </div>
          <ProfileTextPanel icon={Sparkles} title="Interests & Strengths Explanation" variant="explanation"
            entries={content.explanations} unavailable="An explanation is unavailable."
            empty="No explanations were provided." paragraphs />
        </>
      ) : <p>Interests and strengths are not available yet.</p>}
      <p className="career-profile-interests-note">
        Identified strengths reflect assessment responses and AI interpretation. Professional proficiency requires independent verification.
      </p>
    </div>
  )
}

function WorkPreferences({ content }) {
  return (
    <div className="career-profile-work-preferences">
      {content && Object.keys(content).length > 0 ? (
        <div className="career-profile-groups">
          <ProfileTextPanel icon={Building2} title="Work Environment" variant="interests"
            entries={content.environments} unavailable="Work environment preferences are unavailable."
            empty="No work environment preferences were reported." />
          <ProfileTextPanel icon={Heart} title="Work Values" variant="strengths"
            entries={content.values} unavailable="Work values are unavailable."
            empty="No work values were reported." />
          <ProfileTextPanel icon={Users} title="Collaboration" variant="interests"
            entries={content.collaboration} unavailable="Collaboration preferences are unavailable."
            empty="No collaboration preferences were reported." />
          <ProfileTextPanel icon={Zap} title="Motivations" variant="strengths"
            entries={content.motivations} unavailable="Motivations are unavailable."
            empty="No motivations were reported." />
        </div>
      ) : <p>Work preferences are not available yet.</p>}
      <div className="career-profile-interest-panel career-profile-interest-panel--explanation">
        <h3><Sparkles size={16} aria-hidden="true" />Work Preferences Explanation</h3>
        <p>Use the preferences reported by this assessment to compare work settings, team practices, and what matters to you in a role.</p>
      </div>
    </div>
  )
}

function AiInsights({ content }) {
  const { summary, interpretations, developmentSuggestions, limitations } = content ?? {}
  const hasFields = content && Object.keys(content).length > 0

  return (
    <div className="career-profile-ai-insights">
      <p>Understand your potential and opportunities for growth.</p>
      {hasFields ? (
        <>
          <ProfileTextPanel icon={Sparkles} title="AI Profile Summary" variant="explanation"
            entries={summary?.split(/\r?\n(?:[^\S\r\n]*\r?\n)+/)} unavailable="An AI profile summary is unavailable." paragraphs />
          <ProfileTextPanel icon={Brain} title="AI Interpretations" variant="interpretations"
            entries={interpretations} unavailable="AI interpretations are unavailable."
            empty="No AI interpretations were provided." />
          <ProfileTextPanel icon={TrendingUp} title="Development Suggestions" variant="strengths"
            entries={developmentSuggestions} unavailable="Development suggestions are unavailable."
            empty="No development suggestions were provided." />
        </>
      ) : <p>AI insights are not available yet.</p>}
      <ProfileTextPanel icon={Info} title="Assessment Limitations" variant="limitations"
        entries={limitations} unavailable="Assessment-specific limitations are unavailable."
        empty="No assessment-specific limitations were provided.">
        <p className="career-profile-ai-guidance">
          <strong>General guidance.</strong> AI insights reflect your assessment responses. Treat them as starting points
          for exploration. Definitive conclusions and verification of professional competencies require independent evidence.
        </p>
      </ProfileTextPanel>
    </div>
  )
}

export default function CareerProfileSections({ sections, riasec }) {
  const { careerPersonality, interestsAndStrengths, workPreferences, aiInsights } = sections ?? {}

  return (
    <div className="career-profile-sections">
      <ProfileCard icon={Brain} title="Career Personality">
        <CareerPersonality personality={careerPersonality} />
      </ProfileCard>
      <ProfileCard icon={ChartNoAxesColumn} title="RIASEC Profile">
        <CareerProfileRiasec profile={riasec} />
      </ProfileCard>
      <ProfileCard icon={Target} title="Interests & Strengths">
        <InterestsAndStrengths content={interestsAndStrengths} />
      </ProfileCard>
      <ProfileCard icon={Compass} title="Work Preferences">
        <WorkPreferences content={workPreferences} />
      </ProfileCard>
      <ProfileCard icon={Sparkles} title="AI Insights" insight>
        <AiInsights content={aiInsights} />
      </ProfileCard>
    </div>
  )
}
