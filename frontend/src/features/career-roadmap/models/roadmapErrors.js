export function getRoadmapErrorPresentation(error) {
  switch (error?.code) {
    case 'NOT_CONFIGURED':
      return {
        title: 'Generation service unavailable',
        description: 'The roadmap generation service is not connected yet.',
        retryable: false
      }

    case 'VALIDATION_ERROR':
      return {
        title: 'Review your roadmap setup',
        description: 'Some information is missing or invalid. Please review your choices.',
        retryable: false
      }

    case 'NETWORK_ERROR':
      return {
        title: 'Connection problem',
        description: 'Check your internet connection and try again.',
        retryable: true
      }

    case 'TIMEOUT':
      return {
        title: 'Generation took too long',
        description: 'The service did not respond in time. Please try again.',
        retryable: true
      }

    case 'INVALID_RESPONSE':
      return {
        title: 'Unable to process your roadmap',
        description: 'The service returned an unexpected response. Please try again.',
        retryable: true
      }

    case 'CANCELLED':
      return {
        title: 'Generation cancelled',
        description: 'You can return to your setup without losing your choices.',
        retryable: false
      }

    case 'HTTP_ERROR':
      if (error.details?.status === 429) {
        return {
          title: 'Too many requests',
          description: 'Please wait a moment before trying again.',
          retryable: true
        }
      }

      if ([401, 403].includes(error.details?.status)) {
        return {
          title: 'Access unavailable',
          description: 'Your session or permissions may need to be verified.',
          retryable: false
        }
      }

      return {
        title: 'Roadmap service error',
        description: 'The service could not complete your request.',
        retryable: true
      }

    default:
      return {
        title: 'Something went wrong',
        description: 'An unexpected error occurred. Please try again.',
        retryable: true
      }
  }
}
