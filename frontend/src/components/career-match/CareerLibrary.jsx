import { useState } from 'react'
import { Link } from 'react-router-dom'
import { careerText } from '../../lib/careers'
import { useLocale } from '../../lib/locale'
import { useSession } from '../../session/session'
import { RequestState } from '../career-demo/DemoPanel'
import useDemoResource from '../career-demo/useDemoResource'
import { MutationStatus } from '../connected/ConnectedControls'
import { pathId, useMutation } from '../connected/requests'

const savedEndpoint = '/api/careers/saved'

export function SaveCareerButton({ career }) {
  const { t } = useLocale()
  const { user } = useSession()
  const mutation = useMutation()
  if (user.is_guest || !career.slug) return null
  return <div>
    <button type="button" disabled={mutation.busy || mutation.saved} onClick={() => mutation.run((request) =>
      request(savedEndpoint + '/' + pathId(career.slug), { method: 'PUT' })
    )}>{mutation.saved ? t('Career saved', '职业已收藏') : t('Save career', '收藏职业')}</button>
    <RequestState error={mutation.error} />
  </div>
}

export function SavedCareers() {
  const { t, locale } = useLocale()
  const { user } = useSession()
  const saved = useDemoResource(user.is_guest ? null : savedEndpoint)
  const mutation = useMutation()
  return <section className="my-matches-workspace">
    <Link className="my-matches-breadcrumbs" to="/career-match">{t('Back to Career Match', '返回职业匹配')}</Link>
    <h1>{t('Saved Careers', '已保存职业')}</h1>
    {user.is_guest ? <Link to="/signup">{t('Create an account to save careers.', '创建账户以收藏职业。')}</Link> : <>
      <RequestState {...saved} retry={saved.reload} />
      <MutationStatus mutation={mutation} />
      {saved.data?.saved_careers.length === 0 && <p>{t('No saved careers yet.', '暂无已收藏的职业。')}</p>}
      <ul className="my-matches-results">{saved.data?.saved_careers.map(({ career }) => {
        const { title, summary } = careerText(career, locale)
        return <li className="my-matches-card" key={career.slug}>
          <h2>{title}</h2>
          {summary && <p>{summary}</p>}
          {!career.is_active && <p>{t('Retired from the catalog', '已从目录中停用')}</p>}
          <button disabled={mutation.busy} onClick={() => mutation.run(async (request) => {
            await request(savedEndpoint + '/' + pathId(career.slug), { method: 'DELETE' })
            saved.reload()
          })}>{t('Remove saved career', '移除收藏职业')}</button>
        </li>
      })}</ul>
      {saved.data?.next_offset != null && <button disabled={mutation.busy} onClick={() => mutation.run(async (request) => {
        const next = await request(savedEndpoint + '?offset=' + saved.data.next_offset)
        saved.setData({ ...next, saved_careers: [...saved.data.saved_careers, ...next.saved_careers] })
      })}>{t('Load more', '加载更多')}</button>}
    </>}
  </section>
}

export function AcademicExplorer() {
  const { t, locale } = useLocale()
  const [query, setQuery] = useState('')
  const record = useDemoResource('/api/careers/academic-directions?' + new URLSearchParams({ language: locale, ...(query ? { q: query } : {}) }))
  return <section>
    <h2>{t('Academic fields', '大学专业领域')}</h2>
    <form className="connected-form" onSubmit={(event) => {
      event.preventDefault()
      const next = new FormData(event.currentTarget).get('q').trim()
      if (next === query) record.reload()
      else setQuery(next)
    }}>
      <label>{t('Search academic fields', '搜索大学专业领域')}<input name="q" maxLength={120} /></label>
      <button disabled={record.loading}>{t('Search fields', '搜索领域')}</button>
    </form>
    <RequestState {...record} retry={record.reload} />
    {record.data?.academic_directions.length === 0 && <p>{t('No matching fields.', '没有匹配的领域。')}</p>}
    <ul className="my-matches-results">{record.data?.academic_directions.map((direction) => <li className="my-matches-card" key={direction.slug}>
      <h3>{direction.title}</h3><p>{direction.summary}</p>
      <p>{direction.related_professions.map(({ title }) => title).join(t(', ', '、'))}</p>
    </li>)}</ul>
  </section>
}
