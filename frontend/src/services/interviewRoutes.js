export const interviewHome = '/interview-simulator'
export const interviewEndpoint = '/api/interviews'
export const sessionUrl = (id) => interviewHome + '/session?id=' + encodeURIComponent(id)
export const resultsUrl = (id) => interviewHome + '/results/' + encodeURIComponent(id)
