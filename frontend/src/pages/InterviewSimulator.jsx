import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { RequestState } from '../components/career-demo/DemoPanel'
import useDemoResource from '../components/career-demo/useDemoResource'
import { careerText } from '../lib/careers'
import { useLocale } from '../lib/locale'
import { useSession } from '../session/session'

import { ArrowRight, BriefcaseBusiness, CodeXml, MessagesSquare, SlidersHorizontal } from 'lucide-react'
import InterviewHeader from '../components/interview-simulator/InterviewHeader'
import InterviewHero from '../components/interview-simulator/InterviewHero'
import InterviewHistoryList from '../components/interview-simulator/InterviewHistoryList'
import { interviewEndpoint as endpoint, interviewHome as route, resultsUrl, sessionUrl } from '../services/interviewRoutes'
import mascot from '../assets/mascot.png'
import '../styles/interview-simulator.css'
import '../styles/interview-history.css'
import '../styles/interview-setup.css'
import '../styles/interview-session.css'
import '../styles/interview-results.css'

const modes = [
  [CodeXml, 'blue', 'Technical Interview', '技术面试'],
  [MessagesSquare, 'purple', 'Behavioral Interview', '行为面试'],
  [BriefcaseBusiness, 'cyan', 'General Interview', '通用面试'],
  [SlidersHorizontal, 'violet', 'Custom Interview', '自定义面试']
]

function InterviewHome() {
  const { t } = useLocale()
  return <main className="interview-main">
    <InterviewHero />
    <section className="interview-section" aria-labelledby="interview-types">
      <h2 id="interview-types">{t('Choose an Interview Type', '选择面试类型')}</h2>
      <ul className="interview-type-grid">
        {modes.map(([Icon, color, name, zh]) => {
          const available = color === 'cyan'
          const content = <>
            <span className="interview-type-icon"><Icon size={23} aria-hidden="true" /></span>
            <span className="interview-type-title">{t(name, zh)}</span>
            <span className="interview-type-description">{available
              ? t('Practice questions and follow-ups for your chosen profession.', '练习所选职业的面试问题和追问。')
              : t('This mode is unavailable with the current interview service.', '当前面试服务暂不支持此模式。')}</span>
            {available && <ArrowRight className="interview-type-arrow" size={19} aria-hidden="true" />}
          </>
          return <li key={name}>{available
            ? <Link to={route + '/general'} className="interview-type-card" data-color={color}>{content}</Link>
            : <div className="interview-type-card" data-color={color} aria-disabled="true">{content}</div>}</li>
        })}
      </ul>
    </section>
    <InterviewHistoryList recent />
  </main>
}

function InterviewSetup() {
  const { t, locale } = useLocale()
  const { request } = useSession()
  const navigate = useNavigate()
  const catalog = useDemoResource('/api/careers')
  const [profession, setProfession] = useState('')
  const [difficulty, setDifficulty] = useState('beginner')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const careers = catalog.data?.map((career) => ({ slug: career.slug, ...careerText(career, locale) }))
    .sort((left, right) => left.title.localeCompare(right.title, locale))

  async function start(event) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { session } = await request(endpoint, {
        method: 'POST', body: { profession_slug: profession, difficulty, language: locale }
      })
      navigate(sessionUrl(session.id))
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return <main className="interview-setup">
    <Link className="interview-setup-back" to={route}>{t('Back to Interview Simulator', '返回模拟面试')}</Link>
    <div className="interview-setup-heading"><h2>{t('General Interview', '通用面试')}</h2>
    <p>{t('Practice answering interview questions and follow-ups for a profession.', '练习回答指定职业的面试问题和追问。')}</p></div>
    <RequestState {...catalog} retry={catalog.reload} />
    <form className="interview-setup-form interview-setup-panel" onSubmit={start}>
      <div className="interview-history-filter-grid">
      <label>{t('Profession', '职业')}
        <select required disabled={!careers || busy} value={profession} onChange={(event) => setProfession(event.target.value)}>
          <option value="">{t('Choose a profession', '选择职业')}</option>
          {careers?.map((career) => <option key={career.slug} value={career.slug}>{career.title}</option>)}
        </select>
      </label>
      <label>{t('Difficulty', '难度')}
        <select disabled={busy} value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
          <option value="beginner">{t('Beginner', '入门')}</option>
          <option value="intermediate">{t('Intermediate', '中级')}</option>
          <option value="advanced">{t('Advanced', '高级')}</option>
        </select>
      </label>
      </div>
      <button className="interview-primary" disabled={!profession || busy}>{busy ? t('Starting…', '正在开始…') : t('Start interview', '开始面试')}</button>
    </form>
    {error?.status === 409
      ? <p role="alert">{t('Questions are unavailable for this profession and difficulty. Choose another level.', '此职业与难度组合暂无题目，请选择其他难度。')}</p>
      : <RequestState error={error} />}
  </main>
}

function InterviewAnswer({ question, busy, submit }) {
  const { t } = useLocale()
  const [answer, setAnswer] = useState('')
  return <form className="interview-session-panel interview-session-answer" onSubmit={(event) => {
    event.preventDefault()
    void submit('answers', { question_id: question.id, answer: answer.trim() })
  }}>
    <label>{t('Your answer', '您的答案')}
      <textarea required maxLength={1500} value={answer} disabled={busy} onChange={(event) => setAnswer(event.target.value)} />
    </label>
    <button className="interview-primary" disabled={busy || !answer.trim()}>{busy ? t('Saving…', '正在保存…') : t('Submit answer', '提交答案')}</button>
  </form>
}

function Interview({ id, results }) {
  const { t, locale } = useLocale()
  const { request } = useSession()
  const path = endpoint + '/' + encodeURIComponent(id)
  const resource = useDemoResource(path, { pollWhileProcessing: true })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function submit(action, body) {
    setBusy(true)
    setError(null)
    try {
      resource.setData(await request(path + '/' + action, { method: 'POST', body }))
    } catch (failure) {
      setError(failure)
      resource.reload()
    } finally {
      setBusy(false)
    }
  }

  const session = resource.data?.session
  const complete = session?.status === 'completed'
  const evaluation = session?.evaluation
  const question = session?.current_question
  return <main className={results ? 'interview-results' : 'interview-session'}>
    <Link className="interview-secondary" to={route}>{t('Back to Interview Simulator', '返回模拟面试')}</Link>
    <RequestState {...resource} retry={resource.reload} />
    <RequestState error={error} />
    {session && <>
      <section className="interview-session-overview">
        <h2 lang={session.language}>{session.profession.title}</h2>
        {session.language !== locale && <p>{t('This interview keeps the language selected when it started.', '此面试保留开始时所选的语言。')}</p>}
        <div className="interview-session-tracking"><div>
          <span id="interview-progress">{t('Answered', '已回答')} {session.progress.answered}/{session.progress.total}</span>
          <progress value={session.progress.answered} max={session.progress.total} aria-labelledby="interview-progress" />
        </div></div>
      </section>
      {session.processing && <p role="status">{t('Processing your interview…', '正在处理面试…')}</p>}
      {!results && question && <>
        <section className="interview-session-panel interview-session-question">
          <img src={mascot} alt="" />
          <div><h3>{t('AI Interviewer', 'AI 面试官')}</h3>
            <p className="interview-session-category">{question.type === 'follow_up' ? t('Follow-up question', '追问') : t('Interview question', '面试问题')}</p>
            <p className="interview-question-text" lang={session.language}>{question.text}</p>
          </div>
        </section>
        <InterviewAnswer key={question.id} question={question} busy={busy} submit={submit} />
      </>}
      {!results && complete && <section className="interview-session-panel interview-session-completion">
        <h3>{t('Interview complete', '面试已完成')}</h3>
        <Link className="interview-primary" to={resultsUrl(session.id)}>{t('View Results', '查看结果')}</Link>
      </section>}
      {results && !complete && <Link className="interview-primary" to={sessionUrl(session.id)}>{t('Resume Interview', '继续面试')}</Link>}
      {results && complete && <section className="interview-results-panel">
        <h2>{t('Interview Results', '面试结果')}</h2>
        {evaluation?.status === 'ai' ? <>
          <div className="interview-score"><h3>{t('Practice score', '练习评分')}</h3>
            <strong>{evaluation.points}/{evaluation.max_points}</strong>
          </div>
          <h3>{t('AI feedback', 'AI 反馈')}</h3>
          <ul className="interview-evaluation-categories" lang={session.language}>{evaluation.criteria?.map((item) =>
            <li key={item.question_id + '/' + item.criterion_id}>
              <strong>{item.points}/{item.max_points}</strong>
              <div><p>{item.feedback}</p>{item.suggestion && <p>{item.suggestion}</p>}</div>
            </li>)}</ul>
        </> : <>
          {evaluation?.status === 'unavailable' && <p role="status">{t(
            'Feedback is unavailable. Your interview and answers are saved.',
            '反馈暂不可用。您的面试及答案已保存。'
          )}</p>}
          <button className="interview-primary" disabled={session.processing || busy} onClick={() => submit('evaluate', {})}>
            {busy ? t('Requesting feedback…', '正在请求反馈…') : t('Request feedback', '请求反馈')}
          </button>
        </>}
      </section>}
      {session.transcript.length > 0 && <details className="interview-session-panel">
        <summary>{t('Saved answers', '已保存的答案')}</summary>
        <ol lang={session.language}>{session.transcript.map(({ question, answer }) =>
          <li key={question.id}><strong>{question.text}</strong><p>{answer}</p></li>)}</ol>
      </details>}
    </>}
  </main>
}

export default function InterviewSimulator({ view }) {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { t } = useLocale()
  const sessionId = id ?? params.get('id')
  return <div className="interview-simulator">
    <InterviewHeader />
    {view === 'setup' && <InterviewSetup />}
    {view === 'history' && <main className="interview-history-page">
      <Link className="interview-secondary" to={route}>{t('Back to Interview Simulator', '返回模拟面试')}</Link>
      <InterviewHistoryList />
    </main>}
    {(view === 'session' || view === 'results') && (sessionId
      ? <Interview key={view + sessionId} id={sessionId} results={view === 'results'} />
      : <main className="interview-session"><Link className="interview-secondary" to={route}>{t('Back to Interview Simulator', '返回模拟面试')}</Link></main>)}
    {!view && <InterviewHome />}
  </div>
}
