import { ChevronRight, Home } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function AssessmentBreadcrumb({ currentPage }) {
  return (
    <nav className="career-test-breadcrumb" aria-label="Breadcrumb">
      <ol>
        <li>
          <Link to="/dashboard" aria-label="Dashboard">
            <Home size={16} aria-hidden="true" />
          </Link>
        </li>
        <li>
          <ChevronRight size={14} aria-hidden="true" />
          <Link to="/career-test">AI Career Test</Link>
        </li>
        <li>
          <ChevronRight size={14} aria-hidden="true" />
          {currentPage
            ? <Link to=".">Assessment</Link>
            : <span aria-current="page">Assessment</span>}
        </li>
        {currentPage && (
          <li>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">{currentPage}</span>
          </li>
        )}
      </ol>
    </nav>
  )
}
