import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, ClipboardCheck, Layers, Plus, ArrowRightLeft, Compass, GraduationCap, UserRound } from 'lucide-react'
import SkillComparison from '../components/my-skills/SkillComparison'
import MySkillsCard from '../components/my-skills/MySkillsCard'
import MySkillsNavigation from '../components/my-skills/MySkillsNavigation'
import { RequestState } from '../components/career-demo/DemoPanel'
import useDemoResource from '../components/career-demo/useDemoResource'
import { useLocale } from '../lib/locale'
import { useSession } from '../session/session'
import mascot from '../assets/dashboard-mascot.gif'
import '../styles/my-skills.css'
import '../styles/my-skill-profile.css'

const endpoint = '/api/skills'
const levels = [
  ['Beginner', '入门'], ['Elementary', '初级'], ['Intermediate', '中级'], ['Advanced', '高级'], ['Expert', '专家']
]

function SkillEditor({ skill, saving, onSave, onCancel }) {
  const { t } = useLocale()
  const [name, setName] = useState(skill?.name ?? '')
  const [notes, setNotes] = useState(skill?.notes ?? '')
  const [level, setLevel] = useState(skill?.self_assessment?.level ?? '')
  return <form className="skill-profile__panel add-skill-dialog" onSubmit={(event) => {
    event.preventDefault()
    if (!saving && name.trim()) onSave({
      name: name.trim(), notes: notes.trim() || null, self_assessed_level: level === '' ? null : Number(level)
    })
  }}>
    <h2>{skill ? t('Edit Skill', '编辑技能') : t('Add Skill', '添加技能')}</h2>
    <fieldset disabled={saving}>
      <div className="add-skill-dialog__field">
        <label htmlFor="skill-name">{t('Skill Name', '技能名称')}</label>
        <input id="skill-name" value={name} maxLength={100} required
          readOnly={Boolean(skill?.practical_assessment)} onChange={(event) => setName(event.target.value)} />
      </div>
      <div className="add-skill-dialog__field">
        <label htmlFor="skill-level">{t('Self-reported proficiency', '自评水平')}</label>
        <select id="skill-level" value={level} onChange={(event) => setLevel(event.target.value)}>
          <option value="">{t('Not rated', '未评级')}</option>
          {levels.map(([en, zh], index) => <option key={en} value={index + 1}>{t(en, zh)}</option>)}
        </select>
      </div>
      <div className="add-skill-dialog__field">
        <label htmlFor="skill-notes">{t('Notes', '备注')}</label>
        <textarea id="skill-notes" value={notes} maxLength={1000} onChange={(event) => setNotes(event.target.value)} />
      </div>
      <div className="skill-dialog__actions">
        <button type="button" onClick={onCancel}>{t('Cancel', '取消')}</button>
        <button type="submit" disabled={!name.trim()}>{t('Save Skill', '保存技能')}</button>
      </div>
    </fieldset>
  </form>
}

function SkillProfile() {
  const { t } = useLocale()
  const { request } = useSession()
  const resource = useDemoResource(endpoint)
  const [editor, setEditor] = useState(null)
  const [query, setQuery] = useState('')
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const skills = resource.data?.skills
  const visible = skills?.filter(({ name }) => name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  const label = (level) => levels[level - 1] ? t(...levels[level - 1]) : t('Not rated', '未评级')

  async function mutate(method, id, body) {
    if (saving) return
    setSaving(true)
    setError(null)
    try {
      const response = await request(id ? endpoint + '/' + id : endpoint, { method, body })
      const next = method === 'DELETE' ? skills.filter((skill) => skill.id !== id)
        : method === 'PATCH' ? skills.map((skill) => skill.id === id ? { ...skill, ...response.skill } : skill)
          : [...skills, response.skill]
      resource.setData({ skills: next })
      setEditor(null)
    } catch (failure) {
      setError(failure)
    } finally {
      setSaving(false)
    }
  }

  return <main className="my-skills__main skill-profile">
    <div className="skill-profile__intro">
      <Link className="skill-profile__back" to="/my-skills">{t('Back to My Skills', '返回我的技能')}</Link>
      <h1>{t('My Skill Profile', '我的技能档案')}</h1>
      <p>{t('Discover your strengths and understand your professional abilities.', '了解自身优势与职业能力。')}</p>
    </div>
    <RequestState {...resource} retry={resource.reload} />
    {skills && <>
      <section className="skill-profile__panel">
        <h2>{t('Skill Overview', '技能概览')}</h2>
        <div className="skill-profile__metrics">
          <p><Layers aria-hidden="true" /> {t('Total Skills', '技能总数')} <strong>{skills.length}</strong></p>
          <p><ClipboardCheck aria-hidden="true" /> {t('Assessed Skills', '已评估技能')} <strong>{skills.filter((skill) => skill.practical_assessment).length}</strong></p>
          <p><Award aria-hidden="true" /> {t('Advanced Skills', '高级技能')} <strong>{skills.filter((skill) =>
            (skill.practical_assessment?.level ?? skill.self_assessment?.level) >= 4).length}</strong></p>
        </div>
      </section>
      {editor && <SkillEditor key={editor.id ?? 'new'} skill={editor.id ? editor : null} saving={saving}
        onCancel={() => { setEditor(null); setError(null) }}
        onSave={(fields) => mutate(editor.id ? 'PATCH' : 'POST', editor.id, fields)} />}
      {saving && <p role="status">{t('Saving changes…', '正在保存更改…')}</p>}
      {error?.message === 'This skill already exists'
        ? <p role="alert">{t('This skill is already on your list.', '该技能已在列表中。')}</p>
        : <RequestState error={error} />}
      <section className="skill-profile__panel">
        <div className="skill-profile__list-heading">
          <h2>{t('My Skills', '我的技能')}</h2>
          <button type="button" className="skill-profile__add" disabled={saving} onClick={() => { setEditor({}); setError(null) }}>
            <Plus size={17} aria-hidden="true" /> {t('Add Skill', '添加技能')}
          </button>
        </div>
        <label className="add-skill-dialog__field">{t('Search skills', '搜索技能')}
          <input value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        {!visible.length && <p>{query ? t('No matching skills', '没有匹配的技能') : t('No skills added yet', '尚未添加技能')}</p>}
        <ul className="skill-profile__skill-list">{visible.map((skill) => <li className="skill-profile__skill-card" key={skill.id}>
          <div><h3>{skill.name}</h3>{skill.notes && <p>{skill.notes}</p>}</div>
          <p>{t('Self-reported', '自评')} · {label(skill.self_assessment?.level)}</p>
          {skill.practical_assessment && <p>{t('Practically assessed', '实操评估')} · {label(skill.practical_assessment.level)}</p>}
          <div className="skill-dialog__actions">
            <button type="button" disabled={saving} onClick={() => { setEditor(skill); setError(null) }}>{t('Edit', '编辑')}</button>
            <button type="button" disabled={saving} onClick={() => {
              if (window.confirm(t('Remove this skill?', '删除此技能？'))) void mutate('DELETE', skill.id)
            }}>{t('Remove', '删除')}</button>
          </div>
        </li>)}</ul>
      </section>
      <SkillComparison skills={skills} />
      <section className="skill-profile__panel">
        <Link to="/learning-hub?view=practice">{t('Browse practical challenges', '浏览实践挑战')}</Link>
        <h2>{t('Skill Assessment', '技能评估')}</h2>
        <p>{t('Practical challenges track submissions and feedback separately. A challenge submission does not assign a skill rating.',
          '实践挑战单独记录提交和反馈。提交挑战不会自动授予技能评级。')}</p>
      </section>
    </>}
  </main>
}

export default function MySkills({ profile = false }) {
  const { t } = useLocale()
  const cards = [
    { path: '/my-skills/profile', title: t('My Skill Profile', '我的技能档案'), description: t('Manage and assess your skills.', '管理和评估你的技能。'), icon: UserRound },
    { path: '/my-skills/profile#skill-comparison', title: t('Skill Comparison', '技能比较'), description: t('Compare skills and identify gaps.', '比较技能并找出差距。'), icon: ArrowRightLeft },
    { path: '/roadmap', title: t('Skill Development', '技能发展'), description: t('Build your learning journey.', '制定你的学习旅程。'), icon: GraduationCap },
    { path: '/learning-hub?view=practice', title: t('Explore Skills', '探索技能'), description: t('Discover resources and practice opportunities.', '发现学习资源和实践机会。'), icon: Compass }
  ]
  return <div className="my-skills"><MySkillsNavigation>
    {profile ? <SkillProfile /> : <main className="my-skills__main">
      <section className="my-skills__hero">
        <div><p className="my-skills__label">{t('My Skills', '我的技能')}</p>
          <h1>{t('Develop the skills for your future', '培养面向未来的技能')}</h1>
          <p>{t('Discover your strengths and keep track of the skills you are developing.', '发现自身优势，记录正在培养的技能。')}</p>
        </div>
        <img className="my-skills__mascot" src={mascot} alt="" />
      </section>
      <ul className="my-skills__cards">{cards.map((section) => <li key={section.path}><MySkillsCard section={section} /></li>)}</ul>
    </main>}
  </MySkillsNavigation></div>
}
