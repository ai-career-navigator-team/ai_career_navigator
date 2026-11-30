export function sessionReturnTo(value) {
  // eslint-disable-next-line no-control-regex -- Browsers can strip controls while parsing URLs.
  return typeof value === 'string' && /^\/(?![\\/])[^\\\x00-\x1f\x7f]*$/.test(value)
    ? value : '/dashboard'
}
