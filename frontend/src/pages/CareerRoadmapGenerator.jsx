import { useState } from 'react'
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  ChartNoAxesColumnIncreasing,
  Route,
  Sparkles
} from 'lucide-react'
import { Link } from 'react-router-dom'
import careerRoadmapBackground from '../assets/career-roadmap-background.webp'
import CareerRoadmapHeader from '../components/career-roadmap/CareerRoadmapHeader'
import { useLocale } from '../lib/locale'
import '../styles/career-roadmap-generator.css'

const roadmapTypes = [
  {
    id: 'career-path',
    title: 'Career Path',
    titleZh: '职业路径',
    description: 'Build a roadmap toward your dream career.',
    descriptionZh: '为你的理想职业制定路线图。',
    Icon: Route
  },
  {
    id: 'career-transition',
    title: 'Career Transition',
    titleZh: '转行',
    description: 'Plan your transition to a new profession.',
    descriptionZh: '规划转向新职业的步骤。',
    Icon: ArrowLeftRight
  },
  {
    id: 'career-growth',
    title: 'Career Growth',
    titleZh: '职业成长',
    description: 'Advance within your current profession.',
    descriptionZh: '在当前职业中继续发展。',
    Icon: ChartNoAxesColumnIncreasing
  },
  {
    id: 'custom-roadmap',
    title: 'Custom Roadmap',
    titleZh: '自定义路线图',
    description: 'Create a personalized roadmap based on your goals.',
    descriptionZh: '根据你的目标制定个性化路线图。',
    Icon: Sparkles
  }
]

function CareerRoadmapGenerator() {
  const [selectedType, setSelectedType] = useState(null)
  const { t } = useLocale()

  return (
    <div className="career-roadmap-generator-page">
      <CareerRoadmapHeader />

      <main className="career-roadmap-generator-main">
        <div className="career-roadmap-generator-layout">
          <div className="career-roadmap-generator-artwork" aria-hidden="true">
            <img src={careerRoadmapBackground} alt="" />
          </div>

          <section
            className="career-roadmap-generator-content"
            aria-labelledby="career-roadmap-generator-title"
          >
            <div className="career-roadmap-generator-navigation">
              <Link className="career-roadmap-generator-back" to="/roadmap">
                <ArrowLeft size={17} strokeWidth={2} aria-hidden="true" />
                <span>{t('Back', '返回')}</span>
              </Link>

              <nav aria-label={t('Breadcrumb', '页面路径')}>
                <ol className="career-roadmap-generator-breadcrumb">
                  <li>
                    <Link to="/roadmap">{t('Career Roadmap', '职业路线图')}</Link>
                  </li>
                  <li aria-current="page">{t('AI Roadmap Generator', 'AI 路线图生成器')}</li>
                </ol>
              </nav>
            </div>

            <header className="career-roadmap-generator-intro">
              <h1 id="career-roadmap-generator-title">
                {t('Create Your Career Roadmap', '创建你的职业路线图')}
              </h1>
            </header>

            <div
              className="career-roadmap-generator-options"
              role="group"
              aria-label={t('Choose a roadmap type', '选择路线图类型')}
            >
              {roadmapTypes.map(({ id, title, titleZh, description, descriptionZh, Icon }) => {
                const isSelected = selectedType === id

                return (
                  <button
                    key={id}
                    className={`career-roadmap-generator-option${isSelected ? ' is-selected' : ''}`}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedType(id)}
                  >
                    <span className="career-roadmap-generator-option-icon" aria-hidden="true">
                      <Icon size={22} strokeWidth={1.8} />
                    </span>
                    <span className="career-roadmap-generator-option-copy">
                      <span className="career-roadmap-generator-option-title">
                        {t(title, titleZh)}
                      </span>
                      <span className="career-roadmap-generator-option-description">
                        {t(description, descriptionZh)}
                      </span>
                    </span>
                    <span className="career-roadmap-generator-option-indicator" aria-hidden="true">
                      {isSelected ? (
                        <Check size={19} strokeWidth={2} />
                      ) : null}
                    </span>
                  </button>
                )
              })}
            </div>
            {selectedType && (
              <Link
                className="career-roadmap-generator-continue"
                to={'/roadmap/generator/' + selectedType}
              >
                {t('Continue to setup', '继续设置')}
              </Link>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}

export default CareerRoadmapGenerator
