import { scoreCategories, scoreClassification } from './analysisScoreCatalog.js'
import { getIndustry, getSpecializations } from './input/industryCatalog.js'

export const analysisEndpoint = '/api/resumes/analyses'
const media = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }
const apiCriteria = [
  ['text_extractability', 'section_identification', 'reading_order', 'contact_detection', 'graphic_compatibility', 'document_format'],
  ['content_clarity', 'professional_relevance', 'description_quality', 'information_completeness', 'absence_of_redundancy'],
  ['section_organization', 'visual_consistency', 'readability', 'date_formatting', 'appropriate_length', 'market_conventions'],
  ['skills_relevance', 'professional_keywords', 'evidence_of_skills', 'skills_specificity', 'skills_organization'],
  ['demonstrated_achievements', 'measurable_results', 'action_verbs', 'clear_responsibilities', 'professional_development'],
  ['grammar', 'spelling', 'professional_language', 'language_consistency', 'sentence_clarity']
]
const categoryAliases = { skills_relevance: 'skills_keywords', impact_achievements: 'professional_impact' }
const sectionLabels = {
  personal_information: ['Personal information', '个人信息'], professional_summary: ['Professional summary', '职业简介'],
  work_experience: ['Work experience', '工作经历'], education: ['Education', '教育背景'], skills: ['Skills', '技能'],
  languages: ['Languages', '语言'], certifications: ['Certifications', '证书'], projects: ['Projects', '项目'],
  volunteering: ['Volunteering', '志愿经历'], other: ['Other', '其他']
}
const sectionTypes = { personal_information: 'personal', professional_summary: 'summary', work_experience: 'experience' }

function score(value) {
  return { availability: value?.score != null ? 'available' : value?.status === 'not_applicable' ? 'not_applicable' : 'unable',
    score: value?.score ?? null, classification: value?.classification?.id ?? (value?.score != null ? scoreClassification(value.score)?.id : null),
    label: value?.classification?.label, partial: value?.status === 'partial' }
}

export function analysisOptions(settings, language, consent) {
  const industry = settings.customIndustry || getIndustry(settings.industry)?.label
  const specialization = settings.customSpecialization || getSpecializations(settings.industry).find(item => item.id === settings.specialization)?.label
  return { language, consent,
    ...(settings.jobTitle?.trim() && { target_job_title: settings.jobTitle.trim() }),
    ...(settings.careerLevel && { career_level: settings.careerLevel }),
    ...(industry && { industry }),
    ...(specialization && { specialization }),
    ...(/^[A-Z]{2}$/.test(settings.targetMarket ?? '') && { target_country: settings.targetMarket }) }
}

export function requestAnalysis(request, selection, options, signal) {
  if (selection.source === 'saved') {
    return request(analysisEndpoint, { method: 'POST', body: { ...options, resume_id: selection.record.id }, signal })
  }
  const file = selection.file
  return request(analysisEndpoint + '/upload?' + new URLSearchParams(options), {
    method: 'POST', rawBody: file.slice(0, file.size, media[selection.format]), signal
  })
}

export function displayAnalysis(response, selection, t) {
  const report = response.report
  const sectionLabel = id => t(...(sectionLabels[id] ?? [id, id]))
  const evidenceIndex = new Map(report.evidence?.map(item => [item.id, item]))
  const evidence = ids => (ids ?? []).flatMap(id => {
    const item = evidenceIndex.get(id)
    return item ? [{ sectionId: item.section, sectionLabel: sectionLabel(item.section), excerpt: item.text }] : []
  })
  const criteria = new Map()
  const categories = scoreCategories.map((category, index) => {
    const item = report.categories?.find(row => row.id === (categoryAliases[category.id] ?? category.id))
    return { ...score(item), id: category.id, nominalWeight: category.weight, criteria: category.criteria.flatMap((definition, position) => {
      const id = apiCriteria[index][position]
      criteria.set(id, { categoryId: category.id, criterionId: definition.id, title: definition.label })
      const measured = item?.criteria?.find(value => value.id === id)
      return measured ? [{ ...measured, id: definition.id }] : []
    }) }
  })
  function makeFinding(item, type, index) {
    const info = criteria.get(item.criterion_id ?? (item.code === 'ats_contact' ? 'contact_detection' : undefined))
    return {
      id: type + '-' + index, type, ...(info ?? { categoryId: 'ats_compatibility', title: t('Analysis finding', '分析发现') }),
      description: item.explanation ?? item.message ?? t(`${item.points} / ${item.max_points} points`, `${item.points} / ${item.max_points} 分`),
      evidence: evidence(item.evidence_ids), source: item.source, backendCriterion: item.criterion_id,
    }
  }
  const records = [
    ...(report.strengths ?? []).map((item, index) => makeFinding(item, 'strength', index)),
    ...(report.areas_for_improvement ?? []).map((item, index) => makeFinding(item, 'improvement', index)),
    ...(report.critical_issues ?? []).map((item, index) => makeFinding(item, 'critical', index)),
  ]
  const sections = (report.sections ?? []).map(item => ({
    id: item.id, sectionId: item.id, label: sectionLabel(item.id), sectionType: sectionTypes[item.id] ?? item.id,
    availability: 'unable',
    explanation: item.status === 'detected'
      ? t('Section detected. The evaluator does not provide a separate score for it.', '已识别此章节。评估器未提供单独评分。')
      : t('Section not detected.', '未识别到此章节。'),
    evidence: evidence(item.evidence_ids),
    findingIds: records.filter(record => item.findings?.some(finding => finding.criterion_id === record.backendCriterion)).map(record => record.id),
  }))
  const recommendations = (report.recommendations ?? []).map((item, index) => ({
    id: item.code + '-' + index, title: item.issue ?? item.improvement, description: item.improvement,
    explanation: item.explanation ?? item.improvement, original: item.original_content, suggested: item.suggested_revision,
    template: item.revision_is_template, priority: item.priority, sectionIds: [item.section], findingIds: [],
    evidence: evidence([item.evidence_id]), applicability: 'manual',
  }))
  const saved = report.source?.mode === 'saved_resume'
  return { status: report.overall?.status === 'complete' ? 'completed' : 'partial', provenance: 'live',
    overall: { ...score(report.overall), summary: report.evaluation_summary }, categories,
    findings: { status: 'complete', records }, sections: { coverage: 'incomplete', records: sections },
    recommendations: { status: 'complete', records: recommendations }, limitations: report.limitations ?? [],
    summary: report.evaluation_summary, completedAt: response.created_at,
    context: { selection, settings: {
      jobTitle: report.settings?.target_job_title, customIndustry: report.settings?.industry,
      customSpecialization: report.settings?.specialization, careerLevel: report.settings?.career_level,
      targetMarket: report.settings?.target_country,
    }, document: { source: saved ? 'saved' : 'upload', id: response.resume_id,
      format: selection?.format ?? (report.source?.media_type === media.pdf ? 'pdf' : report.source?.media_type === media.docx ? 'docx' : null),
      name: selection?.record?.title ?? selection?.file?.name ?? (saved ? t('Saved résumé', '已保存的简历') : t('Uploaded résumé', '上传的简历')),
      revision: selection?.record?.updatedAt ?? null } },
  }
}
