import bank from '../../database/interview-questions.json' with { type: 'json' };

export const INTERVIEW_DIFFICULTIES = ['beginner', 'intermediate', 'advanced'];
export const INTERVIEW_MODES = ['mixed', 'technical', 'behavioral', 'custom'];

const modeTypes = { technical: ['technical', 'problem-solving'], behavioral: ['behavioral', 'situational'] };
const supplemental = {
  technical: [
    {
      beginner: ['Describe a tool or method used in this role. How would you check that it worked?', '描述这个岗位常用的一种工具或方法。你会如何确认它有效？'],
      intermediate: ['Describe how you would diagnose an unexpected result in a typical task for this role.', '这个岗位的一项常见任务出现意外结果时，你会如何排查？'],
      advanced: ['How would you redesign a process in this role when reliability and delivery time are competing priorities?', '当可靠性与交付时间存在冲突时，你会如何重新设计这个岗位的工作流程？'],
    },
    {
      beginner: ['How would you choose between two tools for a routine task in this role?', '对于这个岗位的一项日常任务，你会如何在两种工具之间选择？'],
      intermediate: ['How would you compare two approaches to a recurring problem and validate your choice?', '你会如何比较解决反复出现的问题的两种方法，并验证你的选择？'],
      advanced: ['How would you validate a high-impact change in this role before and after introducing it?', '在实施一项影响重大的变更前后，你会如何验证其效果？'],
    },
  ],
  behavioral: [
    {
      beginner: ['Tell me about a time you used feedback to improve your work.', '请讲述一次你利用反馈改进工作的经历。'],
      intermediate: ['Tell me about a time you resolved a disagreement about priorities.', '请讲述一次你解决优先事项分歧的经历。'],
      advanced: ['Tell me about a time you aligned people with conflicting goals under uncertainty.', '请讲述一次你在不确定的情况下协调目标冲突的团队成员的经历。'],
    },
    {
      beginner: ['Describe a time you took responsibility for a mistake and what you learned.', '请描述一次你主动承担错误责任的经历，以及你学到了什么。'],
      intermediate: ['Describe a time you adjusted your approach when a commitment was at risk.', '请描述一次你发现承诺可能无法兑现后调整做法的经历。'],
      advanced: ['Describe a time you changed a difficult team decision using evidence and feedback.', '请描述一次你利用证据和反馈改变团队艰难决策的经历。'],
    },
  ],
};

function practiceRound(id, type, text, language, source, relevance) {
  const chinese = language === 'zh-CN';
  return {
    question: { id, type, text, source, relevance },
    follow_ups: chinese
      ? ['你能具体说明你的做法及其依据吗？', '你会如何验证结果，又会怎样改进？']
      : ['Can you explain your approach and the reasoning behind it?', 'How would you verify the outcome and improve your approach?'],
    rubric: [
      { id: 'relevance', max_points: 2, full_credit_when: chinese
        ? '直接回答问题，并说明具体做法。' : 'Directly answers the question and explains a concrete approach.' },
      { id: 'support', max_points: 2, full_credit_when: chinese
        ? '提供具体例子、理由或验证方法来支持回答。' : 'Supports the answer with a specific example, rationale, or verification method.' },
    ],
  };
}

export function customInterviewRounds(questions, language) {
  return questions.map((text, index) => practiceRound(
    `custom-${index + 1}`, 'custom', text, language, 'custom', 'custom',
  ));
}

function catalogRound(focus, difficulty, language, mode) {
  const behavioral = mode === 'behavioral';
  const contexts = behavioral ? {
    beginner: [`How would you ask for feedback after your first task in ${focus}?`, `第一次完成“${focus}”领域的任务后，你会如何请求反馈？`],
    intermediate: [`Describe how you would resolve a disagreement about priorities on a ${focus} project.`, `在“${focus}”项目中，如果团队对优先事项有分歧，你会如何解决？`],
    advanced: [`How would you align a team with conflicting expectations on a ${focus} project?`, `在“${focus}”项目中，如果团队成员的期望不同，你会如何协调？`],
  } : {
    beginner: [`What would you check when reviewing an example of work in ${focus}?`, `审阅一份“${focus}”领域的工作样例时，你会检查哪些内容？`],
    intermediate: [`How would you compare two approaches to a typical task in ${focus}, and what evidence would you use?`, `针对“${focus}”领域的一项典型任务，你会如何比较两种方案，又会参考哪些证据？`],
    advanced: [`How would you review a proposed change in ${focus} when accuracy, time and resources compete?`, `当准确性、时间与资源相互制约时，你会如何评审“${focus}”领域的一项拟议变更？`],
  };
  return practiceRound(`catalog-${mode}-${difficulty}`, behavioral ? 'situational' : 'problem-solving',
    contexts[difficulty][Number(language === 'zh-CN')], language, 'bank', 'profession');
}

export function interviewRounds(profession, difficulty, language, mode = 'mixed', focus) {
  const rounds = bank.questions
    .filter((item) => item.careerField === profession.career_field && item.difficulty === difficulty)
    .filter((item) => mode === 'mixed' || modeTypes[mode].includes(item.type))
    .sort((a, b) => Number(b.professionSlugs.includes(profession.slug)) - Number(a.professionSlugs.includes(profession.slug)))
    .slice(0, 3)
    .map((item) => ({
      question: {
        id: item.id, type: item.type, text: item.question[language], source: 'bank',
        relevance: item.professionSlugs.includes(profession.slug) ? 'profession' : 'career_field',
      },
      follow_ups: item.followUps.map((text) => text[language]),
      rubric: item.rubric.criteria.map(({ id, maxPoints, fullCreditWhen }) =>
        ({ id, max_points: maxPoints, full_credit_when: fullCreditWhen[language] })),
    }));
  if (focus && !rounds.some(({ question }) => question.relevance === 'profession')) {
    rounds.unshift(catalogRound(focus, difficulty, language, mode));
  }
  if (rounds.length >= 3) return rounds.slice(0, 3);
  const fallbackMode = mode === 'mixed' ? 'technical' : mode;
  const extra = supplemental[fallbackMode].slice(0, 3 - rounds.length).map((questions, index) => practiceRound(
    `${mode}-${difficulty}-practice-${index + 1}`, mode,
    questions[difficulty][Number(language === 'zh-CN')], language, 'bank', 'general',
  ));
  return [...rounds, ...extra];
}

export function interviewGuidance(language) {
  return {
    examples: bank.practiceGuidance.examples[language],
    interpretation: bank.rubricPolicy.interpretation[language],
  };
}

export function interviewScale(language) {
  return bank.rubricPolicy.scale.map(({ points, meaning }) => ({ points, meaning: meaning[language] }));
}
