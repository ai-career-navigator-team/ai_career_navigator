export function questionStatus(status, t) {
  return t(status, { Answered: '已回答', Skipped: '已跳过', Unanswered: '未回答', Unfinished: '未完成' }[status] ?? status)
}

export function countAnswerWords(answer, locale) {
  return [...new Intl.Segmenter(locale, { granularity: 'word' }).segment(answer)].filter(part => part.isWordLike).length
}

const percentage = (points, maximum) => maximum > 0 ? Math.round(points / maximum * 100) : null

export function presentEvaluation(evaluation, processing, transcript, t) {
  if (evaluation?.status !== 'ai') return { status: processing ? 'processing' : evaluation?.status ?? 'pending', questions: [] }
  const groups = new Map()
  for (const criterion of evaluation.criteria ?? []) {
    const items = groups.get(criterion.question_id) ?? []
    items.push(criterion)
    groups.set(criterion.question_id, items)
  }
  const examples = new Map(evaluation.improved_answers?.map(item => [item.question_id, item.example]))
  const questions = transcript.map(({ question }, index) => {
    const items = groups.get(question.id) ?? []
    const score = percentage(items.reduce((total, item) => total + item.points, 0),
      items.reduce((total, item) => total + item.max_points, 0))
    return { questionId: question.id, label: t('Question ' + (index + 1), '问题 ' + (index + 1)), score,
      needsImprovement: items.some(item => item.points < item.max_points),
      feedback: items.map(item => [item.feedback, item.evidence].filter(Boolean).join(' · ')).join(' '),
      howToImprove: items.map(item => item.suggestion).filter(Boolean).join(' '),
      suggestedAnswer: examples.get(question.id) }
  })
  return { status: 'completed', overallScore: percentage(evaluation.points, evaluation.max_points),
    points: evaluation.points, maxPoints: evaluation.max_points,
    categories: questions.filter(item => item.score !== null), questions,
    feedback: { strengths: evaluation.strengths, improvements: evaluation.mistakes,
      recommendations: evaluation.suggestions, knowledge: evaluation.missing_knowledge } }
}
