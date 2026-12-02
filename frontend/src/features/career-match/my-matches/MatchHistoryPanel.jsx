import { History } from 'lucide-react'

function MatchHistoryPanel() {
  return (
    <section className="my-matches-history" aria-labelledby="match-history-title">
      <header className="my-matches-history__intro">
        <h2 id="match-history-title">Match History</h2>
        <p>Review and manage your previous career matches.</p>
      </header>

      <div className="my-matches-history__empty" role="status">
        <span className="my-matches-history__icon" aria-hidden="true">
          <History size={27} strokeWidth={1.8} />
        </span>
        <h3>No match history yet.</h3>
        <p>Your previous career matches will appear here.</p>
      </div>
    </section>
  )
}

export default MatchHistoryPanel
