import { analysisStages, validProgress } from '../analysisReducer'

export default function AnalysisProgressBar({ completed, progress, stage, stageBased }) {
  const numeric = completed ? 100 : validProgress(progress)
  const count = stageBased ? stage : null
  const text = completed ? 'Complete' : count !== null ? `${count} of ${analysisStages.length} stages completed`
    : numeric === null ? 'In progress' : `${numeric}%`

  return (
    <div className="analyze-cv-progress-bar">
      <progress aria-label="Analysis progress" aria-valuetext={text}
        max={count === null || completed ? 100 : analysisStages.length} value={numeric ?? count ?? undefined} />
      <span>{text}</span>
    </div>
  )
}
