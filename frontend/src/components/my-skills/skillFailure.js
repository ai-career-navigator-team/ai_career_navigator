import { apiErrorText } from '../../lib/locale'

export function skillFailure(error, t) {
  if (error.status === 404) return t('This skill or assessment is unavailable.', '此技能或评估不可用。')
  if (error.status === 409) return t('This item changed or is already processing. Refresh and try again.', '此项目已更改或正在处理。请刷新后重试。')
  if (error.status === 503) return t('This service is temporarily unavailable. Try again later.', '服务暂不可用，请稍后重试。')
  return apiErrorText(error, t)
}
