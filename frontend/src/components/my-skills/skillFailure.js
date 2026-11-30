import { apiErrorText } from '../../lib/locale.js'

export function skillFailure(error, t) {
  if (error.status === 404) return t('This skill or assessment is unavailable.', '此技能或评估不可用。')
  if (error.status === 409) return t('This item changed or is already processing. Refresh and try again.', '此项目已更改或正在处理。请刷新后重试。')
  if (error.message === 'Skill AI quota exhausted') {
    const { daily_limit: limit, reserved_actions: reserved } = error.accountAiQuota ?? {}
    if (Number.isInteger(limit)) {
      return reserved > 0
        ? t(`Your daily AI allowance is ${limit} actions, with ${reserved} reserved for evaluation.`, `每日 AI 额度为 ${limit} 次，其中 ${reserved} 次预留给评估。`)
        : t(`You’ve reached your daily AI allowance of ${limit} actions. Your saved work is still available.`, `每日 ${limit} 次 AI 额度已用完，已保存的内容仍可查看。`)
    }
    return t('You’ve used your daily AI allowance. Your saved work is still available.', '今日 AI 额度已用完，已保存的内容仍可查看。')
  }
  if (error.message === 'Skill AI temporarily rate limited') return t('The AI service is busy. Wait a moment and try again.', 'AI 服务繁忙，请稍后重试。')
  if (error.status === 503) return t('This service is temporarily unavailable. Try again later.', '服务暂不可用，请稍后重试。')
  return apiErrorText(error, t)
}
