import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLocale } from '../../lib/locale'
import mascot from '../../assets/mascot.webp'

export function StartInterviewLink() {
  const { t } = useLocale()
  return (
    <Link className="interview-primary" to="/interview-simulator/general">
      {t('Start Interview', '开始面试')} <ArrowRight size={18} aria-hidden="true" />
    </Link>
  )
}

export default function InterviewHero() {
  const { t } = useLocale()
  return (
    <section className="interview-hero" aria-labelledby="interview-hero-title">
      <div className="interview-hero-copy">
        <h2 id="interview-hero-title">{t('Ready for your next interview?', '准备好迎接下一场面试了吗？')}</h2>
        <p>{t('Build confidence for your next opportunity. Choose a profession and practice answering interview questions.', '为下一次机会建立信心。选择一个职业，练习回答面试问题。')}</p>
        <StartInterviewLink />
      </div>
      <div className="interview-hero-art" aria-hidden="true">
        <img src={mascot} alt="" />
      </div>
    </section>
  )
}
