import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Recommendations, RequestState } from '../components/career-demo/DemoPanel'
import DashboardLayout from '../components/dashboard/DashboardLayout'
import CareerTestHome from '../components/career-test/home/CareerTestHome'
import '../styles/career-test.css'
import useDemoResource from '../components/career-demo/useDemoResource'
import { useLocale } from '../lib/locale'
import { useSession } from '../session/session'

const endpoint = '/api/assessment'
const route = '/career-test'

function AssessmentList({ profile }) {
  const { t, locale } = useLocale()
  const { request } = useSession()
  const navigate = useNavigate()
  const drafts = useDemoResource(endpoint + '/drafts')
  const history = useDemoResource(endpoint + '/history')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function start() {
    setBusy(true)
    setError(null)
    try {
      const data = await request(endpoint + '/start', { method: 'POST', body: { language: locale } })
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
        : <Link to="/career-match">{t('View latest career match', '查看最新职业匹配')}</Link>}
      {' · '}{new Date(item.completed_at).toLocaleString(locale)}
    </li>)}</ul>
  </>
}

function AssessmentQuestion({ data, submit, busy }) {
  const { t } = useLocale()
  const [choice, setChoice] = useState('')
  const [custom, setCustom] = useState('')
  const { question, progress } = data
  return <form lang={data.language} onSubmit={(event) => {
    event.preventDefault()
    void submit(question.id, choice === 'custom' ? { custom_answer: custom.trim() } : { option_id: choice })
  }}>
    <p>{t('Answered', '已回答')} {progress.answered}/{progress.target}</p>
    <fieldset disabled={busy}>
      <legend>{question.text}</legend>
      {question.options.map((option) => <label key={option.id}>
        <input type="radio" name="answer" checked={choice === option.id} onChange={() => setChoice(option.id)} />
        {option.label}
      </label>)}
      {question.allows_custom_answer && <label>
        <input type="radio" name="answer" checked={choice === 'custom'} onChange={() => setChoice('custom')} />
        {t('Write my own answer', '填写自己的答案')}
      </label>}
      {choice === 'custom' && <label>{t('Your answer', '您的答案')}
        <textarea value={custom} maxLength={1000} onChange={(event) => setCustom(event.target.value)} required />
      </label>}
    </fieldset>
    <button disabled={busy || !choice || (choice === 'custom' && !custom.trim())}>{busy ? t('Saving…', '正在保存…') : t('Submit answer', '提交答案')}</button>
  </form>
}

function Assessment({ id }) {
  const { request } = useSession()
  const { t, locale } = useLocale()
  const resource = useDemoResource(endpoint + '/' + encodeURIComponent(id))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function submit(questionId, answer) {
    setBusy(true)
    setError(null)
    try {
      resource.setData(await request(endpoint + '/answer', {
        method: 'POST', body: { assessment_id: id, question_id: questionId, ...answer }
      }))
    } catch (failure) {
      setError(failure)
      resource.reload()
    } finally {
      setBusy(false)
    }
  }

  const data = resource.data
  const language = data?.result?.language ?? data?.language
  return <>
    <Link to={route + '/profile'}>{t('Back to saved tests', '返回测评列表')}</Link>
    <RequestState {...resource} retry={resource.reload} />
    <RequestState error={error} />
    {language && language !== locale && <p>{t('This test keeps the language selected when it started.', '此测评保留开始时所选的语言。')}</p>}
    {data?.complete && <>
      <h2>{t('Test complete', '测评已完成')}</h2>
      <Link to="/career-match">{t('Open AI Career Match', '打开 AI 职业匹配')}</Link>
      <Recommendations data={data.result} />
    </>}
    {data?.question && <AssessmentQuestion key={data.question.id} data={data} submit={submit} busy={busy} />}
  </>
}

export default function CareerTest({ view }) {
  const { id } = useParams()
  const { t } = useLocale()
  const isHome = !view && !id
  return <div className={isHome ? 'career-test career-test-home' : 'career-test'}>
    <DashboardLayout>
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
