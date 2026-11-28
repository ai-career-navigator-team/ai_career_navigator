import { useState } from 'react'
import { Link } from 'react-router-dom'
import DemoPanel, { Recommendations, RequestState } from '../components/career-demo/DemoPanel'
import useDemoResource from '../components/career-demo/useDemoResource'
import { useLocale } from '../lib/locale'
import { useSession } from '../session/session'

const endpoint = '/api/career-match'

export default function CareerMatch() {
  const { t, locale } = useLocale()
  const { request, user } = useSession()
  const resource = useDemoResource(endpoint)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function refresh() {
    setBusy(true)
    setError(null)
    try {
      resource.setData(await request(endpoint + '/refresh', { method: 'POST', body: { language: locale } }))
    } catch (failure) {
      setError(failure)
      if (failure.status === 409) resource.reload()
    } finally {
      setBusy(false)
    }
  }

  const data = resource.data
  const needsTest = resource.error?.status === 404
  return <DemoPanel title={t('AI Career Match', 'AI 职业匹配')}>
    {needsTest ? <p>{t('Complete Career Test to see your matches.', '完成职业测评后即可查看匹配结果。')}{' '}
      <Link to="/career-test">{t('Open Career Test', '打开职业测评')}</Link></p>
      : <RequestState {...resource} retry={resource.reload} />}
    <RequestState error={error} />
    {data && <>
      {data.language !== locale && <p>{t('Saved recommendations keep their original language until refreshed.', '已保存的建议会保留原语言，直到更新为止。')}</p>}
      {!user.is_guest && <button disabled={busy} onClick={refresh}>
        {busy ? t('Updating…', '正在更新…') : t('Update recommendations', '更新职业建议')}
      </button>}
      <h2>{t('Recommended professions', '推荐职业')}</h2>
      <div lang={data.language}><Recommendations data={data} /></div>
      {data.skill_gaps?.prioritized_gaps?.length > 0 && <>
        <h2>{t('Skills to explore', '可以发展的技能')}</h2>
        <ul>{data.skill_gaps.prioritized_gaps.map((gap) => <li key={gap.key}>{gap.name}</li>)}</ul>
      </>}
    </>}
  </DemoPanel>
}
