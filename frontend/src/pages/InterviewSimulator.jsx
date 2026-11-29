import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { RequestState } from '../components/career-demo/DemoPanel'
import useDemoResource from '../components/career-demo/useDemoResource'
import ResumeConsent from '../components/ai-assistant/ResumeConsent'
import ResumeGuidance from '../components/connected/ResumeGuidance'
import { emptyResumeSelection, resumeContext } from '../components/connected/resumeContext'
import { careerText } from '../lib/careers'
import { apiErrorText, useLocale } from '../lib/locale'
import { useSession } from '../session/session'

import { ArrowRight, BriefcaseBusiness, CodeXml, MessagesSquare, SlidersHorizontal } from 'lucide-react'
import InterviewHeader from '../components/interview-simulator/InterviewHeader'
import InterviewConfirmation from '../components/interview-simulator/InterviewConfirmation'
import InterviewAnalytics from '../components/interview-simulator/InterviewAnalytics'
import InterviewHero from '../components/interview-simulator/InterviewHero'
import InterviewHistoryList from '../components/interview-simulator/InterviewHistoryList'
import { interviewEndpoint as endpoint, interviewHome as route, interviewModes, resultsUrl, sessionUrl } from '../services/interviewRoutes'
import mascot from '../assets/mascot.png'
import '../styles/interview-simulator.css'
import '../styles/interview-history.css'
import '../styles/interview-setup.css'
import '../styles/interview-session.css'
import '../styles/interview-results.css'

const modeCards = [
  ['technical', CodeXml, 'blue', 'Practice technical questions and explain how you solve problems.', '练习技术问题并说明解决问题的方法。'],
  ['behavioral', MessagesSquare, 'purple', 'Practice sharing examples of teamwork and decision-making.', '练习讲述团队协作和决策的实例。'],
  ['mixed', BriefcaseBusiness, 'cyan', 'Practice a mix of questions for your profession.', '练习与所选职业相关的各类问题。'],
  ['custom', SlidersHorizontal, 'violet', 'Bring up to three questions you want to practice.', '添加最多三个想练习的问题。']
]

function InterviewHome() {
  const { t } = useLocale()
  return <main className="interview-main">
    <div className="interview-progress-navigation">
      <Link className="interview-secondary" to={route + '/progress'}>{t('Progress & Performance', '进度与表现')}</Link>
    </div>
    <InterviewHero />
    <section className="interview-section" aria-labelledby="interview-types">
      <h2 id="interview-types">{t('Choose an Interview Type', '选择面试类型')}</h2>
      <ul className="interview-type-grid">{modeCards.map(([mode, Icon, color, en, zh]) => {
        const [name, nameZh, segment] = interviewModes[mode]
        return <li key={mode}><Link to={route + '/' + segment} className="interview-type-card" data-color={color}>
          <span className="interview-type-icon"><Icon size={23} aria-hidden="true" /></span>
          <span className="interview-type-title">{t(name, nameZh)}</span>
          <span className="interview-type-description">{t(en, zh)}</span>
          <ArrowRight className="interview-type-arrow" size={19} aria-hidden="true" />
        </Link></li>
      })}</ul>
    </section>
    <InterviewHistoryList recent />
  </main>
}

function InterviewSetup({ mode }) {
  const { t, locale } = useLocale()
  const { request } = useSession()
  const navigate = useNavigate()
  const catalog = useDemoResource('/api/careers?view=picker')
  const [profession, setProfession] = useState('')
  const [filter, setFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [category, setCategory] = useState('')
  const [difficulty, setDifficulty] = useState('beginner')
  const [prompts, setPrompts] = useState(['', '', ''])
  const custom = mode === 'custom'
  const customQuestions = prompts.map((prompt) => prompt.trim()).filter(Boolean)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(filter.trim()), 250)
    return () => clearTimeout(timer)
  }, [filter])

  const search = useDemoResource(searchQuery ? '/api/careers?' + new URLSearchParams({ view: 'picker', q: searchQuery }) : null)
  const roles = catalog.data ?? []
  const categories = [...new Map(roles.map((career) => [career.category, careerText(career, locale).field]))]
  const searching = Boolean(filter.trim()) && (filter.trim() !== searchQuery || search.loading)
  const matches = filter.trim() ? (searching || search.error ? [] : search.data ?? []) : roles
  const careers = matches.filter((career) => !category || career.category === category)
    .map((career) => ({ slug: career.slug, ...careerText(career, locale) }))
    .sort((left, right) => left.title.localeCompare(right.title, locale))

  async function start(event) {
    event.preventDefault()
    if (busy || !profession || (custom && !customQuestions.length)) return
    setBusy(true)
    setError(null)
    try {
      const { session } = await request(endpoint, {
        method: 'POST',
        body: {
          profession_slug: profession, difficulty, language: locale, mode,
          ...(custom ? { custom_questions: customQuestions } : {})
        }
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
    <div className="interview-setup-heading"><h2>{t(...interviewModes[mode])}</h2>
    <p>{t('Practice answering interview questions and follow-ups for a profession.', '练习回答指定职业的面试问题和追问。')}</p></div>
    <RequestState {...catalog} retry={catalog.reload} />
    {filter.trim() && <RequestState loading={searching} error={search.error} retry={search.reload} />}
    <form className="interview-setup-form interview-setup-panel" onSubmit={start}>
      <div className="interview-history-filter-grid">
      <label>{t('Profession', '职业')}
        <select required disabled={!catalog.data || busy} value={profession} onChange={(event) => setProfession(event.target.value)}>
          <option value="">{t('Choose a profession', '选择职业')}</option>
          {careers?.map((career) => <option key={career.slug} value={career.slug}>{career.title}</option>)}
        </select>
      </label>
      <label>{t('Search professions', '搜索职业')}
        <input value={filter} onChange={(event) => { setFilter(event.target.value); setProfession('') }} maxLength={120} disabled={busy} />
      </label>
      <label>{t('Career field', '职业领域')}
        <select value={category} onChange={(event) => { setCategory(event.target.value); setProfession('') }} disabled={busy}>
          <option value="">{t('All fields', '所有领域')}</option>
          {categories.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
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
      {custom && <fieldset className="interview-setup-fields" disabled={busy}>
        <legend>{t('Your questions', '您的问题')}</legend>
        <p>{t('Enter one to three questions in the language you want to practice.', '请使用要练习的语言填写一到三个问题。')}</p>
        {prompts.map((prompt, index) => <div className="interview-setup-field" key={index}>
          <label htmlFor={'custom-prompt-' + index}>{t('Question', '问题')} {index + 1}</label>
          <textarea id={'custom-prompt-' + index} maxLength={500} value={prompt} onChange={(event) => {
            const value = event.target.value
            setPrompts((previous) => previous.map((entry, position) => position === index ? value : entry))
          }} />
        </div>)}
      </fieldset>}
      {catalog.data && !searching && (!filter.trim() || !search.error) && !careers.length && <p role="status">{t('No matching professions.', '没有匹配的职业。')}</p>}
      <button className="interview-primary" disabled={!profession || busy || (custom && !customQuestions.length)}>{busy ? t('Starting…', '正在开始…') : t('Start interview', '开始面试')}</button>
    </form>
    {error?.status === 409
      ? <p role="alert">{t('Questions are unavailable for this profession and difficulty. Choose another level.', '此职业与难度组合暂无题目，请选择其他难度。')}</p>
      : <RequestState error={error} />}
  </main>
}

function InterviewAnswer({ question, busy, submit, answer, onChange, onSkip }) {
  const { t } = useLocale()
  return <form className="interview-session-panel interview-session-answer" onSubmit={(event) => {
    event.preventDefault()
    void submit('answers', { question_id: question.id, answer: answer.trim() })
  }}>
    <label>{t('Your answer', '您的答案')}
      <textarea required maxLength={1500} rows={6} value={answer} disabled={busy}
        placeholder={t('Type your answer here…', '在此输入你的答案…')}
        aria-describedby="interview-answer-length" onChange={(event) => onChange(event.target.value)} />
    </label>
    <p id="interview-answer-length">{t(`${answer.length} / 1500 characters`, `${answer.length} / 1500 字符`)}</p>
    <div className="interview-session-actions">
      <button className="interview-primary" disabled={busy || !answer.trim()}>{busy ? t('Saving…', '正在保存…') : t('Submit answer', '提交答案')}</button>
      <button type="button" className="interview-secondary" disabled={busy} onClick={onSkip}>{t('Skip Question', '跳过问题')}</button>
    </div>
  </form>
}

function Interview({ id, results }) {
  const { t, locale } = useLocale()
  const { request } = useSession()
  const path = endpoint + '/' + encodeURIComponent(id)
  const resource = useDemoResource(path, { pollWhileProcessing: true })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const [draft, setDraft] = useState(null)
  const [resume, setResume] = useState(emptyResumeSelection)
  const [resumeGuidance, setResumeGuidance] = useState(null)
  const [confirmation, setConfirmation] = useState(null)

  async function submit(action, body) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const context = action === 'evaluate' ? resumeContext(resume) : {}
      if (action === 'evaluate') {
        setResume(emptyResumeSelection)
        setResumeGuidance(null)
      }
      const result = await request(path + '/' + action, { method: 'POST', body: action === 'evaluate' ? context : body })
      resource.setData(result)
      if (result.session?.resume_guidance) setResumeGuidance(result.session.resume_guidance)
      setConfirmation(null)
      if (action === 'answers' || action === 'skip' || action === 'complete') setDraft(null)
    } catch (failure) {
      setError(failure)
      resource.reload()
    } finally {
      setBusy(false)
    }
  }

  const session = resource.data?.session
  const complete = session?.status === 'completed'
  const paused = session?.status === 'paused'
  const processing = Boolean(session?.processing)
  const evaluation = session?.evaluation
  const sessionMode = interviewModes[session?.mode ?? 'mixed']
  const question = session?.current_question
  return <main className={results ? 'interview-results' : 'interview-session'}>
    <Link className="interview-secondary" to={route}>{t('Back to Interview Simulator', '返回模拟面试')}</Link>
    <RequestState {...resource} retry={resource.reload} />
    {!confirmation && <RequestState error={error} />}
    {session && <>
      <section className="interview-session-overview">
        <h2 lang={session.language}>{session.profession.title}</h2>
        {sessionMode && <p>{t(...sessionMode)}</p>}
        {session.ended_early_at && <p>{t('Ended early', '提前结束')}</p>}
        {session.language !== locale && <p>{t('This interview keeps the language selected when it started.', '此面试保留开始时所选的语言。')}</p>}
        <div className="interview-session-tracking"><div>
          <span id="interview-progress">{t('Answered', '已回答')} {session.progress.answered}/{session.progress.total}</span>
          {session.skipped > 0 && <span>{t('Skipped', '已跳过')} {session.skipped}</span>}
          <progress value={session.progress.answered} max={session.progress.total} aria-labelledby="interview-progress" />
        </div></div>
      </section>
      {session.processing && <p role="status">{t('Processing your interview…', '正在处理面试…')}</p>}
      {!results && question && <>
        <section className="interview-session-panel interview-session-question">
          <img src={mascot} alt="" />
          <div><h3>{t('AI Interviewer', 'AI 面试官')}</h3>
            <p className="interview-session-category">{question.type === 'follow_up' ? t('Follow-up question', '追问')
              : question.relevance === 'general' ? t('General practice question', '通用练习问题') : t('Interview question', '面试问题')}</p>
            {question.type === 'follow_up' && question.source === 'fallback' && <p>{t('Question bank follow-up', '题库追问')}</p>}
            <p className="interview-question-text" lang={session.language}>{question.text}</p>
          </div>
        </section>
        <InterviewAnswer question={question} busy={busy} submit={submit}
          answer={draft?.id === question.id ? draft.text : ''}
          onChange={(text) => setDraft({ id: question.id, text })}
          onSkip={() => { setError(null); setConfirmation({ action: 'skip', questionId: question.id }) }} />
      </>}
      {!results && !complete && <section className="interview-session-panel">
        {paused && <p role="status">{t('Interview paused. Submitted answers are saved.', '面试已暂停。已提交的答案已保存。')}</p>}
        <div className="interview-session-actions">
          <button type="button" className="interview-secondary" disabled={busy || processing} onClick={() => submit(paused ? 'resume' : 'pause')}>
            {paused ? t('Resume Interview', '继续面试') : t('Pause Interview', '暂停面试')}
          </button>
          <button type="button" className="interview-secondary" disabled={busy || processing}
            onClick={() => { setError(null); setConfirmation({ action: 'complete' }) }}>{t('End Interview', '结束面试')}</button>
        </div>
      </section>}
      {confirmation && <InterviewConfirmation
        title={confirmation.action === 'skip' ? t('Skip this question?', '跳过此问题？') : t('End this interview early?', '提前结束此面试？')}
        confirmLabel={confirmation.action === 'skip' ? t('Skip Question', '跳过问题') : t('End Interview', '结束面试')}
        cancelLabel={t('Cancel', '取消')} busy={busy} confirmDisabled={processing || (confirmation.action === 'skip' && confirmation.questionId !== question?.id)}
        error={error && (error.status === 409 ? t('The session changed. Check its current state before retrying.', '面试状态已变化，请检查当前状态后重试。') : apiErrorText(error, t))}
        onCancel={() => { setConfirmation(null); setError(null) }}
        onConfirm={() => confirmation.action === 'skip' ? submit('skip', { question_id: confirmation.questionId }) : submit('complete')}>
        {confirmation.action === 'skip'
          ? t('Skipping a main question also omits its follow-up.', '跳过主问题也会略过对应的追问。')
          : t('Your submitted answers will remain available for review and feedback.', '已提交的答案将保留，供查看与获取反馈。')}
      </InterviewConfirmation>}
      {!results && complete && <section className="interview-session-panel interview-session-completion">
        <h3>{t('Interview complete', '面试已完成')}</h3>
        <Link className="interview-primary" to={resultsUrl(session.id)}>{t('View Results', '查看结果')}</Link>
      </section>}
      {results && !complete && <Link className="interview-primary" to={sessionUrl(session.id)}>{t('Resume Interview', '继续面试')}</Link>}
      {results && complete && <section className="interview-results-panel">
        <h2>{t('Interview Results', '面试结果')}</h2>
        {session.progress.answered > 0 && <>
          <ResumeConsent schema="InterviewEvaluate" selection={resume} onChange={setResume} disabled={busy || processing} />
          {evaluation?.status === 'ai' && resume.consent &&
            <button className="interview-secondary" disabled={busy || processing} onClick={() => submit('evaluate')}>
              {t('Request résumé guidance', '请求简历建议')}
            </button>}
          <ResumeGuidance guidance={resumeGuidance} />
        </>}
        {evaluation?.status === 'ai' ? <>
          <div className="interview-score"><h3>{t('Practice score', '练习评分')}</h3>
            <strong>{evaluation.points}/{evaluation.max_points}</strong>
          </div>
          <h3>{t('AI feedback', 'AI 反馈')}</h3>
          {[
            [evaluation.strengths, t('Strengths', '优势')],
            [evaluation.mistakes, t('Areas to improve', '可改进之处')],
            [evaluation.missing_knowledge, t('Knowledge gaps', '知识差距')],
            [evaluation.suggestions, t('Suggestions', '建议')]
          ].filter(([items]) => items?.length).map(([items, title]) => <section key={title}>
            <h4>{title}</h4><ul>{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
          </section>)}
          <ul className="interview-evaluation-categories" lang={session.language}>{evaluation.criteria?.map((item) =>
            <li key={item.question_id + '/' + item.criterion_id}>
              <strong>{item.points}/{item.max_points}</strong>
              <div><p>{item.feedback}</p>{item.evidence && <blockquote>{item.evidence}</blockquote>}
                {item.suggestion && <p>{item.suggestion}</p>}</div>
            </li>)}</ul>
          {evaluation.improved_answers?.length > 0 && <section>
            <h4>{t('Practice answer examples', '练习答案示例')}</h4>
            <ul>{evaluation.improved_answers.map((item) => <li key={item.question_id}>
              <strong>{session.transcript.find(({ question }) => question.id === item.question_id)?.question.text}</strong>
              <p>{item.example}</p>
            </li>)}</ul>
          </section>}
        </> : <>
          {evaluation?.reason === 'no_answers'
            ? <p role="status">{t('There are no submitted answers to evaluate.', '没有已提交的答案可供评估。')}</p>
            : evaluation?.status === 'unavailable' && <p role="status">{t(
            'Feedback is unavailable. Your interview and answers are saved.',
            '反馈暂不可用。您的面试及答案已保存。'
          )}</p>}
          {evaluation?.retry_at && <p>{t('Earliest retry', '最早重试时间')} · {new Date(evaluation.retry_at).toLocaleString(locale)}</p>}
          {evaluation?.reason !== 'no_answers' && <button className="interview-primary" disabled={session.processing || busy} onClick={() => submit('evaluate')}>
            {busy ? t('Requesting feedback…', '正在请求反馈…') : t('Request feedback', '请求反馈')}
          </button>}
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

export default function InterviewSimulator({ view, mode }) {
  const { id } = useParams()
  const [params] = useSearchParams()
  const { t } = useLocale()
  const sessionId = id ?? params.get('id')
  return <div className="interview-simulator">
    <InterviewHeader />
    {view === 'setup' && <InterviewSetup key={mode} mode={mode} />}
    {view === 'progress' && <InterviewAnalytics />}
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
