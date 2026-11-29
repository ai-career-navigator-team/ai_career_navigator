export const emptyResumeSelection = { id: '', consent: false }

export function resumeContext(selection) {
  return selection?.id && selection.consent === true
    ? { resume_context: { resume_id: selection.id, consent: true } }
    : {}
}
