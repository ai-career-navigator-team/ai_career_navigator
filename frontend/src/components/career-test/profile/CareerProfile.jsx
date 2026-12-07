import { useId, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { careerText } from '../../../lib/careers'
import { useLocale } from '../../../lib/locale'
import { RequestState } from '../../career-demo/DemoPanel'
import useDemoResource from '../../career-demo/useDemoResource'
import { pathId, useMutation } from '../../connected/requests'
import { assessmentSeries, assessmentVersion, traitChange, traitScore } from './assessmentHistory.js'

const historyPath = '/api/assessment/history'
const assessmentPath = '/career-test/assessment'
const resultsPath = id => assessmentPath + '/results/' + pathId(id)
const traits = {
  analytics: ['Analytical', '分析能力'],
  creativity: ['Creativity', '创造力'],
  people: ['People and communication', '人际沟通'],
  structure: ['Structure and organization', '组织规划'],
  autonomy: ['Autonomy', '自主性']
}
const traitKeys = Object.keys(traits)
const findAssessment = (records, id) => records.find(item => id && (String(item.session_id) === id || item.assessment_id === id))

export function TraitScores({ result }) {
  const { t } = useLocale()
  const scores = Object.keys(result.trait_scores ?? {}).map(trait => [trait, traitScore(result, trait)])
    .filter(([, score]) => score !== null)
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

function AssessmentLink({ record }) {
  const { t } = useLocale()
  return record.assessment_id
    ? <Link to={resultsPath(record.assessment_id)}>{t('View result', '查看结果')}</Link>
    : <Link to="/career-match/my-matches">{t('View latest career match', '查看最新职业匹配')}</Link>
}

function AssessmentHistory({ records }) {
  const { t, locale } = useLocale()
  return <section className="career-test-results-section">
    <h2>{t('Assessment history', '测评历史')}</h2>
    {records.length === 0 && <p>{t('No completed assessments yet.', '暂无已完成的测评。')}</p>}
    <ul className="career-profile-history">
      {records.map(record => <li key={record.session_id}>
        <time dateTime={record.completed_at}>{new Date(record.completed_at).toLocaleString(locale)}</time>
        <AssessmentLink record={record} />
        {records.length > 1 && <Link to={'?view=compare&compare=' + pathId(record.session_id)}>
          {t('Compare this result', '比较此结果')}
        </Link>}
      </li>)}
    </ul>
    <Link to={assessmentPath}>{t('Start or resume an assessment', '开始或继续测评')}</Link>
  </section>
}

function resultDate(record, locale) {
  return new Date(record.completed_at).toLocaleString(locale)
}

function CompareAssessments({ records, initialId }) {
  const { t, locale } = useLocale()
  const [earlierId, setEarlier] = useState(initialId)
  const [laterId, setLater] = useState('')
  const earlier = findAssessment(records, earlierId)
  const later = findAssessment(records, laterId)
  const ready = earlier && later && earlier !== later
  const sameVersion = ready && assessmentVersion(earlier) === assessmentVersion(later)
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1, signDisplay: 'exceptZero' })
  return <section className="career-test-results-section">
    <h2>{t('Compare assessments', '比较测评结果')}</h2>
    {records.length < 2 ? <p>{t('Complete at least two assessments to compare them.', '至少完成两次测评后即可比较。')}</p> : <>
      <div className="career-profile-controls">
        {[[t('Baseline assessment', '基准测评'), earlier, later, setEarlier],
          [t('Comparison assessment', '对照测评'), later, earlier, setLater]].map(([label, record, other, onChange]) =>
          <label key={label}>{label}
            <select value={record?.session_id ?? ''} onChange={event => onChange(event.target.value)}>
              <option value="">{t('Choose an assessment', '选择测评')}</option>
              {records.map(item => <option key={item.session_id} value={item.session_id} disabled={item === other}>
                {resultDate(item, locale)} · #{item.session_id}
              </option>)}
            </select>
          </label>
        )}
      </div>
      {ready && <>
        {!sameVersion && <p role="status">{t('These assessments use different scoring methods. Changes are shown for same-version results only.',
          '这两次测评使用不同的评分方法。仅在同版本结果之间显示分数变化。')}</p>}
        <div className="career-profile-table" tabIndex={0} role="region" aria-label={t('Trait comparison', '特质比较')}>
          <table>
            <thead><tr><th scope="col">{t('Trait', '特质')}</th><th scope="col">{t('Baseline', '基准')}</th>
              <th scope="col">{t('Comparison', '对照')}</th>{sameVersion && <th scope="col">{t('Change', '变化')}</th>}</tr></thead>
            <tbody>{traitKeys.map(trait => {
              const delta = traitChange(earlier, later, trait)
              return <tr key={trait}>
                <th scope="row">{t(...traits[trait])}</th><td>{traitScore(earlier, trait) ?? '—'}</td>
                <td>{traitScore(later, trait) ?? '—'}</td>{sameVersion && <td>{delta === null ? '—' : format.format(delta)}</td>}
              </tr>
            })}</tbody>
          </table>
        </div>
        <div className="career-profile-controls">
          {[[earlier, t('Baseline recommendations', '基准测评建议')], [later, t('Comparison recommendations', '对照测评建议')]].map(([item, title]) =>
            <section key={item.session_id}>
              <h3>{title}</h3>
              <AssessmentLink record={item} />
              {item.professions?.length ? <ul>{item.professions.slice(0, 5).map(role =>
                <li key={role.slug ?? role.id}>{careerText(role, item.language ?? locale).title}</li>
              )}</ul> : <p>{t('No profession recommendations are available.', '暂无职业建议。')}</p>}
            </section>
          )}
        </div>
      </>}
    </>}
  </section>
}

function ProfileEvolution({ records }) {
  const { t, locale } = useLocale()
  const scope = useId()
  const [trait, setTrait] = useState(traitKeys[0])
  const [days, setDays] = useState(0)
  const [selectedVersion, setVersion] = useState(null)
  const versions = [...new Set(records.map(assessmentVersion))]
  const version = versions.includes(selectedVersion) ? selectedVersion : versions[0]
  const series = assessmentSeries(records, version, days).filter(item => traitScore(item, trait) !== null)
  const change = series.length > 1 ? traitChange(series[0], series.at(-1), trait) : null
  const format = new Intl.NumberFormat(locale, { maximumFractionDigits: 1, signDisplay: 'exceptZero' })
  return <section className="career-test-results-section">
    <h2>{t('Profile evolution', '职业档案变化')}</h2>
    {versions.length > 0 && <div className="career-profile-controls">
      <label><span id={scope + '-version'}>{t('Assessment version', '测评版本')}</span>
        <select aria-labelledby={scope + '-version'} value={version} onChange={event => setVersion(Number(event.target.value))}>
          {versions.map(item => <option key={item} value={item}>{t(`Version ${item}`, `第 ${item} 版`)}</option>)}
        </select>
      </label>
      <label><span id={scope + '-trait'}>{t('Trait', '特质')}</span>
        <select aria-labelledby={scope + '-trait'} value={trait} onChange={event => setTrait(event.target.value)}>
          {traitKeys.map(key => <option key={key} value={key}>{t(...traits[key])}</option>)}
        </select>
      </label>
      <label><span id={scope + '-period'}>{t('Period ending at the latest result', '以最近结果为截止日期')}</span>
        <select aria-labelledby={scope + '-period'} value={days} onChange={event => setDays(Number(event.target.value))}>
          <option value={0}>{t('All results', '全部结果')}</option>
          <option value={90}>{t('90 days', '90 天')}</option>
          <option value={180}>{t('180 days', '180 天')}</option>
          <option value={365}>{t('365 days', '365 天')}</option>
        </select>
      </label>
    </div>}
    {change === null ? <p>{t('At least two scores for the same trait and assessment version are needed to show a change.',
      '至少需要两个同版本、同特质的分数才能显示变化。')}</p>
      : <p>{t('Change since the first result in this period', '相较本期间首次结果的变化')} · {format.format(change)}</p>}
    {series.length > 0 && <ol className="career-profile-history">
      {series.map(item => <li key={item.session_id}>
        <time dateTime={item.completed_at}>{resultDate(item, locale)}</time>
        <meter min={0} max={100} value={traitScore(item, trait)} aria-label={t(...traits[trait])} />
        <strong>{traitScore(item, trait)}</strong>
        <AssessmentLink record={item} />
      </li>)}
    </ol>}
  </section>
}

export default function CareerProfile() {
  const { t } = useLocale()
  const [params] = useSearchParams()
  const history = useDemoResource(historyPath)
  const paging = useMutation()
  const records = history.data?.assessments ?? []
  const view = params.get('view')
  const compareId = params.get('compare') ?? ''
  const comparing = view === 'compare' || (view === 'history' && Boolean(compareId))
  const current = findAssessment(records, params.get('assessment')) ?? records[0]
  return <div className="career-test-results-dashboard">
    <header className="career-test-results-heading"><h1>{t('My Career Profile', '我的职业档案')}</h1></header>
    <nav className="career-profile-tabs" aria-label={t('Career profile views', '职业档案视图')}>
      <Link to="/career-test/profile" aria-current={!comparing && !['history', 'assessments', 'evolution'].includes(view) ? 'page' : undefined}>
        {t('Profile', '档案')}
      </Link>
      <Link to="?view=history" aria-current={!comparing && ['history', 'assessments'].includes(view) ? 'page' : undefined}>
        {t('Assessment history', '测评历史')}
      </Link>
      <Link to="?view=compare" aria-current={comparing ? 'page' : undefined}>{t('Compare assessments', '比较测评')}</Link>
      <Link to="?view=evolution" aria-current={view === 'evolution' ? 'page' : undefined}>{t('Profile evolution', '职业档案变化')}</Link>
    </nav>
    <RequestState {...history} retry={history.reload} />
    {history.data && (comparing ? <CompareAssessments key={compareId} records={records} initialId={compareId} />
      : view === 'evolution' ? <ProfileEvolution records={records} />
        : <>
          {!['history', 'assessments'].includes(view) && current && <TraitScores result={current} />}
          <AssessmentHistory records={records} />
        </>)}
    {history.data?.next_before != null && <div className="career-test-results-section">
      <button type="button" disabled={paging.busy} onClick={() => paging.run(async request => {
        const next = await request(historyPath + '?before=' + history.data.next_before)
        history.setData({ ...next, assessments: [...records, ...next.assessments] })
      })}>{t('Load older assessments', '加载更早的测评')}</button>
      <RequestState error={paging.error} />
    </div>}
  </div>
}
