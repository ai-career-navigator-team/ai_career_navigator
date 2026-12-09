export function progressFormat(locale) {
  const chinese = locale === 'zh-CN'
  const date = new Intl.DateTimeFormat(locale)
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const percentage = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
  const unavailable = chinese ? '暂不可用' : 'Unavailable'
  return {
    dateText: value => date.format(new Date(value)),
    scoreText: value => value === null ? unavailable : percentage.format(value / 100),
    deltaText: value => value === null ? unavailable : Math.abs(value) < .05 ? (chinese ? '无变化' : 'Unchanged')
      : `${value > 0 ? '+' : '−'}${number.format(Math.abs(value))}${chinese ? ' 个百分点' : ' pp'}`
  }
}
