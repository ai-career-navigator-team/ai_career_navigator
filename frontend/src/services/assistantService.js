const ASSISTANT_API_PATH = '/api/ai/assistant'

export async function sendAssistantMessage(messages, { signal } = {}) {
  const response = await fetch(ASSISTANT_API_PATH, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      messages: messages.map(({ role, content }) => ({ role, content }))
    }),
    signal
  })

  const responseText = await response.text()
  let payload

  try {
    payload = JSON.parse(responseText)
  } catch {
    if (!response.ok) {
      throw new Error(`Assistant request failed with status ${response.status}.`)
    }

    throw new Error('Assistant API returned invalid JSON.')
  }

  if (!response.ok) {
    const errorMessage = payload?.error?.message
    throw new Error(
      typeof errorMessage === 'string' && errorMessage.trim()
        ? errorMessage
        : `Assistant request failed with status ${response.status}.`
    )
  }

  if (
    typeof payload?.id !== 'string' ||
    payload.role !== 'assistant' ||
    typeof payload.content !== 'string' ||
    typeof payload.createdAt !== 'string'
  ) {
    throw new Error('Assistant API returned an invalid response.')
  }

  return payload
}
