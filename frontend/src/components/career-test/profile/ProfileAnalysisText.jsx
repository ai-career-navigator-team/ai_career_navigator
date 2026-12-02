export function ProfileAnalysisText({ value }) {
  if (typeof value === 'string') {
    return value.split(/\r?\n(?:[^\S\r\n]*\r?\n)+/).map((paragraph, index) => <p key={index} dir="auto">{paragraph}</p>)
  }
  if (!value?.length) return <p>{value ? 'No items were reported.' : 'Unavailable.'}</p>
  return <ul>{value.map((item, index) => <li key={index} dir="auto">{item}</li>)}</ul>
}
