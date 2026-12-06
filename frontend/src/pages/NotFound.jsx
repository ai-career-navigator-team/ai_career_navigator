import { Link } from 'react-router-dom'
import './NotFound.css'

export default function NotFound() {
  return (
    <main className="ai-not-found">
      <p className="ai-not-found-code">404</p>
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist or has been moved.</p>
      <nav aria-label="Recovery navigation">
        <Link to="/">Back to Home</Link>
        <Link to="/dashboard">Go to Dashboard</Link>
      </nav>
    </main>
  )
}
