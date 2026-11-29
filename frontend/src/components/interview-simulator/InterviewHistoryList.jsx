import { ArrowRight, ClipboardList } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { RequestState } from '../career-demo/DemoPanel'
import useDemoResource from '../career-demo/useDemoResource'
import { apiErrorText, useLocale } from '../../lib/locale'
import { useSession } from '../../session/session'
import InterviewConfirmation from './InterviewConfirmation'
import { StartInterviewLink } from './InterviewHero'

import { interviewEndpoint, interviewHome, interviewModes, resultsUrl, sessionUrl } from '../../services/interviewRoutes'

export default function InterviewHistoryList({ recent = false }) {
  const { t, locale } = useLocale()
  const { request } = useSession()
  const resource = useDemoResource(interviewEndpoint)
  const [additional, setAdditional] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [selected, setSelected] = useState(null)
  const records = [...(resource.data?.sessions ?? []), ...(additional?.sessions ?? [])]
  const visible = recent ? records.slice(0, 5) : records
  const next = (additional ?? resource.data)?.next_offset

  async function loadMore() {
    setBusy(true)
    setError(null)
    try {
      const page = await request(interviewEndpoint + '?offset=' + next)
      setAdditional({ ...page, sessions: [...(additional?.sessions ?? []), ...page.sessions] })
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!selected || busy) return
    setBusy(true)
    setError(null)
    try {
      await request(interviewEndpoint + '/' + encodeURIComponent(selected.id), { method: 'DELETE' })
      setSelected(null)
      setAdditional(null)
      resource.setData({ sessions: resource.data.sessions.filter(({ id }) => id !== selected.id), next_offset: null })
      resource.reload()
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return <section className="interview-section" aria-labelledby="interview-records-title">
    <div className="interview-section-header">
      <h2 id="interview-records-title">{recent ? t('Recent Interviews', '最近的面试') : t('Interview History', '面试历史')}</h2>
      {recent && <Link to={interviewHome + '/history'} className="interview-view-all">
        {t('View all', '查看全部')} <ArrowRight size={16} aria-hidden="true" />
      </Link>}
    </div>
    <RequestState {...resource} retry={resource.reload} />
    {resource.data && (visible.length ? <ul className="interview-history-list">
      {visible.map((session) => {
        const complete = session.status === 'completed'
        const mode = interviewModes[session.mode ?? 'mixed']
        return <li key={session.id} className="interview-history-record">
          <div className="interview-history-record-heading">
            <h3 lang={session.language}>{session.profession.title}</h3>
            <p>{new Date(session.created_at).toLocaleString(locale)} · {session.progress.answered}/{session.progress.total}
              {mode && ' · ' + t(...mode)}
              {session.status === 'paused' && ' · ' + t('Paused', '已暂停')}
              {session.ended_early_at && ' · ' + t('Ended early', '提前结束')}</p>
          </div>
          <div className="interview-history-actions">
            {session.score && <span>{t('Practice score', '练习评分')} {session.score.points}/{session.score.max_points}</span>}
            <Link className="interview-secondary" to={complete ? resultsUrl(session.id) : sessionUrl(session.id)}>
              {complete ? t('View Results', '查看结果') : t('Resume Interview', '继续面试')}
            </Link>
            {!recent && <button type="button" className="interview-secondary interview-history-delete"
              disabled={busy || session.processing} onClick={() => { setError(null); setSelected(session) }}>
              {t('Delete Interview', '删除面试')}
            </button>}
          </div>
        </li>
      })}
    </ul> : <div className="interview-empty">
      <span className="interview-empty-icon"><ClipboardList size={26} aria-hidden="true" /></span>
      <h3>{t('No interviews yet', '暂无面试记录')}</h3>
      <StartInterviewLink />
    </div>)}
    {!recent && next != null && <button className="interview-secondary" disabled={busy} onClick={loadMore}>
      {busy ? t('Loading…', '正在加载…') : t('Load more', '加载更多')}
    </button>}
    {!selected && <RequestState error={error} />}
    {selected && <InterviewConfirmation
      title={t('Delete this interview?', '删除此次面试？')}
      confirmLabel={t('Delete Interview', '删除面试')} cancelLabel={t('Cancel', '取消')}
      busy={busy} onConfirm={remove} onCancel={() => { setSelected(null); setError(null) }}
      error={error && (error.status === 409 ? t('This interview is processing. Try again when it finishes.', '此面试正在处理，请稍后重试。') : apiErrorText(error, t))}>
      {t('The session, answers and feedback will be removed from history and analytics.', '面试、答案和反馈将从历史记录和分析中移除。')}
    </InterviewConfirmation>}
  </section>
}
