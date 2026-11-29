import { useLocale } from '../../../lib/locale'
import CareerTestIllustration from './CareerTestIllustration'

export default function CareerTestHero() {
  const { t } = useLocale()
  return (
    <section className="career-test-hero">
      <div className="career-test-hero-copy">
        <h1 className="career-test-hero-title">
          {t('Discover Who You', '探索你能')}{' '}
          <span className="career-test-hero-title-line">
            {t('Can', '')} <span className="career-test-hero-underline">{t('Become.', '成为什么样的人。')}</span>
          </span>
        </h1>
        <p>{t('Understand who you are and explore where your potential can take you.', '认识自己，探索你的潜力能带你走多远。')}</p>
      </div>
      <CareerTestIllustration />
    </section>
  )
}
