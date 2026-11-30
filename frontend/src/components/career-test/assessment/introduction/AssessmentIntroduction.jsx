import { ClipboardCheck, List, Save, Target } from 'lucide-react'
import { useLocale } from '../../../../lib/locale'
import AssessmentInfoCard from './AssessmentInfoCard'
import AssessmentInstructions from './AssessmentInstructions'

const information = [
  {
    icon: ClipboardCheck,
    title: 'What it is',
    titleZh: '测评简介',
    description: 'A self-assessment to understand your interests, skills, and work preferences.',
    descriptionZh: '通过自我测评了解你的兴趣、技能和工作偏好。'
  },
  {
    icon: List,
    title: 'How it works',
    titleZh: '测评方式',
    description: 'Answer a series of questions that adapt as you go.',
    descriptionZh: '回答一系列会根据你的回答调整的问题。'
  },
  {
    icon: Target,
    title: "What you'll get",
    titleZh: '测评结果',
    description: 'An assessment profile and a set of career recommendations.',
    descriptionZh: '查看你的测评档案和职业建议。'
  },
  {
    icon: Save,
    title: 'Your Progress',
    titleZh: '测评进度',
    description: 'Submitted answers are saved so you can continue later.',
    descriptionZh: '已提交的答案会保存，你可以稍后继续测评。'
  }
]

export default function AssessmentIntroduction({ children }) {
  const { t } = useLocale()
  return (
    <section className="career-test-introduction" aria-labelledby="assessment-title">
      <div className="career-test-introduction-heading">
        <h1 id="assessment-title">{t('Career Assessment', '职业测评')}</h1>
      </div>

      <div className="career-test-introduction-cards">
        {information.map(({ icon, title, titleZh, description, descriptionZh }) =>
          <AssessmentInfoCard key={title} icon={icon} title={t(title, titleZh)} description={t(description, descriptionZh)} />)}
      </div>

      <AssessmentInstructions />

      {children}
    </section>
  )
}
