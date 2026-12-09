import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeftRight, Bookmark, Download, Search } from 'lucide-react'
import { useLocale } from '../../lib/locale'
import { careerText, searchCareers } from '../../lib/careers'
import { useSession } from '../../session/session'
import { RequestState } from '../career-demo/DemoPanel'
import useDemoResource from '../career-demo/useDemoResource'
import { pathId, useMutation } from '../connected/requests'
import { MutationStatus } from '../connected/ConnectedControls'
import { SaveCareerButton } from './CareerLibrary'
import './career-discovery.css'

const endpoint = '/api/career-match/comparisons'

function exportComparison(headings, rows) {
  const escape = (field) => {
    const text = String(field ?? '')
    return '"' + (/^[\s]*[=+\-@]|^[\t\r\n]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"'
  }
  const csv = [headings, ...rows].map(row => row.map(escape).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'career-comparison.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function roleSkills(role, locale) {
  const pulse = role.market_pulse
  return pulse?.translations?.[locale]?.key_skills ?? pulse?.key_skills ?? []
}

export function ProfessionDetails({ id }) {
  const { locale, t } = useLocale()
  const detail = useDemoResource('/api/careers/' + pathId(id))
  const role = detail.data
  const text = role && careerText(role, locale)
  return <section className="my-matches-workspace career-discovery">
    <Link className="my-matches-breadcrumbs" to="/career-match/explore-careers">{t('Back to Explore Careers', '返回探索职业')}</Link>
    <RequestState {...detail} retry={detail.reload} />
    {role && <article className="career-discovery-card">
      <h1>{text.title}</h1><p>{text.field}</p><p>{text.summary}</p>
      <h2>{t('Key skills', '关键技能')}</h2>
      <ul>{roleSkills(role, locale).map((name) => <li key={name}>{name}</li>)}</ul>
      <div className="connected-tools">
        <SaveCareerButton career={role} />
        <Link to={'/career-match/compare-careers?career=' + id}>{t('Add to comparison', '加入比较')}</Link>
        <Link to={'/job-finder/explore?profession_slug=' + pathId(role.slug)}>{t('Find opportunities', '查找职业机会')}</Link>
      </div>
    </article>}
  </section>
}

export default function CareerComparison() {
  const { locale, t } = useLocale()
  const { user } = useSession()
  const [params] = useSearchParams()
  const [selected, setSelected] = useState(() => /^[1-9]\d{0,9}$/.test(params.get('career') ?? '') ? [Number(params.get('career'))] : [])
  const [query, setQuery] = useState('')
  const [result, setResult] = useState(null)
  const catalog = useDemoResource('/api/careers?view=picker')
  const saved = useDemoResource(user.is_guest ? null : endpoint)
  const compare = useMutation()
  const persist = useMutation()
  const catalogEntries = catalog.data ?? []
  const titles = new Map(catalogEntries.map(role => [role.id, careerText(role, locale).title]))
  const valid = selected.filter(id => titles.has(id))
  const choices = query.trim() ? searchCareers(catalogEntries, query, locale, 16) : catalogEntries.slice(0, 16)

  function load(ids, includeAi = false) {
    void compare.run(async (request) => {
      const roles = await Promise.all(ids.map(id => request('/api/careers/' + pathId(id))))
      const gaps = user.is_guest ? null : await request('/api/skills/compare', {
        method: 'POST', body: { career_ids: ids, language: locale, include_ai: includeAi }
      })
      setResult({ roles, gaps, language: locale })
    })
  }

  function select(id) {
    setResult(null)
    setSelected((previous) => previous.includes(id) ? previous.filter(value => value !== id) :
      previous.length < 3 ? [...previous, id] : previous)
  }

  const rows = result && [
    [t('Career field', '职业领域'), ...result.roles.map(role => careerText(role, locale).field)],
    [t('Overview', '概览'), ...result.roles.map(role => careerText(role, locale).summary)],
    [t('Key skills', '关键技能'), ...result.roles.map(role => roleSkills(role, locale).join(t(', ', '、')))]
  ]
  const headings = result && [t('Dimension', '比较维度'), ...result.roles.map(role => careerText(role, locale).title)]
  const comparedIds = result?.roles.map(({ id }) => id)

  return <section className="my-matches-workspace career-discovery">
    <Link className="my-matches-breadcrumbs" to="/career-match">{t('Back to Career Match', '返回职业匹配')}</Link>
    <header className="career-discovery-intro"><ArrowLeftRight aria-hidden="true" />
      <h1>{t('Compare Careers', '比较职业')}</h1>
      <p>{t('Compare two or three professions using the career catalog and your saved skills.', '使用职业目录和已保存的技能比较两个或三个职业。')}</p>
    </header>
    <section className="career-discovery-card">
      <label><Search size={17} aria-hidden="true" /> {t('Search professions', '搜索职业')}
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <RequestState {...catalog} retry={catalog.reload} />
      {valid.length > 0 && <ul className="career-discovery-chips">{valid.map(id => <li key={id}>
        <button onClick={() => select(id)} disabled={compare.busy}>{titles.get(id)} ×</button>
      </li>)}</ul>}
      <ul className="career-discovery-options">{choices.map(({ id }) => <li key={id}><label>
        <input type="checkbox" checked={valid.includes(id)} disabled={compare.busy || (valid.length === 3 && !valid.includes(id))}
          onChange={() => select(id)} /> {titles.get(id)}
      </label></li>)}</ul>
      {catalog.data && choices.length === 0 && <p>{t('No matching professions.', '没有匹配的职业。')}</p>}
      <button disabled={valid.length < 2 || compare.busy} onClick={() => load(valid)}>
        {compare.busy ? t('Comparing…', '正在比较…') : t('Compare selected careers', '比较所选职业')}
      </button>
      <RequestState error={compare.error} />
    </section>
    {result && <section className="career-discovery-card">
      <h2>{t('Comparison results', '比较结果')}</h2>
      <div className="career-discovery-table"><table>
        <thead><tr>{headings.map((heading, index) => <th scope="col" key={index}>{heading}</th>)}</tr></thead>
        <tbody>{rows.map(([label, ...items]) => <tr key={label}><th scope="row">{label}</th>
          {items.map((item, index) => <td key={index}>{item || '—'}</td>)}</tr>)}</tbody>
      </table></div>
      {result.gaps && result.language === locale && <>
        <h3>{t('Skills to develop', '可以发展的技能')}</h3>
        {result.gaps.prioritized_gaps.length === 0
          ? <p>{t('No gaps identified from recorded skills and catalog data.', '根据已记录的技能和目录数据，未发现技能差距。')}</p>
          : <ul>{result.gaps.prioritized_gaps.slice(0, 12).map(gap => <li key={gap.key}>{gap.name}</li>)}</ul>}
        {result.gaps.guidance?.status === 'ai' && <ul>{result.gaps.guidance.recommendations.map(({ skill_key, action }) =>
          <li key={skill_key}>{action}</li>)}</ul>}
        {result.gaps.guidance?.status === 'fallback' && <p role="status">
          {t('The AI service is unavailable. Use the catalog comparison to plan your next step.', 'AI 服务暂不可用。你仍可以参考目录比较来规划下一步。')}
        </p>}
      </>}
      <div className="connected-tools">
        <button onClick={() => exportComparison(headings, rows)}><Download size={16} aria-hidden="true" /> {t('Export comparison', '导出比较')}</button>
        {!user.is_guest && <>
          <button disabled={compare.busy} onClick={() => load(comparedIds, true)}>{t('Get AI skill guidance', '获取 AI 技能建议')}</button>
          <button disabled={persist.busy} onClick={() => persist.run(async (request) => {
            await request(endpoint, { method: 'POST', body: { career_ids: comparedIds } })
            saved.reload()
          })}><Bookmark size={16} aria-hidden="true" /> {t('Save comparison', '保存比较')}</button>
        </>}
      </div>
      <MutationStatus mutation={persist} />
    </section>}
    {!user.is_guest && <section className="career-discovery-card">
      <h2>{t('Saved comparisons', '已保存的比较')}</h2>
      <RequestState {...saved} retry={saved.reload} />
      {saved.data?.comparisons.length === 0 && <p>{t('No saved comparisons yet.', '暂无已保存的比较。')}</p>}
      <ul>{saved.data?.comparisons.map(({ id, career_ids: ids }) => <li key={id}>
        <button disabled={compare.busy || ids.some(id => !titles.has(id))} onClick={() => { setSelected(ids); load(ids) }}>
          {ids.map(id => titles.get(id) ?? t('Unavailable profession', '职业已不可用')).join(' · ')}
        </button>{' '}
        <button disabled={persist.busy} onClick={() => persist.run(async (request) => {
          await request(endpoint + '/' + pathId(id), { method: 'DELETE' })
          saved.reload()
        })}>{t('Remove saved comparison', '移除已保存的比较')}</button>
      </li>)}</ul>
      {saved.data?.next_offset !== null && saved.data?.next_offset !== undefined &&
        <button disabled={persist.busy} onClick={() => persist.run(async (request) => {
          const next = await request(endpoint + '?offset=' + saved.data.next_offset)
          saved.setData({ ...next, comparisons: [...saved.data.comparisons, ...next.comparisons] })
        })}>{t('Load more', '加载更多')}</button>}
      <RequestState error={persist.error} />
    </section>}
  </section>
}
