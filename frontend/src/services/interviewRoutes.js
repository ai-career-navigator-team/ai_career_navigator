export const interviewHome = '/interview-simulator'
export const interviewEndpoint = '/api/interviews'
export const sessionUrl = (id) => interviewHome + '/session?id=' + encodeURIComponent(id)
export const resultsUrl = (id) => interviewHome + '/results/' + encodeURIComponent(id)

export const interviewModes = {
  technical: ['Technical Interview', '技术面试', 'technical'],
  behavioral: ['Behavioral Interview', '行为面试', 'behavioral'],
  mixed: ['General Interview', '通用面试', 'general'],
  custom: ['Custom Interview', '自定义面试', 'custom']
}
