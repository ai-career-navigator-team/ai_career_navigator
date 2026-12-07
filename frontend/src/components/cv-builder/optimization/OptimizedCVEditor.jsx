import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { sectionLabels } from './optimizationSuggestionsModel.js'
import CVPreview from '../create-cv/studio/preview/CVPreview'
import { getSavedDocument } from '../create-cv/studio/preview/savedDocument'

export default function OptimizedCVEditor({ original, optimized, onBack }) {
  const [history, setHistory] = useState({
    past: [], present: { ...optimized }, future: [],
  })
  const [showOriginal, setShowOriginal] = useState(false)
  const [title, setTitle] = useState('Sample Optimized CV')

  const sections = history.present

  function update(next) {
    setHistory(previous => ({
      past: [...previous.past, previous.present].slice(-100),
      present: next,
      future: [],
    }))
  }

  function undo() {
    setHistory(previous => previous.past.length ? {
      past: previous.past.slice(0, -1),
      present: previous.past.at(-1),
      future: [previous.present, ...previous.future],
    } : previous)
  }

  function redo() {
    setHistory(previous => previous.future.length ? {
      past: [...previous.past, previous.present],
      present: previous.future[0],
      future: previous.future.slice(1),
    } : previous)
  }

  const summary = Object.entries(sections)
    .filter(([, value]) => value.trim())
    .map(([id, value]) => `${sectionLabels[id] ?? id}\n${value}`)
    .join('\n\n')

  const { cvData, template } = getSavedDocument({
    title,
    data: {
      basicInformation: {
        firstName: 'Sample',
        lastName: 'Candidate',
        summary,
      },
      education: [],
      workExperience: [],
      skills: {
        technicalSkills: [],
        softSkills: [],
        languages: [],
      },
    },
  })

  return (
    <div className="optimize-cv optimize-review">
      <button type="button"
        className="cv-builder-back-button optimize-cv-back"
        onClick={() => {
          if (window.confirm('Return to review? Editor changes will be discarded.')) onBack()
        }}>
        <ArrowLeft size={18} /> Back to Review
      </button>

      <section className="optimize-cv-hero">
        <h1>Optimized CV Editor</h1>
        <p>Edit and preview your optimized working copy.</p>
        <p className="optimize-result-notice">
          Development sample only. The original CV remains unchanged.
          Exported documents contain demonstration content.
        </p>
      </section>

      <section className="optimize-cv-panel">
        <label className="optimize-settings-field">
          Document Title
          <input value={title} maxLength={100}
            onChange={event => setTitle(event.target.value)} />
        </label>

        <div className="optimize-cv-actions">
          <button type="button" disabled={!history.past.length}
            onClick={undo}>Undo</button>
          <button type="button" disabled={!history.future.length}
            onClick={redo}>Redo</button>
          <button type="button" onClick={() => {
            if (window.confirm('Restore the initial optimized content?')) {
              update({ ...optimized })
            }
          }}>Reset</button>
          <button type="button" aria-pressed={showOriginal}
            onClick={() => setShowOriginal(value => !value)}>
            {showOriginal ? 'Hide Original' : 'Show Original'}
          </button>
        </div>
      </section>

      <div className="optimize-comparison-columns">
        <section className="optimize-cv-panel">
          <h2>Edit Content</h2>
          {Object.entries(sections).map(([id, value]) => (
            <div key={id} className="optimize-comparison-content">
              <label className="optimize-settings-field">
                {sectionLabels[id] ?? id}
                <textarea rows={5} maxLength={10000} dir="auto"
                  value={value}
                  onChange={event => update({
                    ...sections, [id]: event.target.value,
                  })} />
              </label>
              {showOriginal && (
                <>
                  <h3>Original Content</h3>
                  <p dir="auto">{original[id] || 'No original content'}</p>
                </>
              )}
            </div>
          ))}
        </section>

        <section className="optimize-cv-panel">
          <h2 id="optimized-preview-title">Live CV Preview</h2>
          <CVPreview cvData={cvData} template={template}
            titleId="optimized-preview-title"
            exportTitle={title.trim() || 'Sample Optimized CV'} />
        </section>
      </div>

      <section className="optimize-cv-panel">
        <h2>Save & Export</h2>
        <p>Use the preview export menu to export the sample document.</p>
        <div className="optimize-cv-actions">
          <button type="button" disabled>Save to My CVs</button>
        </div>
        <p>Sample documents cannot be saved as personal CV records.</p>
      </section>
    </div>
  )
}
