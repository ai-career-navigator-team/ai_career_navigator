// Selecting an activity expresses an interest. It supplies no evidence of qualifications.
const activities = [
  ['Technology & AI', /\b(?:coding|code|programming|software|databases?|statistics)\b|编程|写代码|软件开发|数据库|统计/u, [
    ['Tinker with an app or digital tool', '摆弄应用或数字工具', ['coding', 'technology']],
    ['Look for patterns in numbers or records', '从数字或记录里寻找规律', ['analytics', 'data']],
    ['Figure out why a device is acting oddly', '弄清设备为什么出问题', ['troubleshooting', 'testing']],
    ['Build and test a small feature', '制作并测试一个小功能', ['coding', 'testing']],
    ['Compare two data sets and explain what changed', '比较两组数据并解释变化', ['analytics', 'statistics']],
    ['Trace a recurring error and test a fix', '追踪反复出现的错误并测试修复办法', ['troubleshooting', 'quality']],
  ]],
  ['Art & Design', /\b(?:illustration|graphic design|visual design|drawing|photography|typography)\b|插画|平面设计|视觉设计|画画|摄影|排版/u, [
    ['Draw, arrange images, or experiment with colour', '画画、排列图像或尝试配色', ['visual-design', 'creativity']],
    ['Make something look clearer and easier to use', '把东西设计得更清楚、更好用', ['user-experience', 'visual-design']],
    ['Try a new style with shapes, textures, or materials', '用形状、质感或材料尝试新风格', ['creativity', 'materials']],
    ['Create two visual layouts and compare their effects', '做两种视觉版式并比较效果', ['visual-design', 'typography']],
    ['Make a rough prototype and watch someone try it', '做一个粗略原型，观察别人试用', ['user-experience', 'prototyping']],
    ['Turn a theme into a consistent visual style', '把一个主题转化为统一的视觉风格', ['visual-design', 'creativity']],
  ]],
  ['Law & Legal', /\b(?:legal|legislation|law|contracts?|court cases?)\b|法律|立法|合同|判例/u, [
    ['Read both sides of a disagreement and weigh the arguments', '了解争议双方的说法并权衡论点', ['legal-research', 'investigation']],
    ['Work out what a rule or agreement actually means', '弄清一条规则或协议到底是什么意思', ['legal-research', 'policy']],
    ['Follow a dispute and check how the evidence fits', '追踪一场争议并核对证据如何对应', ['investigation', 'writing']],
    ['Check which facts support a position and which are missing', '核对哪些事实支持一种立场、还有哪些事实缺失', ['legal-research', 'investigation']],
    ['Summarize what each side agreed to in plain language', '用通俗语言总结双方同意的内容', ['documentation', 'writing']],
    ['Compare two interpretations of a written rule', '比较对同一书面规则的两种解释', ['policy', 'research']],
  ]],
  ['Medicine & Healthcare', /\b(?:healthcare|public health|health education|medicine|rehabilitation)\b|医疗|公共卫生|健康科普|康复/u, [
    ['Learn how the body responds to changes in daily habits', '了解身体如何对日常习惯的变化作出反应', ['healthcare', 'science']],
    ['Read about how people recover or manage their health', '阅读关于康复或健康管理的资料', ['healthcare', 'research']],
    ['Make health information easier for people to follow', '把健康信息讲得更容易理解', ['health-education', 'education']],
    ['Check the sources behind a public health handout', '核对公共健康宣传资料背后的来源', ['health-education', 'research']],
    ['Plan how to make a clinic visit easier to navigate', '规划怎样让就诊流程更容易理解', ['healthcare', 'operations']],
    ['Compare the daily tasks in two healthcare support roles', '比较两个健康服务岗位的日常任务', ['healthcare', 'patient-care']],
  ]],
  ['Psychology & Mental Health', /\b(?:psychology|mental health|active listening|counselling|counseling)\b|心理|心理咨询|主动倾听/u, [
    ['Notice what helps someone feel heard in a conversation', '观察怎样交流能让人感到被倾听', ['empathy', 'psychology']],
    ['Explore how habits and emotions influence decisions', '探索习惯和情绪如何影响决定', ['psychology', 'research']],
    ['Find out what helps people feel comfortable in a group', '了解怎样让人在小组里感到自在', ['empathy', 'people']],
    ['Compare how different listening approaches affect a discussion', '比较不同倾听方式如何影响讨论', ['active-listening', 'empathy']],
    ['Read a study about habits and explain its limits', '读一项习惯研究并说明它的局限', ['psychology', 'research']],
    ['Map out what makes it easier for someone to ask for support', '梳理哪些因素能让人更容易寻求帮助', ['psychology', 'people']],
  ]],
  ['Business & Finance', /\b(?:finance|budgeting|accounting|marketing|business)\b|财务|预算|会计|营销|商业/u, [
    ['Compare what things cost and how to use a budget', '比较价格并琢磨怎样安排预算', ['finance', 'analytics']],
    ['Work out why people choose one product over another', '琢磨人们为什么选择某种产品', ['marketing', 'strategy']],
    ['Organize time and supplies for a shared activity', '为共同活动安排时间和物资', ['operations', 'planning']],
    ['Build a simple budget and compare two scenarios', '做一份简单预算并比较两种情况', ['finance', 'financial-modeling']],
    ['Interview potential users before deciding what to offer', '决定提供什么之前先访谈潜在用户', ['marketing', 'research']],
    ['Find a bottleneck in a workflow and propose a change', '找出流程中的瓶颈并提出改动', ['operations', 'process-mapping']],
  ]],
  ['Education & Research', /\b(?:teaching|teach|tutor|tutoring|lesson plans?|learning design)\b|教学|辅导|课程设计|教案/u, [
    ['Find an example that helps someone understand a new idea', '找一个例子帮助别人理解新概念', ['education', 'communication']],
    ['Read several sources to answer a question that interests you', '查阅几个来源来回答感兴趣的问题', ['research', 'writing']],
    ['Turn an unfamiliar subject into a small learning activity', '把陌生主题变成一个小学习活动', ['education', 'instructional-design']],
    ['Create an exercise and ask a learner which part was unclear', '做一个练习并询问学习者哪里不清楚', ['education', 'instructional-design']],
    ['Design a small comparison to examine an open question', '设计一个小对照来探究尚无答案的问题', ['research', 'experiment-design']],
    ['Organize resources so different learners can find a starting point', '整理资源，让不同的学习者都能找到入门点', ['education', 'organization']],
  ]],
  ['Engineering & Architecture', /\b(?:engineering|architecture|floor plans?|mechanical|mechanisms?)\b|工程|建筑|平面图|机械/u, [
    ['Fix, assemble, or take apart an everyday object', '修理、组装或拆看日常用品', ['hands-on', 'troubleshooting']],
    ['Sketch how furniture or rooms could fit together', '画出家具或房间如何布置的草图', ['spatial-design', 'technical-drawing']],
    ['Compare which materials hold up better in use', '比较不同材料在使用中哪种更耐用', ['materials', 'testing']],
    ['Measure a space and compare two workable layouts', '测量一个空间并比较两个可行布局', ['spatial-design', 'technical-drawing']],
    ['Build a small model and see where it bends under weight', '制作小模型并观察受重时哪里会弯曲', ['prototyping', 'materials']],
    ['Compare two ways to make a mechanism easier to maintain', '比较两种让机械装置更易维护的办法', ['mechanical-design', 'troubleshooting']],
  ]],
  ['Media & Communication', /\b(?:journalism|podcasts?|reporting|documentaries|video editing)\b|新闻|播客|采访|纪录片|视频剪辑/u, [
    ['Write a story or record something worth sharing', '写一个故事或记录值得分享的内容', ['writing', 'storytelling']],
    ['Interview someone about a topic people overlook', '就一个常被忽略的话题采访别人', ['interviewing', 'reporting']],
    ['Edit photos, audio, or video into a clear story', '把照片、音频或视频剪成清晰的故事', ['editing', 'storytelling']],
    ['Interview two people and outline how their accounts differ', '采访两个人并梳理他们的讲述有哪些差异', ['interviewing', 'reporting']],
    ['Edit a short piece for an audience new to the topic', '为不了解该话题的受众编辑一段简短内容', ['writing', 'editing']],
    ['Storyboard a short explanation and check what viewers remember', '为简短讲解画分镜并了解观众记住了什么', ['storytelling', 'video-production']],
  ]],
  ['Environment & Social Impact', /\b(?:ecology|wildlife|sustainability|conservation|recycling)\b|生态|野生动物|可持续|环保|回收/u, [
    ['Notice wildlife, water, or changes in a local green space', '观察野生动物、水域或本地绿地的变化', ['ecology', 'science']],
    ['Help a community group make an activity more accessible', '帮助社区团体让活动更便于参与', ['public-service', 'accessibility']],
    ['Look for ways to reduce waste or use fewer resources', '寻找减少浪费或节省资源的办法', ['sustainability', 'analytics']],
    ['Record changes at two outdoor sites and compare them', '记录两个户外地点的变化并进行比较', ['ecology', 'field-research']],
    ['Ask residents what gets in the way of using a local service', '询问居民使用本地服务时遇到哪些困难', ['public-service', 'interviewing']],
    ['Compare where a shared space could cut waste most easily', '比较共享空间中哪里最容易减少浪费', ['sustainability', 'operations']],
  ]],
];

function option(id, label, zh, tags = [], field, weight = 0) {
  return {
    id, label, translations: { 'zh-CN': { label: zh } },
    weights: Object.fromEntries(tags.map((tag) => [tag, 1])),
    ...(field && { fieldWeights: { [field]: weight } }),
  };
}

function question(id, type, dimension, text, zh, options, metadata) {
  return {
    id: 'direction-' + id, type, dimension, text, translations: { 'zh-CN': { text: zh } },
    options, allows_custom_answer: true,
    ...(type === 'multiple_choice' && { max_selections: 3 }),
    offeredFields: [], focus: [], ...metadata,
  };
}

const opening = [
  ['free-time', 'When you have time to yourself, what sounds worth exploring? Choose up to three.', '有空闲时间时，你愿意探索什么？最多选三项。'],
  ['curiosity', 'Which activities could hold your attention even without an assignment? Choose up to three.', '没有人布置任务时，哪些活动也能吸引你？最多选三项。'],
  ['afternoon', 'If you had a free afternoon to try something, what might you choose? Choose up to three.', '如果有一个空闲下午可以尝试新事物，你会选什么？最多选三项。'],
];

export const directionQuestions = [
  ...opening.map(([id, en, zh], index) => question(id, 'multiple_choice', 'interests', en, zh, [
    ...activities.map(([field, , choices], fieldIndex) => option(String(fieldIndex + 1), ...choices[index], field, 2)),
    option('unsure', 'I am still exploring', '我还在探索'),
  ], { phases: [1], offeredFields: activities.map(([field]) => field) })),
  ...activities.map(([field, , choices], index) => question('try-' + (index + 1), 'scenario', 'interests',
    'A group offers a short activity you can try at your own pace. Which task would you choose?',
    '一个小组提供可以按自己节奏尝试的短活动。你会选择哪项任务？',
    [...choices.slice(3).map((choice, i) => option(String(i + 1), ...choice, field, 2.5)),
      option('none', 'I would choose a different kind of activity', '我会选另一类活动')],
    { phases: [3], focus: [...new Set(choices.flatMap((choice) => choice[2]))], offeredFields: [field], directionField: field })),
  question('personal-interest', 'open_ended', 'reflection',
    'What have you chosen to spend time on lately, and what made it enjoyable?',
    '最近你主动把时间花在了什么事情上？其中哪部分让你觉得有趣？', [], { phases: [1] }),
  question('curiosity-example', 'open_ended', 'reflection',
    'What is something you recently wanted to learn, make, or help with? What drew you to it?',
    '最近有什么是你想学、想做或想帮忙的？是什么吸引了你？', [], { phases: [1] }),
];

export function reflectionDirectionFields(text) {
  const fields = new Set();
  for (const clause of text.toLowerCase().split(/[.!?;。！？；\n]|\b(?:but|however)\b|但是|不过/u)) {
    if (/\b(?:no|not|never|without|avoid|dislike|don['’]t|cannot|can['’]t|unsure)\b|不喜欢|不想|不愿|不擅长|不会|不确定|不太|没有|从不|无意/u.test(clause)) continue;
    for (const [field, pattern] of activities) if (pattern.test(clause)) fields.add(field);
  }
  return [...fields].slice(0, 3);
}
