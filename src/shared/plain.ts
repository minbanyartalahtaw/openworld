/** A short text without the marks of its formatting, for a place with room for one line. */
export const plain = (text: string): string => {
  const start = text.slice(0, 400)
  const clean = start
    .replace(/^ *(?:`{3,}|~{3,}).*$/gm, '')
    .replace(/^[ |:-]*-[ |:-]*$/gm, '')
    .replace(/^ *(?:(?:#{1,6}|>|[-*+]|\d{1,3}[.)]) +(?:\[[ xX]\] +)?)+/gm, (marks) => /\d+[.)] /.exec(marks)?.[0] ?? '')
    .replace(/!?\[([^[\]\n]*)\]\([^()\s]*\)/g, '$1')
    .replace(/\*\*|~~|`/g, '')
    .replace(/(?<![\w*])[*_]{1,2}(?=[^\s*_])([^*_\n]*[^\s*_])[*_]{1,2}(?![\w*])/g, '$1')
    .replace(/ *\| */g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return clean || start.trim()
}
