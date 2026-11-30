import { useRef, useState } from 'react'
import { ArrowRight, CircleCheck, Clipboard } from 'lucide-react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Recommendations, RequestState } from '../components/career-demo/DemoPanel'
import CareerMatchDetails from '../components/career-match/CareerMatchDetails'
import AssessmentBreadcrumb from '../components/career-test/assessment/AssessmentBreadcrumb'
import AssessmentIntroduction from '../components/career-test/assessment/introduction/AssessmentIntroduction'
import CareerTestHeader from '../components/career-test/layout/CareerTestHeader'
import DashboardLayout from '../components/dashboard/DashboardLayout'
import { questionView, toAnswerFields } from '../components/career-test/assessment/assessmentContract.js'
import QuestionForm from '../components/career-test/assessment/QuestionForm'
import CareerTestHome from '../components/career-test/home/CareerTestHome'
import '../styles/career-test.css'
import useDemoResource from '../components/career-demo/useDemoResource'
import { useMutation } from '../components/connected/requests'
import { useLocale } from '../lib/locale'
import { useSession } from '../session/session'

const endpoint = '/api/assessment'
const route = '/career-test'
const assessmentPage = route + '/assessment'
const lifeStages = [
  ['school', 'School student', '中小学生'], ['university', 'University student', '大学生'],
  ['graduate', 'Recent graduate', '应届毕业生'], ['working', 'Working', '在职'],
  ['career_changer', 'Changing careers', '转行中']
]
const phases = {
  getting_to_know_you: ['Getting to know you', '了解你自己'],
  thinking: ['How you think', '思考方式'],
  strengths: ['Your strengths', '你的优势'],
  values: ['What matters to you', '你重视什么'],
  next_steps: ['Next steps', '下一步']
}
const traits = {
  analytics: ['Analytical', '分析能力'],
  creativity: ['Creativity', '创造力'],
  people: ['People and communication', '人际沟通'],
  structure: ['Structure and organization', '组织规划'],
  autonomy: ['Autonomy', '自主性']
}

const resultPath = id => assessmentPage + '/results/' + encodeURIComponent(id)
const draftPath = id => route + '/' + encodeURIComponent(id)

function AssessmentProgress({ progress }) {
  const { t } = useLocale()
  if (!progress?.target) return null
  return <div className="career-test-session-progress">
    <div className="career-test-session-progress-summary">
      <span>{t('Questions answered', '已回答题目')} {progress.answered}/{progress.target}</span>
      <span>{Math.round(100 * progress.answered / progress.target)}%</span>
    </div>
    <progress className="career-test-native-progress" aria-label={t('Assessment progress', '测评进度')}
      value={progress.answered} max={progress.target} />
  </div>
}

function StartAssessment() {
  const { t, locale } = useLocale()
  const navigate = useNavigate()
  const drafts = useDemoResource(endpoint + '/drafts')
  const mutation = useMutation()
  const [lifeStage, setLifeStage] = useState('')
  return <AssessmentIntroduction>
    <RequestState {...drafts} retry={drafts.reload} />
    {drafts.data?.drafts.map((draft) => <section className="career-test-assessment-resume" key={draft.assessment_id}>
      <div className="career-test-assessment-resume-heading">
        <Clipboard size={24} aria-hidden="true" />
        <div><h2>{t('Assessment in progress', '进行中的测评')}</h2>
          <p>{t('Last saved', '上次保存')} <time dateTime={draft.updated_at}>{new Date(draft.updated_at).toLocaleString(locale)}</time></p></div>
      </div>
      <AssessmentProgress progress={draft.progress} />
      <div className="career-test-assessment-resume-actions">
        <Link className="career-test-introduction-start" to={draftPath(draft.assessment_id)}>{t('Resume', '继续测评')}</Link>
      </div>
    </section>)}
    <form className="connected-form" onSubmit={event => {
      event.preventDefault()
      void mutation.run(async request => {
        const data = await request(endpoint + '/start', {
          method: 'POST', body: { language: locale, ...(lifeStage && { life_stage: lifeStage }) }
        })
        navigate(draftPath(data.assessment_id))
      })
    }}>
      <label>{t('Life stage (optional)', '人生阶段（选填）')}
        <select value={lifeStage} onChange={event => setLifeStage(event.target.value)} disabled={mutation.busy}>
          <option value="">{t('Use current profile or general questions', '使用当前资料或通用问题')}</option>
          {lifeStages.map(([key, en, zh]) => <option key={key} value={key}>{t(en, zh)}</option>)}
        </select>
      </label>
      <button className="career-test-introduction-start" disabled={mutation.busy}>
        {mutation.busy ? t('Starting…', '正在开始…') : drafts.data?.drafts.length ? t('Start a new assessment', '开始新的测评') : t('Start career test', '开始职业测评')}
        <ArrowRight size={16} aria-hidden="true" />
      </button>
    </form>
    <RequestState error={mutation.error} />
    <Link to={route + '/profile'}>{t('View assessment history', '查看测评历史')}</Link>
  </AssessmentIntroduction>
}

function TraitScores({ result }) {
  const { t } = useLocale()
  const scores = Object.entries(result.trait_scores ?? {})
  return <section className="career-test-results-section">
    <h2>{t('Assessment traits', '测评特质')}</h2>
    <p>{t('These are relative signals from your answers.', '这些分数表示从你的回答中提取的相对信号。')}</p>
    {scores.length ? <dl className="career-test-trait-scores">
      {scores.map(([trait, value]) => <div key={trait}>
        <dt>{traits[trait] ? t(...traits[trait]) : trait}</dt>
        <dd><meter min={0} max={100} value={value} />{' '}{value}</dd>
      </div>)}
    </dl> : <p>{t('No trait scores are available for this result.', '此结果没有可用的特质分数。')}</p>}
  </section>
}

function CareerProfile() {
  const { t, locale } = useLocale()
  const history = useDemoResource(endpoint + '/history')
  const paging = useMutation()
  const assessments = history.data?.assessments
  return <div className="career-test-results-dashboard">
    <header className="career-test-results-heading"><h1>{t('My Career Profile', '我的职业档案')}</h1></header>
    <RequestState {...history} retry={history.reload} />
    {assessments?.[0] && <TraitScores result={assessments[0]} />}
    <section className="career-test-results-section">
      <h2>{t('Assessment history', '测评历史')}</h2>
      {assessments?.length === 0 && <p>{t('No completed assessments yet.', '暂无已完成的测评。')}</p>}
      <ul>{assessments?.map(item => <li key={item.session_id}>
        <Link to={item.assessment_id ? resultPath(item.assessment_id) : '/career-match/my-matches'}>
          {item.assessment_id ? t('View result', '查看结果') : t('View latest career match', '查看最新职业匹配')}
        </Link>{' · '}{new Date(item.completed_at).toLocaleString(locale)}
      </li>)}</ul>
      {history.data?.next_before != null && <button type="button" disabled={paging.busy} onClick={() => paging.run(async request => {
        const next = await request(endpoint + '/history?before=' + history.data.next_before)
        history.setData({ ...next, assessments: [...assessments, ...next.assessments] })
      })}>{t('Load older assessments', '加载更早的测评')}</button>}
      <RequestState error={paging.error} />
      <Link to={assessmentPage}>{t('Start or resume an assessment', '开始或继续测评')}</Link>
    </section>
  </div>
}

function Guidance() {
  const { t } = useLocale()
  return <section className="career-test-introduction">
    <h1>{t('Career Guidance', '职业指导')}</h1>
    <ul>
      <li><Link to="/career-match/my-matches">{t('Open your career matches', '查看职业匹配')}</Link></li>
      <li><Link to="/roadmap">{t('Plan your next steps', '规划后续步骤')}</Link></li>
      <li><Link to="/ai-assistant">{t('Ask the Career Assistant', '咨询职业助手')}</Link></li>
    </ul>
  </section>
}

function Assessment({ id, view }) {
  const { request } = useSession()
  const { t, locale } = useLocale()
  const navigate = useNavigate()
  const path = endpoint + '/' + encodeURIComponent(id)
  const resource = useDemoResource(path)
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [needsReload, setNeedsReload] = useState(false)

  async function restore() {
    try {
      resource.setData(await request(path))
      setNeedsReload(false)
    } catch (failure) {
      setError(failure)
    }
  }

  async function submit(questionId, answer) {
    if (lock.current || needsReload) return
    lock.current = true
    setBusy(true)
    setError(null)
    try {
      const saved = await request(endpoint + '/answer', {
        method: 'POST', body: { assessment_id: id, question_id: questionId, ...answer }
      })
      resource.setData(saved)
      if (saved.complete) navigate(assessmentPage + '/completed/' + encodeURIComponent(id), { replace: true })
    } catch (failure) {
      setError(failure)
      setNeedsReload(true)
      await restore()
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const data = resource.data
  const language = data?.result?.language ?? data?.language
  const result = data?.result
  return <>
    <RequestState {...resource} retry={resource.reload} />
    <RequestState error={error} retry={needsReload && !busy ? restore : undefined} />
    {language && language !== locale && <p>{t('This test keeps the language selected when it started.', '此测评保留开始时所选的语言。')}</p>}
    {result && view === 'complete' && <section className="career-test-completion-panel career-test-assessment-completion">
      <span className="career-test-completion-icon"><CircleCheck size={28} aria-hidden="true" /></span>
      <h1>{t('Assessment completed!', '测评已完成！')}</h1>
      <Link className="career-test-completion-button" to={resultPath(id)}>
        {t('View results', '查看结果')} <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </section>}
    {result && view !== 'complete' && <div className="career-test-results-dashboard">
      <header className="career-test-results-heading"><h1>{t('Assessment results', '测评结果')}</h1>
        <p>{new Date(result.completed_at).toLocaleString(locale)}</p></header>
      <div className="career-test-results-grid">
        <div className="career-test-results-column"><TraitScores result={result} />
          <section className="career-test-results-section"><CareerMatchDetails data={result} /></section></div>
        <section className="career-test-results-section"><Recommendations data={result} /></section>
      </div>
      <div className="career-test-results-actions">
        <Link to="/career-match/my-matches">{t('Open AI Career Match', '打开 AI 职业匹配')}</Link>
        <Link to={assessmentPage}>{t('Take another assessment', '再次测评')}</Link>
        <button type="button" onClick={() => window.print()}>{t('Print results', '打印结果')}</button>
      </div>
    </div>}
    {data?.question && view !== 'session' && <section className="career-test-completion-panel">
      <h1>{t('Assessment in progress', '测评仍在进行中')}</h1>
      <Link to={draftPath(id)}>{t('Resume assessment', '继续测评')}</Link>
    </section>}
    {data?.question && view === 'session' && <section className="career-test-session">
      <header className="career-test-session-heading"><h1>{t('Career Assessment', '职业测评')}</h1></header>
      {phases[data.question_phase] && <p>{t(...phases[data.question_phase])}</p>}
      <AssessmentProgress progress={data.progress} />
      <QuestionForm key={data.question.id} question={questionView(data.question, data.language)} busy={busy || needsReload}
        onSubmit={answer => submit(data.question.id, toAnswerFields(questionView(data.question, data.language), answer))}
        saveExit={assessmentPage} />
    </section>}
  </>
}

export default function CareerTest({ view }) {
  const { id } = useParams()
  const [search] = useSearchParams()
  if (view === 'session' && !id) {
    const resumeId = search.get('resume')
    return <Navigate to={resumeId ? draftPath(resumeId) : assessmentPage} replace />
  }
  const isHome = !view && !id
  return <div className={isHome ? 'career-test career-test-home' : 'career-test'}>
    <DashboardLayout overlayHeader={CareerTestHeader}>
      <div className="career-test-content">
        {isHome ? <CareerTestHome /> : <>
          <AssessmentBreadcrumb currentPage={id ? view ?? 'session' : view} />
          {id ? <Assessment key={id} id={id} view={view ?? 'session'} />
            : view === 'profile' ? <CareerProfile /> : view === 'guidance' ? <Guidance /> : <StartAssessment />}
        </>}
      </div>
    </DashboardLayout>
  </div>
}
