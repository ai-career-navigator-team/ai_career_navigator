import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import CVBuilderHeader from '../CVBuilderHeader'
import OptimizationResults from './OptimizationResults'
import OptimizationSuggestions from './OptimizationSuggestions.jsx'
import OptimizationComparison from './OptimizationComparison.jsx'
import OptimizationReview from './OptimizationReview.jsx'

const context = {
  workspaceId: 'optimization-preview-workspace',
  sourceId: 'optimization-preview-cv',
  operationId: 'optimization-preview-operation',
  sectionIds: [
    'summary',
    'experience',
    'education',
    'technical',
    'projects',
  ],
  allowDemo: true,
}

const metadata = {
  name: 'Sample Professional CV',
  goal: 'General CV Optimization',
  level: 'Balanced',
  industry: 'Technology & IT',
  market: 'International',
  language: 'English',
  date: 'Development sample',
}

const categories = [
  ['ats', 60, 85],
  ['content', 70, 90],
  ['writing', 65, 85],
  ['grammar', 80, 95],
  ['clarity', 60, 85],
  ['skills', 70, 90],
  ['achievements', 50, 75],
  ['structure', 75, 90],
  ['relevance', 65, 85],
  ['international', 55, 80],
].map(([id, original, projected]) => ({
  id,
  original,
  projected,
}))

const sections = [
  {
    id: 'summary',
    original: 60,
    projected: 85,
    status: 'needs_improvement',
    summary: 'Improve clarity and professional focus.',
  },
  {
    id: 'experience',
    original: 65,
    projected: 85,
    status: 'needs_improvement',
    summary: 'Present existing responsibilities more clearly.',
  },
  {
    id: 'education',
    original: 85,
    projected: 85,
    status: 'no_changes',
    summary: 'Education information is clearly organized.',
  },
  {
    id: 'technical',
    original: 70,
    projected: 90,
    status: 'needs_improvement',
    summary: 'Group existing skills into relevant categories.',
  },
  {
    id: 'projects',
    original: 60,
    projected: 80,
    status: 'needs_improvement',
    summary: 'Clarify project contributions and outcomes.',
  },
]

const findings = [
  {
    id: 'strength-1',
    type: 'strength',
    sectionId: 'education',
    title: 'Clear educational background',
    description: 'The sample education section is well organized.',
    evidence: 'Synthetic sample: degree and institution are clearly identified.',
  },
  {
    id: 'strength-2',
    type: 'strength',
    sectionId: 'technical',
    title: 'Relevant technical skills',
    description: 'The sample includes relevant technical competencies.',
    evidence: 'Synthetic sample: existing technical skills are listed.',
  },
  {
    id: 'improvement-1',
    suggestion: {"categoryId": "clarity", "original": "Motivated student interested in technology and AI.", "suggested": "Motivated student with a strong interest in artificial intelligence and technology.", "explanation": "Clarifies the professional focus without adding qualifications.", "expectedBenefit": "Clearer professional presentation."},
    type: 'improvement',
    sectionId: 'summary',
    title: 'Improve professional summary',
    description: 'Use concise wording and clarify the professional focus.',
    evidence: 'Synthetic sample: the summary contains repetitive wording.',
    priority: 'high',
  },
  {
    id: 'improvement-2',
    suggestion: {"categoryId": "writing", "original": "Responsible for organizing team tasks.", "suggested": "Organized team tasks and responsibilities.", "explanation": "Uses concise, action-oriented wording.", "expectedBenefit": "More direct presentation of existing responsibilities."},
    type: 'improvement',
    sectionId: 'experience',
    title: 'Strengthen achievements and impact',
    description: 'Describe supported achievements without inventing metrics.',
    evidence: 'Synthetic sample: responsibilities are listed without outcomes.',
    priority: 'high',
  },
  {
    id: 'improvement-3',
    suggestion: {"categoryId": "skills", "original": "Python, HTML, CSS, JavaScript", "suggested": "Programming: Python, JavaScript. Web technologies: HTML, CSS.", "explanation": "Groups the same skills into understandable categories.", "expectedBenefit": "Improved skills readability."},
    type: 'improvement',
    sectionId: 'technical',
    title: 'Improve skills organization',
    description: 'Group existing technical skills by category.',
    evidence: 'Synthetic sample: technical skills appear in a single list.',
    priority: 'medium',
  },
  {
    id: 'improvement-4',
    suggestion: {"categoryId": "content", "original": "Worked on a website project.", "suggested": "Contributed to a website development project.", "explanation": "Clarifies the existing contribution without inventing outcomes.", "expectedBenefit": "More precise project description."},
    type: 'improvement',
    sectionId: 'projects',
    title: 'Clarify project descriptions',
    description: 'Improve readability and explain existing contributions.',
    evidence: 'Synthetic sample: project descriptions are inconsistent.',
    priority: 'low',
  },
]

const result = {
  schemaVersion: 1,
  workspaceId: context.workspaceId,
  sourceId: context.sourceId,
  operationId: context.operationId,
  status: 'completed',
  provenance: 'demo',
  overall: {
    original: 65,
    projected: 85,
  },
  categories,
  sections,
  findings,
  summary:
    'This illustrative result demonstrates how existing CV content could be improved through clearer writing, organization and presentation.',
}

function getScenario(name) {
  if (name === 'partial') {
    return {
      state: 'success',
      result: {
        ...result,
        status: 'partial',
        overall: {
          original: 65,
          projected: null,
        },
        categories: categories.slice(0, 5),
        sections: sections.map(section =>
          section.id === 'projects'
            ? {
                id: 'projects',
                original: null,
                projected: null,
                status: 'unavailable',
              }
            : section
        ),
        findings: findings.filter(
          item => item.sectionId !== 'projects'
        ),
      },
    }
  }

  if (name === 'invalid') {
    return {
      state: 'success',
      result: {
        ...result,
        overall: {
          original: 150,
          projected: 85,
        },
      },
    }
  }

  if (['loading', 'empty', 'error', 'unavailable'].includes(name)) {
    return {
      state: name,
      result: null,
    }
  }

  return {
    state: 'success',
    result,
  }
}

export default function OptimizationResultsPreview() {
  const navigate = useNavigate()
  const location = useLocation()

  const [notificationsOpen, setNotificationsOpen] =
    useState(false)

  const scenarioName =
    new URLSearchParams(location.search).get('scenario')

  const scenario = getScenario(scenarioName)

  const currentView =
    new URLSearchParams(location.search).get('view')

  const showSuggestions = currentView === 'suggestions'
  const showComparison = currentView === 'comparison'
  const showReview = currentView === 'review'

  function openView(view) {
    const params = new URLSearchParams(location.search)
    if (['suggestions', 'comparison', 'review'].includes(view)) {
      params.set('view', view)
    } else {
      params.delete('view')
    }

    navigate({
      pathname: location.pathname,
      search: params.toString(),
    }, { replace: true })
  }


  function exitPreview() {
    navigate('/resume', { replace: true })
  }

  return (
    <div className="cv-builder-page">
      <CVBuilderHeader
        isHome={false}
        notificationsOpen={notificationsOpen}
        onNotificationsOpenChange={setNotificationsOpen}
      />

      <main className="cv-builder-workspace">
        <div className="optimize-cv-panel">
          <strong>Development Preview</strong>
          <p>
            Synthetic results only. No personal CV data
            is used, modified or saved.
          </p>

          <label className="optimize-settings-field">
            Preview scenario

            <select
              value={scenarioName || 'complete'}
              onChange={event => {
                const params = new URLSearchParams(location.search)
                params.set('scenario', event.target.value)

                navigate({
                  pathname: location.pathname,
                  search: params.toString(),
                }, { replace: true })
              }}
            >
              <option value="complete">Complete Results</option>
              <option value="partial">Partial Results</option>
              <option value="loading">Loading</option>
              <option value="empty">Empty Results</option>
              <option value="invalid">Invalid Results</option>
              <option value="error">Error</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </label>
        </div>

        {showReview ? (
          <OptimizationReview
            key={scenarioName || 'complete'}
            result={scenario.result}
            context={context}
            source={{
              workspaceId: context.workspaceId,
              sourceId: context.sourceId,
              operationId: context.operationId,
              sections: {
                summary: 'Motivated student interested in technology and AI.',
                experience: 'Responsible for organizing team tasks.',
                education: 'Sample degree and institution.',
                technical: 'Python, HTML, CSS, JavaScript',
                projects: 'Worked on a website project.',
              },
            }}
            onBack={() => openView('comparison')}
          />
        ) : showComparison ? (
          <OptimizationComparison
            key={scenarioName || 'complete'}
            result={scenario.result}
            context={context}
            onBack={() => openView('results')}
            onSuggestions={() => openView('suggestions')}
            onReview={() => openView('review')}
          />
        ) : showSuggestions ? (
          <OptimizationSuggestions
            key={scenarioName || 'complete'}
            result={scenario.result}
            context={context}
            onBack={() => openView('results')}
            onCompare={() => openView('comparison')}
            onReview={() => openView('review')}
          />
        ) : (
          <OptimizationResults
            result={scenario.result}
            state={scenario.state}
            context={context}
            metadata={metadata}
            onBack={exitPreview}
            onViewSuggestions={() => openView('suggestions')}
            onCompare={() => openView('comparison')}
            onReview={() => openView('review')}
          />
        )}
      </main>
    </div>
  )
}
