import bank from '../../database/assessment-question-bank.json' with { type: 'json' };

export const ADAPTIVE_VERSION = 2;
export const LIFE_STAGES = ['school', 'university', 'graduate', 'working', 'career_changer'];
const schedule = [
  'scenario', 'multiple_choice', 'yes_no_unsure', 'preference_scale', 'scenario',
  'multiple_choice', 'yes_no_unsure', 'scenario', 'open_ended', 'preference_scale',
  'multiple_choice', 'scenario', 'yes_no_unsure', 'multiple_choice', 'preference_scale',
  'scenario', 'open_ended', 'multiple_choice', 'yes_no_unsure', 'scenario',
  'preference_scale', 'multiple_choice', 'yes_no_unsure', 'scenario', 'open_ended',
];
export const ADAPTIVE_TARGET = schedule.length;
const scenarioCategories = ['interests', 'personality', 'abilities'];
const multiCategories = ['hobbies', 'values', 'preferences', 'goals'];
const multiPrompts = {
  hobbies: ['Choose up to three that appeal to you.', '请选择最多三个你感兴趣的选项。'],
  values: ['Choose up to three that matter to you.', '请选择最多三个你看重的选项。'],
  preferences: ['Choose up to three that could work for you.', '请选择最多三个你愿意尝试的选项。'],
  goals: ['Choose up to three that you would consider.', '请选择最多三个你会考虑的选项。'],
};
const reflection = {
  yes_no_unsure: [
    ['making', 'hands-on', 'If a simple household object stops working, would you enjoy figuring out what changed?', '如果一件简单的家用品坏了，你会愿意弄清哪里出了问题吗？'],
    ['stories', 'storytelling', 'Would you enjoy telling the same story in two different ways to see what sticks?', '你会愿意用两种方式讲同一个故事，看看哪种更让人印象深刻吗？'],
    ['patterns', 'analytics', 'Would you enjoy looking for patterns in a collection of unfamiliar observations?', '你会愿意在一组陌生的观察记录中寻找规律吗？'],
    ['support', 'empathy', 'Would you enjoy helping someone find a way into a group where they feel out of place?', '你会愿意帮助一位感到格格不入的人找到融入群体的方法吗？'],
    ['explain', 'education', 'Would you enjoy inventing a simple example for an idea someone finds confusing?', '你会愿意用一个简单的例子解释别人觉得难懂的概念吗？'],
    ['process', 'operations', 'Would you enjoy rearranging the steps of a shared task so everyone waits less?', '你会愿意重新安排一项共同任务的步骤，让大家少等一会儿吗？'],
    ['sources', 'research', 'When two sources disagree on something you care about, would you enjoy tracking down the original evidence?', '当两个来源对你关心的问题说法不一时，你会愿意找一找原始证据吗？'],
    ['outline', 'structure', 'Would you enjoy turning a jumble of instructions into a checklist people can follow?', '你会愿意把杂乱的说明整理成别人能照着做的清单吗？'],
    ['appearance', 'visual-design', 'Would you enjoy changing how a sign looks so more people notice the important part?', '你会愿意调整一张告示的外观，让更多人看到重点吗？'],
    ['negotiate', 'communication', 'Would you enjoy helping two people find an arrangement they can both live with?', '你会愿意帮助两个人找到双方都能接受的安排吗？'],
  ],
  preference_scale: [
    ['tempo', 'structure', 'For a project you care about, how important is a predictable pace?', '做一件你在乎的事时，节奏可预期对你有多重要？'],
    ['freedom', 'autonomy', 'How important is choosing your own approach once the goal is clear?', '目标明确后，自由选择做法对你有多重要？'],
    ['feedback', 'people', 'How important is being able to ask someone for feedback while you learn?', '学习过程中，能随时请别人给反馈对你有多重要？'],
    ['iteration', 'experimentation', 'How important is having room to try several approaches before settling on one?', '在确定做法之前，有机会多试几种方案对你有多重要？'],
    ['details', 'quality', 'How important is having time to check details before sharing the result?', '把结果交给别人之前，有时间检查细节对你有多重要？'],
    ['impact', 'public-service', 'How important is seeing how your effort helps people in your community?', '能看到自己的努力如何帮助身边的人，对你有多重要？'],
    ['imagine', 'creativity', 'How important is being allowed to show an idea in a format of your choice?', '可以用自己选的形式表达想法，对你有多重要？'],
    ['observe', 'research', 'How important is having time to read or observe before you start a new task?', '开始新任务前，有时间先阅读或观察对你有多重要？'],
    ['build', 'hands-on', 'How important is being able to make or try something yourself when learning?', '学习时能亲手制作或试一试，对你有多重要？'],
    ['collaboration', 'communication', 'How important is talking through a difficult decision with others?', '遇到难以决定的事时，能与别人一起商量对你有多重要？'],
  ],
  open_ended: [
    ['curiosity', 'research', 'What did you recently look up just because you were curious? What kept you interested?', '最近你出于好奇主动查过什么？是什么让你想继续了解？'],
    ['challenge', 'experimentation', 'Think of a small problem you solved or tried to solve. What did you do first, and what would you try next?', '想一想你解决过或尝试解决的一个小问题。你先做了什么？接着会试什么？'],
    ['values', 'public-service', 'Describe something that felt worth doing even though nobody asked you to do it. Why did it matter?', '说一件没人要求你做、但你觉得值得做的事。它为什么重要？'],
    ['learning', 'education', 'What is something unfamiliar you would like to learn? Describe a first step that feels realistic.', '有什么陌生的东西是你想学的？说说你觉得做得到的第一步。'],
    ['making', 'hands-on', 'If you had an afternoon and whatever materials were already nearby, what might you make or change?', '如果你有一个下午，只用手边已有的材料，你可能会制作或改造什么？'],
    ['feedback', 'people', 'Recall a time someone helped you see things differently. What did they do that you found helpful?', '回想一次别人帮助你换个角度看问题的经历。对方做了什么，让你觉得有帮助？'],
    ['creativity', 'creativity', 'What idea have you wanted to draw, build, write about, or show someone? What attracts you to it?', '有什么想法是你想画出来、做出来、写下来或展示给别人的？它为什么吸引你？'],
    ['tradeoff', 'autonomy', 'Name two things you want from your next activity, course, or role. When might they pull you in different directions?', '说出你对下一项活动、课程或工作角色的两个期待。什么时候它们可能会互相冲突？'],
    ['motive', 'structure', 'What makes you return to a difficult activity after a break? An example from any part of your life is welcome.', '休息之后，是什么让你愿意继续做一件有难度的事？可以举生活中任何方面的例子。'],
    ['community', 'empathy', 'If you could make one place or routine easier for someone else, which would you choose and why?', '如果你能让某个地方或某项日常活动对别人更方便，你会选什么？为什么？'],
  ],
};

function reflectionQuestions() {
  return Object.entries(reflection).flatMap(([type, entries]) => entries.map(([key, tag, text, chinese]) => {
    const labels = type === 'yes_no_unsure'
      ? [['yes', 'Yes', '是', 2], ['no', 'No', '否', 0], ['unsure', 'Unsure', '不确定', 0]]
      : type === 'preference_scale'
        ? [['low', 'Low priority', '优先级低', 0], ['some', 'Somewhat important', '有些重要', 1],
          ['high', 'Very important', '很重要', 2], ['unsure', 'Unsure', '不确定', 0]]
        : [];
    return {
      id: 'v2-' + type + '-' + key, type, dimension: type === 'open_ended' ? 'reflection' : 'preferences',
      text, translations: { 'zh-CN': { text: chinese } }, focus: [tag], allows_custom_answer: type === 'open_ended',
      options: labels.map(([id, label, translation, score]) => ({
        id, label, translations: { 'zh-CN': { label: translation } }, weights: { [tag]: score },
      })),
    };
  }));
}

const scenarios = bank.questions.filter(({ category }) => scenarioCategories.includes(category));
const multiple = bank.questions.filter(({ category }) => multiCategories.includes(category));
export const adaptiveQuestions = [
  ...[...scenarios, ...multiple].map((question) => {
    const multi = multiCategories.includes(question.category);
    const [instruction, chineseInstruction] = multiPrompts[question.category] || [];
    return {
      ...question, id: 'v2-' + question.id,
      // Multiple selections are opt-in. The legacy single-option payload remains valid.
      type: multi ? 'multiple_choice' : 'scenario',
      allows_custom_answer: true,
      ...(multi && {
        max_selections: 3,
        text: question.text + ' ' + instruction,
        translations: { 'zh-CN': { text: question.translations['zh-CN'].text + chineseInstruction } },
      }),
      options: question.options.filter(({ allowsNote }) => !allowsNote),
    };
  }),
  ...reflectionQuestions(),
];

export function selectAdaptiveQuestion(answers, questionFor, signals, stage) {
  const type = schedule[answers.length];
  const shown = answers.map(({ question_id }) => questionFor(question_id));
  const seen = new Set(shown.map(({ id }) => id));
  const fields = new Set(shown.flatMap((q) => q.options.flatMap(({ fieldWeights }) => Object.keys(fieldWeights || {}))));
  const shownTopics = new Set(shown.flatMap(({ focus }) => focus || []));
  const uncertain = shown.slice(-7).flatMap((q, index, recent) =>
    answers[answers.length - recent.length + index]?.option_id === 'unsure' ? q.focus : []);
  const stages = {
    school: ['hobbies', 'interests'], university: ['interests', 'abilities'],
    graduate: ['goals', 'abilities'], working: ['values', 'preferences'], career_changer: ['goals', 'values'],
  };
  return adaptiveQuestions.filter((q) => q.type === type && !seen.has(q.id))
    .map((question) => {
      const focus = question.focus || [];
      const offered = [...new Set(question.options.flatMap(({ fieldWeights }) => Object.keys(fieldWeights || {})))];
      const novelty = focus.filter((tag) => !shownTopics.has(tag)).length / Math.max(1, focus.length);
      const fieldCoverage = offered.filter((field) => !fields.has(field)).length;
      const categoryCoverage = question.category ? shown.filter((q) => q.category === question.category).length : 0;
      const overlap = focus.map((tag) => Math.min(4, signals.tags[tag] || 0)).sort((a, b) => b - a);
      const followUp = answers.length >= 5 ? 0.5 * (overlap[0] || 0) + 0.55 * (overlap[1] || 0) : 0;
      const uncertainty = !['yes_no_unsure', 'preference_scale'].includes(type) &&
        focus.some((tag) => uncertain.includes(tag)) ? 2 : 0;
      const stageFit = (stages[stage] || []).includes(question.category) ? 0.45 : 0;
      return { question, score: 2 * novelty + 1.5 * fieldCoverage - categoryCoverage + followUp + uncertainty + stageFit };
    }).sort((left, right) => right.score - left.score)[0]?.question;
}
