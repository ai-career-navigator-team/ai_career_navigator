import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import MySkillsNavigation from '../components/my-skills/MySkillsNavigation'
import AssessmentHeader from '../components/my-skills/assessment/AssessmentHeader'
import SkillCollectionStatus from '../components/my-skills/profile/SkillCollectionStatus'
import useSkillCollection from '../components/my-skills/profile/useSkillCollection'
import { getProficiencyDefinition, SKILL_CATEGORIES, SKILL_PROFICIENCY_LEVELS } from '../components/my-skills/profile/skillDefinitions.js'
import { getSkillProficiency } from '../components/my-skills/profile/skillModel.js'
import { selectVisibleSkills } from '../components/my-skills/profile/skillListQuery.js'
import { skillLabel } from '../components/my-skills/skillLabels.js'
import { useLocale } from '../lib/locale'
import '../styles/my-skills.css'
import '../styles/my-skill-profile.css'
import '../styles/skill-assessment.css'

const comparisonPath = '/my-skills/comparison/compare'
const modes = {
  'skill-vs-skill': {
    labels: ['Skill vs Skill', '技能对比'],
    description: ['Compare the recorded proficiency of two or more skills.', '比较两项或更多已记录技能的熟练度。'],
    min: 2
  },
  'current-vs-target': {
    labels: ['Current vs Target Level', '当前与目标等级'],
    description: ['See the gap between your current level and a target you choose.', '查看当前等级与你选择的目标等级之间的差距。'],
    min: 1
  },
  'self-reported-vs-assessed': {
    labels: ['Self-Reported vs Assessed', '自评与实操评估'],
    description: ['Compare your self-reported level with your recorded practical assessment.', '比较自评等级和已记录的实操评估等级。'],
    min: 1
  }
}

function ComparisonSelection({ mode }) {
  const { t } = useLocale()
  const { skills, error, retry } = useSkillCollection()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [selection, setSelection] = useState([])
  const [target, setTarget] = useState('')
  const targetMode = mode === 'current-vs-target'
  const assessmentMode = mode === 'self-reported-vs-assessed'
  const eligible = (skills ?? []).filter(skill => assessmentMode
    ? getProficiencyDefinition(skill.proficiency) && getProficiencyDefinition(skill.assessment?.proficiency)
    : getSkillProficiency(skill).level)
  const visible = selectVisibleSkills(eligible, { search, category })
  const selected = selection.map(id => eligible.find(skill => skill.id === id)).filter(Boolean)
  const targetLevel = getProficiencyDefinition(target)

  function toggle(id) {
    setSelection(previous => targetMode ? [id]
      : previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id])
  }

  return <>
    <section className="skill-profile__panel skill-assessment__setup skill-workspace">
      <h2>{t(...modes[mode].labels)}</h2>
      <p>{t(...modes[mode].description)}</p>
      {!skills && <SkillCollectionStatus error={error} retry={retry} />}
      {skills && <>
        <div className="connected-tools">
          <label>{t('Search skills', '搜索技能')}
            <input type="search" value={search} onChange={event => setSearch(event.target.value)} />
          </label>
          <label>{t('Skill category', '技能类别')}
            <select value={category} onChange={event => setCategory(event.target.value)}>
              <option value="">{t('All categories', '所有类别')}</option>
              {SKILL_CATEGORIES.map(item => <option key={item.id} value={item.id}>{skillLabel(t, item.label)}</option>)}
            </select>
          </label>
        </div>
        {eligible.length === 0 && <p>{assessmentMode
          ? t('Add a self-rating and complete a practical assessment to compare both ratings.', '添加自评并完成实操评估后即可比较。')
          : t('Record a proficiency level in your skill profile first.', '请先在技能档案中记录熟练度。')}</p>}
        {eligible.length > 0 && visible.length === 0 && <p role="status">{t('No skills match these filters.', '没有符合筛选条件的技能。')}</p>}
        {visible.length > 0 && <fieldset>
          <legend>{t('Select skills to compare', '选择要比较的技能')}</legend>
          {visible.map(skill => <label className="skill-profile__field" key={skill.id}>
            <span><input type={targetMode ? 'radio' : 'checkbox'} name="comparison-skills"
              checked={selection.includes(skill.id)} onChange={() => toggle(skill.id)} /> {skill.name}</span>
          </label>)}
        </fieldset>}
        {targetMode && selected.length > 0 && <label>{t('Target level', '目标等级')}
          <select value={target} onChange={event => setTarget(event.target.value)}>
            <option value="">{t('Choose a target level', '选择目标等级')}</option>
            {SKILL_PROFICIENCY_LEVELS.map(level => <option key={level.rank} value={level.label}>{skillLabel(t, level.label)}</option>)}
          </select>
        </label>}
        {selected.length > 0 && <div className="connected-tools">
          <p role="status">{t(`${selected.length} selected`, `已选择 ${selected.length} 项`)}</p>
          <button type="button" onClick={() => setSelection([])}>{t('Clear selection', '清除选择')}</button>
        </div>}
      </>}
    </section>
    {selected.length >= modes[mode].min && (!targetMode || targetLevel) && <section className="skill-profile__panel skill-workspace">
      <h2>{t('Comparison results', '比较结果')}</h2>
      <ul>{selected.map(skill => {
        const current = getSkillProficiency(skill)
        const level = getProficiencyDefinition(current.level)
        return <li key={skill.id}>
          <h3>{skill.name}</h3>
          {assessmentMode ? <dl>
            <dt>{t('Self-reported', '自评')}</dt><dd>{skillLabel(t, skill.proficiency)}</dd>
            <dt>{t('Assessed', '实操评估')}</dt><dd>{skillLabel(t, skill.assessment.proficiency)}</dd>
          </dl> : <>
            <p>{skillLabel(t, level.label)} · {level.rank}/5 · {skillLabel(t, current.source)}</p>
            {targetMode && <p>{t('Target', '目标')} {targetLevel.rank}/5 · {targetLevel.rank > level.rank
              ? t(`${targetLevel.rank - level.rank} levels to go`, `还差 ${targetLevel.rank - level.rank} 级`)
              : t('Target reached', '已达到目标')}</p>}
          </>}
        </li>
      })}</ul>
    </section>}
  </>
}

export default function SkillComparisonFlow({ select = false }) {
  const { t } = useLocale()
  const [params] = useSearchParams()
  const requested = params.get('type')
  const mode = Object.hasOwn(modes, requested) ? requested : null
  return <div className="my-skills"><MySkillsNavigation>
    <main className="my-skills__main skill-profile skill-workspace">
      <AssessmentHeader title={select ? t('Select skills', '选择技能') : t('Compare Skills', '比较技能')}
        backTo={select ? comparisonPath : '/my-skills/comparison'}
        backLabel={select ? t('Choose comparison type', '选择比较类型') : t('Back to Skill Comparison', '返回技能比较')} />
      {select && mode ? <ComparisonSelection key={mode} mode={mode} /> :
        <section className="skill-profile__panel skill-assessment__setup skill-workspace">
          <h2>{t('Choose a comparison type', '选择比较类型')}</h2>
          <ul>{Object.entries(modes).map(([key, definition]) => <li key={key}>
            <Link to={comparisonPath + '/select?type=' + key}>{t(...definition.labels)}</Link>
            <p>{t(...definition.description)}</p>
          </li>)}</ul>
        </section>}
    </main>
  </MySkillsNavigation></div>
}
