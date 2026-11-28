function key(value) {
  return typeof value === 'string' ? value.trim() : ''
}

export function getSkillWorkspace(profile) {
  const workspace = key(profile?.workspaceId)
  const userId = key(profile?.id)
  const email = key(profile?.email).toLowerCase()
  const username = key(profile?.username).toLowerCase()

  if (userId) return JSON.stringify(['id', userId, workspace])
  if (email) return JSON.stringify(['email', email, workspace])
  if (username) return JSON.stringify(['username', username, workspace])
  return JSON.stringify(['guest', workspace])
}
