import mascot from '../assets/dashboard-mascot.gif'
import MySkillsNavigation from '../components/my-skills/MySkillsNavigation'
import MySkillsCard from '../components/my-skills/MySkillsCard'
import { mySkillsSections } from '../components/my-skills/mySkillsSections'
import { useLocale } from '../lib/locale'
import '../styles/my-skills.css'

const destinations = ['/my-skills/profile', '/my-skills/profile#skill-comparison', '/my-skills/development', '/my-skills/explore']
const labels = [
  ['我的技能档案', '管理技能并查看技能反馈。'], ['技能比较', '比较技能并查找差距。'],
  ['技能发展', '发现学习资源并记录进度。'], ['探索技能', '通过职业目录探索所需技能。']
]

export default function MySkills() {
  const { t } = useLocale()
  return <div className="my-skills"><MySkillsNavigation>
    <main className="my-skills__main">
      <section className="my-skills__hero">
        <div><p className="my-skills__label">{t('My Skills', '我的技能')}</p>
          <h1>{t('Develop the skills for your future', '培养面向未来的技能')}</h1>
          <p>{t('Discover your strengths, compare skills, learn at your pace and explore new opportunities.', '发现优势、比较技能，并按自己的节奏学习。')}</p>
        </div>
        <img className="my-skills__mascot" src={mascot} alt="" />
      </section>
      <ul className="my-skills__cards" aria-label={t('My Skills sections', '技能功能')}>
        {mySkillsSections.map((item, index) => <li key={item.path}><MySkillsCard section={{
          ...item, path: destinations[index], title: t(item.title, labels[index][0]), description: t(item.description, labels[index][1])
        }} /></li>)}
      </ul>
    </main>
  </MySkillsNavigation></div>
}
