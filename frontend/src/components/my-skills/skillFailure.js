import { apiErrorText } from '../../lib/locale'

export function skillFailure(error, t) {
  if (error.status === 404) return t('This skill or assessment is unavailable.', '此技能或评估不可用。')
  if (error.status === 409) return t('This item changed or is already processing. Refresh and try again.', '此项目已更改或正在处理。请刷新后重试。')
  if (error.message === 'Skill AI quota exhausted') return t('You’ve used your daily AI allowance. Your saved work is still available.', '今日 AI 额度已用完，已保存的内容仍可查看。')
  if (error.message === 'Skill AI temporarily rate limited') return t('The AI service is busy. Wait a moment and try again.', 'AI 服务繁忙，请稍后重试。')
  if (error.status === 503) return t('This service is temporarily unavailable. Try again later.', '服务暂不可用，请稍后重试。')
  return apiErrorText(error, t)
}
