import { BookOpen, ExternalLink } from 'lucide-react'
import { parseRoadmapResourceUrl } from '../../features/career-roadmap/models/roadmapResponse.js'

function ResourceCard({ resource }) {
  const url = parseRoadmapResourceUrl(resource.url)

  if (!url) {
    return null
  }

  return (
    <li className="generated-roadmap-resource-card">
      <strong>{resource.title}</strong>
      <span>{url.hostname}</span>
      <a
        href={url.href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open Resource: ${resource.title} on ${url.hostname} (external website, opens in a new tab)`}
      >
        Open Resource
        <ExternalLink size={14} aria-hidden="true" />
      </a>
    </li>
  )
}

export default function TaskLearningResources({ resources }) {
  const count = resources.length

  return (
    <section className="generated-roadmap-task-resources">
      <h6>
        <BookOpen size={16} aria-hidden="true" />
        Learning Resources
      </h6>
      <p>
        {count} {count === 1 ? 'resource' : 'resources'}
        {count > 0 && ' · External links open in a new tab'}
      </p>

      {count > 0 ? (
        <ul className="generated-roadmap-resource-list" role="list">
          {resources.map((resource, index) => (
            <ResourceCard key={`${index}-${resource.url}`} resource={resource} />
          ))}
        </ul>
      ) : (
        <div className="generated-roadmap-resource-card">
          <strong>No learning resources yet</strong>
          <span>No learning resources have been provided for this task.</span>
        </div>
      )}
    </section>
  )
}
