import { ClipboardList, Compass, IdCard } from 'lucide-react'
import { useLocale } from '../../../lib/locale'
import CareerTestFeatureCard from './CareerTestFeatureCard'
import CareerTestHero from './CareerTestHero'

export default function CareerTestHome() {
  const { t } = useLocale()
  const areas = [
    {
      to: '/career-test/assessment', title: t('Assessment', '职业测评'),
      featureLabel: t('Test + AI Recommendations', '测评与 AI 建议'),
      description: t('Take a career test to discover your interests and receive personalized recommendations.', '通过职业测评了解您的兴趣并获得个性化建议。'),
      accent: 'assessment', icon: ClipboardList
    },
    {
      to: '/career-test/profile', title: t('My Career Profile', '我的职业档案'),
      featureLabel: t('Profile + History', '档案与历史'),
      description: t('Reopen your completed results and continue saved assessments.', '查看已完成的测评结果并继续已保存的测评。'),
      accent: 'profile', icon: IdCard
    },
    {
      to: '/career-test/guidance', title: t('Career Guidance', '职业指导'),
      featureLabel: t('Career Match', '职业匹配'),
      description: t('Explore professions and skill gaps based on your completed assessment.', '根据已完成的测评探索职业和技能差距。'),
      accent: 'guidance', icon: Compass
    }
  ]

  return <>
    <CareerTestHero />
    <ul className="career-test-cards">{areas.map((card) =>
      <li key={card.to}><CareerTestFeatureCard {...card} /></li>)}</ul>
  </>
}
