import { useState } from 'react'
import { Link } from 'react-router-dom'
const questions = ['Which skills should I develop first?', 'How can I explore different career paths?', 'How can I turn my goals into an action plan?']
export default function CareerGuidanceAdvisor({ entries, demonstration }) {
  const [question, setQuestion] = useState('')
  const [status, setStatus] = useState('')
  function update(value) { setQuestion(value); setStatus('') }
  async function copy() {
    try { await navigator.clipboard.writeText(question.trim()); setStatus('Question copied.') }
    catch { setStatus('Copy unavailable. Please copy manually.') }
  }
  return <div className="guidance-extra">
    <ul className="career-guidance-entries">{entries.map(entry => <li key={entry.id}><strong dir="auto">{entry.title}</strong>{entry.description && <p dir="auto">{entry.description}</p>}</li>)}</ul>
    <h4>Suggested Questions</h4>
    {questions.map(item => <button type="button" key={item} onClick={() => update(item)}>{item}</button>)}
    <label>Your career question<textarea rows={4} maxLength={1000} value={question} onChange={e => update(e.target.value)} /></label>
    <button type="button" disabled={!question.trim()} onClick={copy}>Copy Question</button>
    <p role="status">{status}</p>
    {!demonstration && <Link to="/ai-assistant">Open AI Assistant</Link>}
    <p>{demonstration ? 'Development preview. No question is sent.' : 'Copy your question and continue in AI Assistant. Assessment data is not transferred automatically.'}</p>
  </div>
}
