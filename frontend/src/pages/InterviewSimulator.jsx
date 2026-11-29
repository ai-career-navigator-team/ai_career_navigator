import { createPortal } from 'react-dom'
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
import CustomQuestions, { emptyQuestionEditor } from '../components/interview-simulator/setup/CustomQuestions'
import SetupOptions from '../components/interview-simulator/setup/SetupOptions'
import SessionAnswer from '../components/interview-simulator/session/SessionAnswer'
import SessionQuestion from '../components/interview-simulator/session/SessionQuestion'
import ResultsFacts from '../components/interview-simulator/results/ResultsFacts'
import QuestionReview from '../components/interview-simulator/results/QuestionReview'
import InterviewReport from '../components/interview-simulator/results/InterviewReport'
import { EvaluationBreakdown, EvaluationFeedback, PerformanceOverview } from '../components/interview-simulator/results/EvaluationSections'
import { countAnswerWords, presentEvaluation } from '../services/interviewPresentation'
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
  const [params] = useSearchParams()
  const [profession, setProfession] = useState(params.get('profession') ?? '')
  const [language, setLanguage] = useState(locale)
  const [filter, setFilter] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [category, setCategory] = useState('')
  const [difficulty, setDifficulty] = useState(['beginner','intermediate','advanced'].includes(params.get('difficulty')) ? params.get('difficulty') : 'beginner')
  const [bank, setBank] = useState({ questions: [], editor: emptyQuestionEditor })
  const custom = mode === 'custom'
  const customQuestions = bank.questions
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
          profession_slug: profession, difficulty, language, mode,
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
    <form className="interview-setup-form" onSubmit={start}>
      <div className="interview-setup-panel interview-setup-fields">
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

      </div>
      <SetupOptions name="difficulty" title={t('Interview difficulty', '面试难度')} value={difficulty}
        options={[[ 'beginner', t('Beginner', '入门') ], ['intermediate', t('Intermediate', '中级')], ['advanced', t('Advanced', '高级')]]}
        onChange={(_, value) => setDifficulty(value)} />
      <SetupOptions name="language" title={t('Interview language', '面试语言')} value={language}
        options={[['en','English'],['zh-CN','简体中文']]} onChange={(_, value) => setLanguage(value)} />
      {custom && <CustomQuestions bank={bank} total={3} onChange={setBank} />}
      {catalog.data && !searching && (!filter.trim() || !search.error) && !careers.length && <p role="status">{t('No matching professions.', '没有匹配的职业。')}</p>}
      </div>
      <section className="interview-setup-panel interview-setup-summary">
        <h3>{t('Configuration summary', '设置概览')}</h3>
        <ResultsFacts entries={[
          [t('Job role', '职业'), careerText(roles.find(role => role.slug === profession) ?? {}, locale).title ?? '—'],
          [t('Main questions', '主问题'), custom ? customQuestions.length : 3],
          [t('Follow-ups', '追问'), t('Up to one per main answer', '每个主问题最多一次')],
          [t('Language', '语言'), language === 'zh-CN' ? '简体中文' : 'English']
        ]} />
        <button className="interview-primary" disabled={!profession || busy || (custom && !customQuestions.length)}>{busy ? t('Starting…', '正在开始…') : t('Start interview', '开始面试')}</button>
      </section>
    </form>
    {error?.status === 409
      ? <p role="alert">{t('Questions are unavailable for this profession and difficulty. Choose another level.', '此职业与难度组合暂无题目，请选择其他难度。')}</p>
      : <RequestState error={error} />}
  </main>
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
  const transcript = session?.transcript ?? []
  const presentation = presentEvaluation(evaluation, processing, transcript, t)
  const report = {
    overview: [[t('Profession', '职业'), session?.profession.title], [t('Mode', '模式'), t(...(sessionMode ?? interviewModes.mixed))]],
    setup: [[t('Difficulty', '难度'), session?.difficulty], [t('Language', '语言'), session?.language]],
    stats: [[t('Answered', '已回答'), session?.progress.answered], [t('Skipped', '已跳过'), session?.skipped],
      [t('Words in submitted answers', '提交答案词数'), transcript.reduce((total, item) => total + countAnswerWords(item.answer, locale), 0)]],
    review: transcript.map(({ question: delivered, answer }, index) => ({
      id: delivered.id, number: index + 1, category: delivered.type === 'follow_up' ? t('Follow-up', '追问') : t('Main question', '主问题'),
      content: delivered.text, status: 'Answered', answer
    })), undelivered: 0
  }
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
        <SessionQuestion question={{ content: question.text, language: session.language,
          category: question.type === 'follow_up' ? t('Follow-up', '追问') : question.relevance === 'general' ? t('General practice', '通用练习') : t('Profession practice', '职业练习') }}
          index={session.progress.answered + session.skipped} />
        <SessionAnswer disabled={busy || processing} canSkip={!busy && !processing}
          answer={draft?.id === question.id ? draft.text : ''}
          onChange={(text) => setDraft({ id: question.id, text })}
          onSubmit={(event) => {
            event.preventDefault()
            if (draft?.id === question.id && draft.text.trim()) void submit('answers', { question_id: question.id, answer: draft.text.trim() })
          }}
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
        <PerformanceOverview overview={report.overview} evaluation={presentation} onRetry={resource.reload} />
        <section className="interview-results-panel">
          <h3>{t('Interview statistics', '面试统计')}</h3>
          <ResultsFacts entries={report.stats} />
        </section>
        {presentation.status === 'completed' ? <div className="interview-results-analysis">
          <EvaluationBreakdown evaluation={presentation} /><EvaluationFeedback evaluation={presentation} />
        </div> : <>
          {evaluation?.reason === 'no_answers'
            ? <p role="status">{t('There are no submitted answers to evaluate.', '没有已提交的答案可供评估。')}</p>
            : evaluation?.status === 'unavailable' && <p role="status">{t('Feedback is unavailable. Your interview and answers are saved.', '反馈暂不可用。您的面试及答案已保存。')}</p>}
          {evaluation?.retry_at && <p>{t('Earliest retry', '最早重试时间')} · {new Date(evaluation.retry_at).toLocaleString(locale)}</p>}
          {evaluation?.reason !== 'no_answers' && <button className="interview-primary" disabled={processing || busy} onClick={() => submit('evaluate')}>
            {busy ? t('Requesting feedback…', '正在请求反馈…') : t('Request feedback', '请求反馈')}
          </button>}
        </>}
        <QuestionReview questions={report.review} undelivered={0} evaluation={presentation} />
        <section className="interview-results-panel" aria-label={t('Results actions', '结果操作')}>
          <div className="interview-results-actions">
            <Link className="interview-primary" to={route + '/' + sessionMode[2] + '?' + new URLSearchParams({profession: session.profession.slug,difficulty: session.difficulty})}>{t('Retake Interview', '重新面试')}</Link>
            <button type="button" className="interview-secondary" onClick={() => window.print()}>{t('Download Report', '下载报告')}</button>
            <Link className="interview-secondary" to={route + '/history'}>{t('View History', '查看历史')}</Link>
          </div>
          <p className="interview-results-note">{t('Choose Save as PDF in the print dialog.', '在打印对话框中选择另存为 PDF。')}</p>
        </section>
        {createPortal(<InterviewReport results={report} evaluation={presentation} />, document.body)}
      </section>}
      {!results && session.transcript.length > 0 && <details className="interview-session-panel">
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
