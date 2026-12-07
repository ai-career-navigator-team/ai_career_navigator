import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLocale } from '../../../lib/locale'
import { interviewModes, resultsUrl } from '../../../services/interviewRoutes'
import useDemoResource from '../../career-demo/useDemoResource'
import { RequestState } from '../../career-demo/DemoPanel'
import ResultsFacts from '../results/ResultsFacts'

const path = '/api/interviews/'
const percentage = session => session?.score?.max_points > 0 ? Math.round(session.score.points / session.score.max_points * 100) : null

export default function InterviewComparison({ records }) {
  const { locale, t } = useLocale()
  const [firstChoice, setFirst] = useState('')
  const [secondChoice, setSecond] = useState('')
  const first = records.some(item => item.id === firstChoice) ? firstChoice : ''
  const second = records.some(item => item.id === secondChoice) ? secondChoice : ''
  const left = useDemoResource(first ? path + encodeURIComponent(first) : null)
  const right = useDemoResource(second ? path + encodeURIComponent(second) : null)
  const sessions = [left.data?.session, right.data?.session]
  return <section className="progress-panel" aria-labelledby="progress-compare">
    <h3 id="progress-compare">{t('Compare Interviews', '比较面试')}</h3>
    {records.length < 2 ? <p>{t('Two scored interviews are needed for comparison.', '至少需要两次已评分的面试。')}</p> : <>
      <div className="progress-two-columns">
        {[['A', first, second, setFirst], ['B', second, first, setSecond]].map(([label, value, other, change]) =>
          <label key={label} className="progress-inline-field">{t('Interview ' + label, '面试 ' + label)}
            <select value={value} onChange={event => change(event.target.value)}>
              <option value="">{t('Select an interview', '选择面试')}</option>
              {records.map(item => <option key={item.id} value={item.id} disabled={item.id === other}>
                {item.profession?.title ?? t(...interviewModes[item.mode])} · {new Date(item.updated_at).toLocaleString(locale)}
              </option>)}
            </select>
          </label>)}
      </div>
      <RequestState {...left} retry={left.reload} /><RequestState {...right} retry={right.reload} />
      {sessions.every(Boolean) && <div className="progress-two-columns progress-comparison-feedback">
        {sessions.map((session, index) => <div key={session.id} className="progress-comparison-interview">
          <h4>{session.profession.title}</h4>
          <ResultsFacts className="progress-facts" entries={[
            [t('Interview type', '面试类型'), t(...interviewModes[session.mode])],
            [t('Difficulty', '难度'), session.difficulty],
            [t('Submitted answers', '已提交答案'), session.progress.answered + '/' + session.progress.total],
            [t('Rubric score', '评分'), percentage(session) == null ? '—' : percentage(session) + '%']
          ]} />
          {session.evaluation?.strengths?.length > 0 && <><h5>{t('Strengths', '优势')}</h5>
            <ul>{session.evaluation.strengths.map((item, i) => <li key={i}>{item}</li>)}</ul></>}
          {session.evaluation?.mistakes?.length > 0 && <><h5>{t('Areas to improve', '可改进之处')}</h5>
            <ul>{session.evaluation.mistakes.map((item, i) => <li key={i}>{item}</li>)}</ul></>}
          <Link className="interview-secondary" to={resultsUrl(session.id)}>{t('View Interview ' + (index ? 'B' : 'A') + ' Results', '查看面试结果')}</Link>
        </div>)}
      </div>}
    </>}
  </section>
}
