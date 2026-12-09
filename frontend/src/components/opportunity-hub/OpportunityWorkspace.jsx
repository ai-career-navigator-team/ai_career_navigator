import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, Contact, FileText, MessageSquareText } from 'lucide-react'
import { useLocale } from '../../lib/locale'
import { useSession } from '../../session/session'
import useDemoResource from '../career-demo/useDemoResource'
import { RequestState } from '../career-demo/DemoPanel'
import { ExternalLink, MutationStatus } from '../connected/ConnectedControls'
import { pathId, useMutation } from '../connected/requests'
import useCVExitProtection from '../cv-builder/create-cv/useCVExitProtection'
import './opportunity-workspace.css'

const sections = {
  organizations: {
    title: ['Saved organizations', '已保存的组织'], icon: Building2, fields: [
      ['website', 'Website or registry link', '网站或注册库链接', 'url', 2048],
      ['location', 'Location', '地点', 'text', 160],
      ['notes', 'Notes', '备注', 'textarea', 4000]
    ]
  },
  contacts: {
    title: ['Saved contacts', '已保存的联系人'], icon: Contact, fields: [
      ['role', 'Role', '职务', 'text', 160],
      ['organization', 'Organization', '组织', 'text', 200],
      ['website', 'Public profile link', '公开资料链接', 'url', 2048],
      ['notes', 'Notes', '备注', 'textarea', 4000]
    ]
  },
  messages: {
    title: ['Networking drafts', '人脉消息草稿'], icon: MessageSquareText, fields: [
      ['recipient', 'Recipient', '收件人', 'text', 160],
      ['organization', 'Organization', '组织', 'text', 200],
      ['content', 'Message draft', '消息草稿', 'textarea', 5000]
    ]
  },
  analyses: { title: ['Saved opportunity analyses', '已保存的机会分析'], icon: FileText, fields: [] }
}

function WorkspaceEditor({ kind, fields, record, saving, onSave, onClose }) {
  const { t } = useLocale()
  const [dirty, setDirty] = useState(false)
  const [content, setContent] = useState(record?.details.content ?? '')
  const canLeave = useCVExitProtection(dirty, saving)
  const message = kind === 'messages'

  function draft(event) {
    const form = event.currentTarget.form
    const data = new FormData(form)
    const person = data.get('recipient').trim()
    const organization = data.get('organization').trim()
    const greeting = person ? t(`Hello ${person},`, `${person}，你好！`) : t('Hello,', '你好！')
    const purpose = organization ? t(
      `I’m exploring career opportunities at ${organization}. Would you be open to a short conversation about your experience there?`,
      `我正在了解 ${organization} 的职业机会。请问你是否愿意简单分享一下在那里的工作经历？`
    ) : t('I’m exploring this career area. Would you be open to a short conversation about your experience?',
      '我正在探索这个职业方向。请问你是否愿意简单分享一下相关经历？')
    setContent([greeting, '', purpose, '', t('Thank you for your time.', '感谢你抽出时间！')].join('\n'))
    setDirty(true)
  }

  return <form className="connected-form opportunity-record-editor" onChange={() => setDirty(true)} onSubmit={event => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const details = Object.fromEntries(fields.map(([name]) => [name, form.get(name).trim() || null]))
    onSave({ title: form.get('title').trim(), details }, () => setDirty(false))
  }}>
    <fieldset disabled={saving}>
      <label>{message ? t('Draft title', '草稿标题') : t('Name', '名称')}
        <input name="title" required maxLength={200} defaultValue={record?.title} />
      </label>
      {fields.map(([name, en, zh, type, max]) => <label key={name}>{t(en, zh)}
        {name === 'content' ? <textarea name={name} value={content} required maxLength={max}
          onChange={event => setContent(event.target.value)} />
          : type === 'textarea' ? <textarea name={name} defaultValue={record?.details[name]} maxLength={max} />
            : <input name={name} type={type} defaultValue={record?.details[name]} maxLength={max} />}
      </label>)}
      <div className="connected-tools">
        {message && <button type="button" onClick={draft}>{t('Draft a networking message', '起草人脉消息')}</button>}
        <button>{record ? t('Save changes', '保存更改') : t('Save to my account', '保存到账户')}</button>
        <button type="button" onClick={() => { if (canLeave()) onClose() }}>{t('Cancel', '取消')}</button>
      </div>
    </fieldset>
  </form>
}

function AnalysisSummary({ result }) {
  const { t } = useLocale()
  return <div lang={result.language}>
    {result.opportunity.url && <ExternalLink url={result.opportunity.url}>{t('Open source', '打开来源')}</ExternalLink>}
    <p>{result.personalization.status === 'ai' ? t('AI-assisted analysis', 'AI 辅助分析') : t('Evidence-based analysis', '基于证据的分析')}</p>
    <h4>{t('Matched skills', '匹配的技能')}</h4>
    <p>{result.matched_skills.map(skill => skill.name).join(t(', ', '、')) || '—'}</p>
    <h4>{t('Skills to verify', '待核实技能')}</h4>
    <p>{result.skills_to_verify.join(t(', ', '、')) || '—'}</p>
    <h4>{t('Application action plan', '申请行动计划')}</h4>
    <ol>{result.recommendations.map(item => <li key={item.action}>{item.text}</li>)}</ol>
  </div>
}

export default function OpportunityWorkspace({ kind }) {
  const { t, locale } = useLocale()
  const { user } = useSession()
  const { title, icon: Icon, fields } = sections[kind]
  const base = '/api/jobs/workspace/' + kind
  const library = useDemoResource(user.is_guest ? null : base)
  const mutation = useMutation()
  const [editing, setEditing] = useState(null)

  function save(body, success) {
    const id = editing.id
    void mutation.run(async (request) => {
      await request(id ? base + '/' + pathId(id) : base, {
        method: id ? 'PATCH' : 'POST',
        body: id ? { ...body, revision: editing.revision } : body
      })
      success()
      setEditing(null)
      library.reload()
    })
  }

  if (user.is_guest) return <Link to="/signup">{t('Create an account to use this workspace.', '创建账户以使用此工作区。')}</Link>
  return <section className="opportunity-records">
    <header><Icon aria-hidden="true" /><h2>{t(...title)}</h2></header>
    {kind === 'messages' && <p>{t('Save and edit drafts for manual review before sending them yourself.', '保存并编辑草稿，审核后由你自行发送。')}</p>}
    <div className="connected-tools">
      {kind === 'organizations' && <Link to="/job-finder/organizations">{t('Explore the organization registry', '探索组织注册库')}</Link>}
      {kind === 'analyses' ? <Link to="/job-finder/analyzer">{t('Analyze an opportunity', '分析机会')}</Link>
        : !editing && <button onClick={() => setEditing({})}>{kind === 'messages' ? t('New draft', '新建草稿') : t('Add record', '添加记录')}</button>}
    </div>
    {editing && <WorkspaceEditor key={editing.id ?? 'new'} kind={kind} fields={fields} record={editing.id ? editing : null}
      saving={mutation.busy} onSave={save} onClose={() => setEditing(null)} />}
    <MutationStatus mutation={mutation} />
    <RequestState {...library} retry={library.reload} />
    {library.data?.records.length === 0 && <p>{t('No records saved yet.', '暂无已保存记录。')}</p>}
    <ul className="opportunity-record-grid">{library.data?.records.map(record => <li key={record.id}>
      <h3>{record.title}</h3><time dateTime={record.updated_at}>{new Date(record.updated_at).toLocaleDateString(locale)}</time>
      {kind === 'analyses' ? <details><summary>{t('Open analysis', '打开分析')}</summary>
        <AnalysisSummary result={record.details} /></details> : <>
        {fields.map(([key, en, zh, type]) => record.details[key] && <div key={key}>
          <strong>{t(en, zh)} </strong>
          {type === 'url' ? <ExternalLink url={record.details[key]}>{t('Open link', '打开链接')}</ExternalLink>
            : <p>{record.details[key]}</p>}
        </div>)}
        <button disabled={Boolean(editing)} onClick={() => setEditing(record)}>{t('Edit', '编辑')}</button>
      </>}
      <button disabled={mutation.busy || Boolean(editing)} onClick={() => {
        if (!window.confirm(t('Delete this saved record?', '删除此已保存记录？'))) return
        void mutation.run(async (request) => {
          await request(base + '/' + pathId(record.id), { method: 'DELETE' })
          library.reload()
        })
      }}>{t('Delete', '删除')}</button>
    </li>)}</ul>
    {library.data?.next_offset != null && <button disabled={mutation.busy} onClick={() => mutation.run(async (request) => {
      const next = await request(base + '?offset=' + library.data.next_offset)
      library.setData({ ...next, records: [...library.data.records, ...next.records] })
    })}>{t('Load more', '加载更多')}</button>}
  </section>
}
