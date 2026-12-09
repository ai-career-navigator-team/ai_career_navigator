import { BookOpen, Users, Target, Telescope, Gem, User, ShieldCheck, Layers, Sprout, Zap, Rocket } from 'lucide-react'
import Navbar from '../components/Navbar'
import WaveBackground from '../components/WaveBackground'
import { useLocale } from '../lib/locale'
import '../styles/about-page.css'

const sections = [
  ['Our Story', '我们的故事', BookOpen, 'purple',
    'We are international students at Huazhong University of Science and Technology. We created AI Career after facing uncertainty about our own futures and entering a competition. We wanted one trusted place to explore possibilities, plan a path and move forward with confidence.',
    '我们是华中科技大学的国际学生。面对对未来的迷茫，我们在参加比赛时创立了 AI Career，希望打造一个值得信赖的平台，让大家探索职业方向、规划道路并自信地迈出下一步。'],
  ['Who We Are', '我们是谁', Users, 'blue',
    'AI Career brings career exploration, planning and professional growth together in an AI-powered platform.',
    'AI Career 是一个将职业探索、规划与专业成长整合在一起的 AI 平台。'],
  ['Our Mission', '我们的使命', Target, 'purple',
    'We help people turn uncertainty into clarity, questions into actionable plans and ambitions into progress.',
    '我们帮助用户认清方向、制定行动计划，并一步步实现职业目标。'],
  ['Our Vision', '我们的愿景', Telescope, 'blue',
    'We aim to make reliable career knowledge and opportunities accessible to people exploring a new path.',
    '我们致力于让探索新方向的人更容易获取可靠的职业知识与机会。']
]

const values = [
  ['Human-Centred Personalisation', '以人为本的个性化', User, 'purple'],
  ['Trust & Safety', '信任与安全', ShieldCheck, 'blue'],
  ['Accessibility to Knowledge', '知识无障碍', Layers, 'yellow'],
  ['Diversity & Inclusion', '多元与包容', Users, 'pink'],
  ['Inspiration & Motivation', '启发与激励', Sprout, 'green'],
  ['Engaging Experiences', '积极参与的体验', Zap, 'blue']
]

export default function About() {
  const { t } = useLocale()
  return <>
    <Navbar />
    <main className="about-page" aria-labelledby="about-title">
      <div className="about-content">
        <header className="about-intro">
          <h1 id="about-title"><span>{t('About Us', '关于我们')}</span></h1>
          <p>{t('The story, purpose, and people behind AI Career.', '了解 AI Career 的故事、使命与团队。')}</p>
        </header>
        <div className="about-section-grid">
          {sections.map(([title, titleZh, Icon, tone, text, textZh]) =>
            <section className={`about-info-card about-tone-${tone}`} key={title}>
              <div className="about-icon"><Icon aria-hidden="true" /></div>
              <div className="about-card-copy"><h2>{t(title, titleZh)}</h2><p>{t(text, textZh)}</p></div>
            </section>)}
        </div>
        <section className="about-values">
          <h2><Gem aria-hidden="true" />{t('Our Core Values', '我们的核心价值观')}</h2>
          <ul className="about-values-grid">
            {values.map(([title, zh, Icon, tone]) =>
              <li className={`about-value about-tone-${tone}`} key={title}><Icon aria-hidden="true" /><span>{t(title, zh)}</span></li>)}
          </ul>
        </section>
        <div className="about-bottom-grid">
          <section className="about-bottom-section">
            <div className="about-icon about-tone-purple"><Rocket aria-hidden="true" /></div>
            <div><h2>{t('Why AI Career?', '为什么选择 AI Career？')}</h2>
              <p>{t('Explore careers, make a plan, build skills and find opportunities in one place.', '在同一个平台探索职业、制定计划、培养技能并寻找机会。')}</p></div>
          </section>
          <section className="about-bottom-section">
            <div className="about-icon about-tone-purple"><Users aria-hidden="true" /></div>
            <div><h2>{t('Meet Our Team', '认识我们的团队')}</h2>
              <ul className="about-founders"><li>Heianza Barros</li><li>Hamidjanova Jeren</li></ul>
              <p>{t('AI Career co-founders and international students at HUST in Wuhan, China.', 'AI Career 联合创始人，来自中国武汉华中科技大学的国际学生。')}</p></div>
          </section>
        </div>
      </div>
      <div className="about-waves" aria-hidden="true"><WaveBackground /></div>
    </main>
  </>
}
