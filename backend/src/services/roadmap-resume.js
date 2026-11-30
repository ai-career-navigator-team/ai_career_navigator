import { cvEvidence } from './cv-analysis-evidence.js';
import { skillKey, skillMention } from './user-skills.js';

const signals = {
  programming: ['Python', 'JavaScript', 'TypeScript', 'Java', 'C#', 'C++', 'Go programming', 'Rust', 'Kotlin', '编程'],
  'software design': ['software architecture', 'system design', 'API design', 'dependency injection', '软件架构', '系统设计', '软件设计'],
  'version control': ['Git', 'GitHub', 'GitLab', 'code review', 'pull requests', '版本控制', '代码审查'],
  'automated testing': ['test automation', 'unit tests', 'integration tests', 'test suites', 'pytest', 'JUnit', 'Jest', '自动化测试', '单元测试', '集成测试'],
};

// Labels sent to the provider describe bounded claims. The matching text stays local.
const activities = [
  { id: 'application_work', labels: ['application development', '应用开发'],
    pattern: /\b(?:built|implemented|developed|maintained|shipped)\b.{0,65}\b(?:application|service|API|backend|software|feature|app)s?\b|(?:开发|实现|维护|上线).{0,22}(?:应用|服务|接口|系统|功能)/iu,
    transfer: 'programming' },
  { id: 'data_work', labels: ['data reporting or analysis', '数据报告或分析'],
    pattern: /\b(?:analy[sz]ed|reconciled|prepared|built|automated|reviewed|audited|maintained)\b.{0,65}\b(?:data|reports?|dashboards?|spreadsheets?|records)\b|(?:分析|核对|编制|维护|自动生成).{0,22}(?:数据|报告|表格|记录)/iu,
    transfer: 'programming' },
  { id: 'quality_work', labels: ['quality checks or troubleshooting', '质量检查或故障排查'],
    pattern: /\b(?:investigated|resolved|checked|tracked|documented|tested|reproduced|triaged)\b.{0,65}\b(?:defects?|incidents?|errors?|bugs?|failures?|edge cases?)\b|(?:排查|检查|记录|测试|处理).{0,22}(?:缺陷|故障|错误|异常)/iu,
    transfer: 'automated testing' },
  { id: 'coordination_work', labels: ['coordination or workflow documentation', '协调或流程记录'],
    pattern: /\b(?:coordinated|scheduled|organized|documented|mapped)\b.{0,65}\b(?:workflow|handoff|process|team|shift|deliverable)s?\b|(?:协调|安排|组织|记录|梳理).{0,22}(?:流程|交接|团队|班次|交付)/iu,
    transfer: 'software design' },
];

const experienceSections = new Set(['work_experience', 'projects', 'custom', 'other']);
const negation = /\b(?:no|not|never|without|learning|studying|interested in|new to|lack)\b|尚未|没有|从未|正在学习|计划学习|希望学习/iu;
const action = /\b(?:built|implemented|developed|maintained|shipped|analy[sz]ed|prepared|automated|wrote|used|reviewed|tested|managed|designed|added|debugged)\b|开发|实现|维护|分析|编写|使用|测试|设计|排查/u;
const rank = { needs_practice: 0, bridge: 1, verify_claim: 2, build_on_experience: 3, extend_recorded_skill: 4 };
const priorityRank = { high: 0, medium: 1, review: 2, none: 3 };

function candidateEvidence(resume) {
  const file = cvEvidence(resume).evidence;
  const structured = resume.extracted_text
    ? cvEvidence({ ...resume, extracted_text: null }).evidence : [];
  return [...file, ...structured].flatMap(({ section, text }) =>
    text.split(/[\n;；。！？]|[.!?]\s/u).filter((part) => part.trim() && !negation.test(part))
      .map((part) => ({ section, text: part })));
}

export function roadmapResumeContext(resume, role, requirements, language) {
  if (!resume) return null;
  const evidence = candidateEvidence(resume);
  const usedActivities = activities.filter(({ pattern }) =>
    evidence.some(({ section, text }) => experienceSections.has(section) && pattern.test(text)));
  const labels = usedActivities.map(({ labels: names }) => names[Number(language === 'zh-CN')]);
  const locales = role.market_pulse?.translations?.['zh-CN']?.key_skills ?? [];
  const names = role.market_pulse?.key_skills ?? [];
  const priorities = requirements.map((item) => {
    const originalIndex = names.findIndex((name) => typeof name === 'string' && skillKey(name) === item.key);
    const terms = [item.name, names[originalIndex], locales[originalIndex], ...(signals[item.key] ?? [])].filter(Boolean);
    const mentions = evidence.filter(({ text }) => terms.some((term) => skillMention(text, term)));
    const experience = mentions.some(({ section, text }) => experienceSections.has(section) && action.test(text.toLowerCase()));
    const resumeEvidence = experience ? 'described_use' : mentions.length ? 'listed' : null;
    const bridge = !resumeEvidence && usedActivities.find(({ transfer }) => transfer === item.key);
    const focus = item.status === 'below_target' ? 'needs_practice'
      : item.status === 'meets_target' ? 'extend_recorded_skill'
        : experience ? 'build_on_experience' : resumeEvidence ? 'verify_claim'
          : bridge ? 'bridge' : 'needs_practice';
    return { ...item, focus, resume_evidence: resumeEvidence,
      ...(bridge && { transferable_experience: bridge.labels[Number(language === 'zh-CN')] }) };
  }).sort((left, right) =>
    rank[left.focus] - rank[right.focus] || priorityRank[left.priority] - priorityRank[right.priority]);
  const hasEvidence = priorities.some((item) => item.resume_evidence || item.transferable_experience);
  return { priorities, experience: labels, hasEvidence };
}

const tasks = {
  programming: [
    'Build a small program that validates a sample input and reports an error for a bad record.',
    '编写一个小程序来验证示例输入，并在遇到无效记录时报告错误。',
  ],
  'software design': [
    'Draw the boundaries of two components and specify an input, output and failure case for their interface.',
    '绘制两个组件的边界，并为接口定义输入、输出和一种失败情况。',
  ],
  'version control': [
    'Make a small change on a branch, write a review note, and rehearse reverting the change.',
    '在独立分支中提交一项小改动，写一条评审说明，并练习撤销改动。',
  ],
  'automated testing': [
    'Add automated checks for a normal case, a boundary case and a failure case in a small sample project.',
    '在小型示例项目中为正常情况、边界情况和失败情况添加自动化检查。',
  ],
};

export function resumePracticeStep(skill, language) {
  const zh = language === 'zh-CN';
  const { name, key, focus, transferable_experience: bridge } = skill;
  if (focus === 'build_on_experience' || focus === 'extend_recorded_skill') {
    return zh ? {
      action: `用公开或模拟材料重建一项${name}练习，再加入一个新约束并比较结果。`,
      outcome: '一份练习成果，附新约束及改变前后的可复现结果。',
    } : {
      action: `Recreate a small ${name} task with public or synthetic material, then add one new constraint and compare the results.`,
      outcome: 'One practice artifact with the new constraint and reproducible before-and-after results.',
    };
  }
  if (focus === 'verify_claim') {
    return zh ? {
      action: `选择一项${name}练习，从空白开始独立完成，并记录需要查阅的步骤。`,
      outcome: '一份可复现的例子及需要查阅资料的步骤。',
    } : {
      action: `Complete a small ${name} exercise independently and note which steps required reference material.`,
      outcome: 'One reproducible example and a list of steps that needed reference material.',
    };
  }
  const task = tasks[key]?.[Number(zh)] ?? (zh ? `选择一项需要${name}的模拟任务，练习一个可以检验的步骤。`
    : `Choose a simulated task that requires ${name} and practice one step you can check independently.`);
  return zh ? {
    action: bridge ? `用模拟材料将简历中提及的${bridge}做法迁移到${name}。 ${task}` : task,
    outcome: bridge ? '一份练习成果，说明可迁移的做法及如何验证结果。' : '一份练习成果及验证结果的检查记录。',
  } : {
    action: bridge ? `Apply one technique from the résumé’s reported ${bridge} to ${name} using synthetic material. ${task}` : task,
    outcome: bridge ? 'One practice artifact identifying the transferred technique and the check used to verify it.'
      : 'One practice artifact and a record of the checks used to verify it.',
  };
}

export function resumeFocusObjective(skill, language) {
  const zh = language === 'zh-CN';
  const { name, focus, transferable_experience: bridge } = skill;
  if (focus === 'bridge') return zh ? `将简历中提及的${bridge}经验应用到${name}。`
    : `Apply reported ${bridge} experience to ${name}.`;
  if (focus === 'build_on_experience') return zh ? `在简历中描述的${name}实践基础上增加新约束。`
    : `Extend the résumé’s reported use of ${name} under a new constraint.`;
  if (focus === 'verify_claim') return zh ? `通过一项可复现的任务练习简历中列出的${name}。`
    : `Practice ${name}, listed on the résumé, with a reproducible task.`;
  if (focus === 'extend_recorded_skill') return zh ? `将已记录的${name}熟练程度应用到更复杂的任务。`
    : `Apply your recorded ${name} level to a more demanding task.`;
  return zh ? `针对${name}中尚缺少证据或需要提高的部分开展练习。`
    : `Practice ${name} where the available evidence is missing or below the planning target.`;
}
