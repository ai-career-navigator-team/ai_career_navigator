import { Check } from 'lucide-react'
import { useLocale } from '../../../../lib/locale'

const instructions = [
  ['There are no right or wrong answers.', '答案没有对错之分。'],
  ['Choose the answer that best reflects you.', '选择最符合你实际情况的答案。'],
  ['Complete every question to receive your results.', '回答所有问题后即可查看结果。']
]

export default function AssessmentInstructions() {
  const { t } = useLocale()
  return (
    <div className="career-test-introduction-instructions">
      <h2>{t('Before you begin', '开始之前')}</h2>
      <ul>
        {instructions.map(([en, zh]) => (
          <li key={en}>
            <span aria-hidden="true"><Check size={14} /></span>
            {t(en, zh)}
          </li>
        ))}
      </ul>
    </div>
  )
}
