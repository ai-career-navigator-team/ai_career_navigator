import { useId, useState } from 'react'
import { Brain, ChartNoAxesColumn, ChevronDown, Compass, Sparkles, Target } from 'lucide-react'

const dimensions = ['Realistic', 'Investigative', 'Artistic', 'Social', 'Enterprising', 'Conventional']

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

export default function CareerProfileSections({ sections }) {
  const { careerPersonality, riasecProfile, interestsAndStrengths, workPreferences, aiInsights } = sections ?? {}
  const preferences = [
    ['Environments', workPreferences?.environments], ['Values', workPreferences?.values],
    ['Collaboration', workPreferences?.collaboration], ['Motivations', workPreferences?.motivations]
  ].filter(([, entries]) => entries?.length)
  const hasPersonality = careerPersonality?.summary || [careerPersonality?.characteristics,
    careerPersonality?.behavioralTendencies, careerPersonality?.explanations].some(entries => entries?.length)
  const hasInsight = aiInsights?.summary || [aiInsights?.interpretations,
    aiInsights?.developmentSuggestions, aiInsights?.limitations].some(entries => entries?.length)

  return (
    <div className="career-profile-sections">
      <ProfileCard icon={Brain} title="Career Personality">
        {hasPersonality ? (
          <>
            {careerPersonality.summary && <p dir="auto">{careerPersonality.summary}</p>}
            <TextList entries={careerPersonality.characteristics} />
            <TextList entries={careerPersonality.behavioralTendencies} />
            <TextList entries={careerPersonality.explanations} />
          </>
        ) : <p>Career personality information is not available yet.</p>}
      </ProfileCard>
      <ProfileCard icon={ChartNoAxesColumn} title="RIASEC Profile">
        <dl className="career-profile-dimensions">
          {dimensions.map(label => {
            const score = riasecProfile?.scores?.[label.toLowerCase()]
            return <div key={label}><dt>{label}</dt><dd>{score ?? 'Unavailable'}</dd></div>
          })}
        </dl>
        {riasecProfile?.interpretation && <p dir="auto">{riasecProfile.interpretation}</p>}
      </ProfileCard>
      <ProfileCard icon={Target} title="Interests & Strengths">
        <div className="career-profile-groups">
          <Group title="Interests" entries={interestsAndStrengths?.interests} />
          <Group title="Strengths" entries={interestsAndStrengths?.strengths} />
        </div>
        <TextList entries={interestsAndStrengths?.explanations} />
      </ProfileCard>
      <ProfileCard icon={Compass} title="Work Preferences">
        {preferences.length > 0 && (
          <div className="career-profile-groups">
            {preferences.map(([title, entries]) => <Group key={title} title={title} entries={entries} />)}
          </div>
        )}
        <TextList entries={workPreferences?.explanations} />
        {!preferences.length && !workPreferences?.explanations?.length && <p>Work preferences are not available yet.</p>}
      </ProfileCard>
      <ProfileCard icon={Sparkles} title="AI Insights" insight>
        {hasInsight ? (
          <>
            {aiInsights.summary && <p dir="auto">{aiInsights.summary}</p>}
            <TextList entries={aiInsights.interpretations} />
            <TextList entries={aiInsights.developmentSuggestions} />
            <TextList entries={aiInsights.limitations} />
          </>
        ) : <p>AI insights are not available yet.</p>}
      </ProfileCard>
    </div>
  )
}
