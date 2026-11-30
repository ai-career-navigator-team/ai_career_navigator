const zh = {
  'Technical Skills': '专业技能', 'Soft Skills': '软技能', 'Digital Skills': '数字技能', 'Language Skills': '语言技能',
  'Management Skills': '管理技能', 'Creative Skills': '创意技能', Other: '其他', Uncategorized: '未分类',
  Elementary: '入门', Adaptive: '自适应', Beginner: '初级', Intermediate: '中级', Advanced: '高级', Expert: '专家',
  'Knowledge Assessment': '知识评估', 'Practical Assessment': '实操评估', 'Scenario-Based Assessment': '情景评估', 'Mixed Assessment': '综合评估',
  'Focus on concepts and terminology.': '侧重概念和术语。', 'Focus on applying the skill to tasks.': '侧重运用技能完成任务。',
  'Focus on decisions in realistic situations.': '侧重在真实情境中做出决策。', 'Combine concepts, tasks, and scenarios.': '综合概念、任务和情景。',
  'Self-reported': '自评', Assessed: '实操评估', 'Not assessed': '未评估', 'Assessment completed': '评估已完成', 'Assessment in progress': '评估进行中', 'Proficiency not set': '未设置熟练度',
  'Enter a skill name.': '请输入技能名称。', 'Choose a category.': '请选择类别。',
  'Choose a proficiency level.': '请选择熟练程度。', 'Keep the original skill name to preserve its assessment.': '请保留原技能名称，以保留其评估。',
  'This skill is already on your list.': '此技能已在列表中。',
  'Specialized methods, tools, and technical knowledge.': '专业方法、工具和技术知识。',
  'Communication, collaboration, and interpersonal abilities.': '沟通、协作和人际交往能力。',
  'Using digital tools, platforms, and information.': '使用数字工具、平台和信息。',
  'Speaking, listening, reading, and writing in a language.': '一种语言的听、说、读、写能力。',
  'Planning work, leading teams, and coordinating resources.': '规划工作、带领团队和协调资源。',
  'Developing original ideas and producing creative work.': '提出原创想法并开展创作。',
  'Skills that do not fit another category.': '不属于其他类别的技能。',
  'Basic knowledge and limited practical experience.': '具备基础知识，实操经验有限。',
  'Can perform simple tasks with guidance.': '能在指导下完成简单任务。',
  'Can perform common tasks independently.': '能独立完成常见任务。',
  'Can handle complex tasks independently.': '能独立处理复杂任务。',
  'Deep expertise and ability to guide others.': '具备深厚的专业能力，并能指导他人。',

}

export function skillLabel(t, text) {
  return t(text, zh[text] ?? text)
}
