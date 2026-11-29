import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Recommendations, RequestState } from '../components/career-demo/DemoPanel'
import CareerMatchDetails from '../components/career-match/CareerMatchDetails'
import CareerTestHeader from '../components/career-test/layout/CareerTestHeader'
import DashboardLayout from '../components/dashboard/DashboardLayout'
import { questionView, toAnswerFields } from '../components/career-test/assessment/assessmentContract.js'
import QuestionForm from '../components/career-test/assessment/QuestionForm'
import CareerTestHome from '../components/career-test/home/CareerTestHome'
import '../styles/career-test.css'
import useDemoResource from '../components/career-demo/useDemoResource'
import { useLocale } from '../lib/locale'
import { useSession } from '../session/session'

const endpoint = '/api/assessment'
const route = '/career-test'
const lifeStages = [
  ['school', 'School student', '中小学生'],
  ['university', 'University student', '大学生'],
  ['graduate', 'Recent graduate', '应届毕业生'],
  ['working', 'Working', '在职'],
  ['career_changer', 'Changing careers', '转行中']
]
const phases = {
  getting_to_know_you: ['Getting to know you', '了解你自己'],
  thinking: ['How you think', '思考方式'],
  strengths: ['Your strengths', '你的优势'],
  values: ['What matters to you', '你重视什么'],
  next_steps: ['Next steps', '下一步']
}

function AssessmentList({ profile }) {
  const { t, locale } = useLocale()
  const { request } = useSession()
  const navigate = useNavigate()
  const drafts = useDemoResource(endpoint + '/drafts')
  const history = useDemoResource(endpoint + '/history')
  const [lifeStage, setLifeStage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function start() {
    setBusy(true)
    setError(null)
    try {
      const data = await request(endpoint + '/start', { method: 'POST', body: { language: locale, ...(lifeStage && { life_stage: lifeStage }) } })
      navigate(route + '/' + data.assessment_id)
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return <>
    {!profile && <>
    <p>{t('Answer questions about your interests and preferences to explore career options.', '回答关于兴趣和偏好的问题，探索适合您的职业方向。')}</p>
    <label>{t('Life stage (optional)', '人生阶段（选填）')}{' '}
      <select value={lifeStage} onChange={(event) => setLifeStage(event.target.value)} disabled={busy}>
        <option value="">{t('Use current profile or general questions', '使用当前资料或通用问题')}</option>
        {lifeStages.map(([key, en, zh]) => <option key={key} value={key}>{t(en, zh)}</option>)}
      </select>
    </label>
    <button disabled={busy} onClick={start}>{busy ? t('Starting…', '正在开始…') : t('Start career test', '开始职业测评')}</button>
    <RequestState error={error} />
    </>}
    <h2>{t('Saved drafts', '已保存的草稿')}</h2>
    <RequestState {...drafts} retry={drafts.reload} />
    {drafts.data?.drafts.length === 0 && <p>{t('No drafts yet.', '暂无草稿。')}</p>}
    <ul>{drafts.data?.drafts.map((item) => <li key={item.assessment_id}>
      <Link to={route + '/' + item.assessment_id}>{t('Resume test', '继续测评')} · {item.progress.answered}/{item.progress.target} · {item.language}</Link>
    </li>)}</ul>
    <h2>{t('Completed tests', '已完成的测评')}</h2>
    <RequestState {...history} retry={history.reload} />
    {history.data?.assessments.length === 0 && <p>{t('No completed tests yet.', '暂无已完成的测评。')}</p>}
    <ul>{history.data?.assessments.map((item) => <li key={item.session_id}>
      {item.assessment_id
        ? <Link to={route + '/' + item.assessment_id}>{t('View result', '查看结果')}</Link>
        : <Link to="/career-match/my-matches">{t('View latest career match', '查看最新职业匹配')}</Link>}
      {' · '}{new Date(item.completed_at).toLocaleString(locale)}
    </li>)}</ul>
  </>
}

function AssessmentQuestion({ data, submit, busy }) {
  const { t } = useLocale()
  const { question, progress } = data
  const view = questionView(question, data.language)
  return <>
    {phases[data.question_phase] && <p>{t(...phases[data.question_phase])}</p>}
    <p id="assessment-progress">{t('Answered', '已回答')} {progress.answered}/{progress.target}</p>
    {progress.target > 0 && <progress aria-labelledby="assessment-progress" value={progress.answered} max={progress.target} />}
    {question.type === 'scenario' && <p>{t('Scenario', '情境题')}</p>}
    <QuestionForm question={view} busy={busy} onSubmit={(response) => submit(question.id, toAnswerFields(view, response))} />
  </>
}

function Assessment({ id }) {
  const { request } = useSession()
  const { t, locale } = useLocale()
  const resource = useDemoResource(endpoint + '/' + encodeURIComponent(id))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const [recoveryRequired, setRecoveryRequired] = useState(false)
  const [recovering, setRecovering] = useState(false)

  async function restore() {
    setRecovering(true)
    try {
      resource.setData(await request(endpoint + '/' + encodeURIComponent(id)))
      setRecoveryRequired(false)
      return true
    } catch (failure) {
      setError(failure)
      return false
    } finally {
      setRecovering(false)
    }
  }

  async function submit(questionId, answer) {
    if (busy || recoveryRequired || recovering) return
    setBusy(true)
    setError(null)
    try {
      resource.setData(await request(endpoint + '/answer', {
        method: 'POST', body: { assessment_id: id, question_id: questionId, ...answer }
      }))
    } catch (failure) {
      setError(failure)
      setRecoveryRequired(true)
      await restore()
    } finally {
      setBusy(false)
    }
  }

  const data = resource.data
  const language = data?.result?.language ?? data?.language
  return <>
    <Link to={route + '/profile'}>{t('Back to saved tests', '返回测评列表')}</Link>
    <RequestState {...resource} retry={resource.reload} />
    <RequestState error={error} retry={recoveryRequired && !recovering ? async () => {
      if (await restore()) setError(null)
    } : undefined} />
    {recovering && <p role="status">{t('Restoring saved progress…', '正在恢复已保存的进度…')}</p>}
    {language && language !== locale && <p>{t('This test keeps the language selected when it started.', '此测评保留开始时所选的语言。')}</p>}
    {data?.complete && <>
      <h2>{t('Test complete', '测评已完成')}</h2>
      <Link to="/career-match/my-matches">{t('Open AI Career Match', '打开 AI 职业匹配')}</Link>
      <Recommendations data={data.result} />
      <CareerMatchDetails data={data.result} />
    </>}
    {data?.question && <AssessmentQuestion key={data.question.id} data={data} submit={submit} busy={busy || recoveryRequired || recovering} />}
  </>
}

export default function CareerTest({ view }) {
  const { id } = useParams()
  const { t } = useLocale()
  const isHome = !view && !id
  return <div className={isHome ? 'career-test career-test-home' : 'career-test'}>
    <DashboardLayout overlayHeader={CareerTestHeader}>
      <div className="career-test-content">
        {isHome ? <CareerTestHome /> : <section className="career-demo">
          <Link to={route}>{t('Back to Career Test', '返回职业测评')}</Link>
          <h1>{view === 'profile' ? t('My Career Profile', '我的职业档案') : t('Assessment', '职业测评')}</h1>
          {id ? <Assessment key={id} id={id} /> : <AssessmentList profile={view === 'profile'} />}
        </section>}
      </div>
    </DashboardLayout>
  </div>
}
