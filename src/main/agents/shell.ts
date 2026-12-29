export interface Word { text: string; loose: boolean; glob: boolean; quoted: boolean }
export interface Redirect { op: string; to: Word }
export interface Simple { words: Word[]; redirects: Redirect[]; piped: boolean; body: string | null; inner: Script[] }
export type Script = Simple[]

const deepest = 12
const names = /^[A-Za-z_]\w*/

export function parse(source: string, vars: Map<string, string>, depth = 0): Script {
  const script: Script = []
  if (depth > deepest) return [{ words: [{ text: '', loose: true, glob: false, quoted: false }], redirects: [], piped: false, body: null, inner: [] }]
  const text = source.replace(/\r\n/g, '\n').replace(/\\\n/g, '')
  let now: Simple = { words: [], redirects: [], piped: false, body: null, inner: [] }
  let word: Word | null = null
  let redirect: string | null = null
  const waiting: { owner: Simple; end: string; strip: boolean; plain: boolean }[] = []
  let at = 0

  const open = (): Word => word ??= { text: '', loose: false, glob: false, quoted: false }
  const nested = (inside: string): void => {
    now.inner.push(parse(inside, new Map(vars), depth + 1))
    open().loose = true
  }
  const endWord = (): void => {
    if (!word) return
    if (redirect === '<<' || redirect === '<<-') waiting.push({ owner: now, end: word.text, strip: redirect === '<<-', plain: word.quoted })
    else if (redirect) now.redirects.push({ op: redirect, to: word })
    else {
      const first = now.words[0]?.text
      const set = (first === undefined || /^(?:export|local|declare|readonly|typeset)$/.test(first)) && /^([A-Za-z_]\w*)=([\s\S]*)$/.exec(word.text)
      if (set && set[1] !== undefined) {
        if (word.loose && set[2] !== '$!') vars.delete(set[1])
        else vars.set(set[1], set[2] ?? '')
      } else if (first === 'for' || first === 'read' || first === 'unset') vars.delete(word.text)
      now.words.push(word)
    }
    redirect = null
    word = null
  }
  const endCommand = (pipe = false): void => {
    endWord()
    if (now.words.length || now.redirects.length || now.inner.length) script.push(now)
    now = { words: [], redirects: [], piped: pipe, body: null, inner: [] }
  }
  const closing = (from: number): number => {
    let level = 1
    let quote = ''
    for (let i = from; i < text.length; i++) {
      const c = text[i]
      if (c === '\\' && quote !== "'") i++
      else if (quote) { if (c === quote) quote = '' }
      else if (c === '"' || c === "'") quote = c
      else if (c === '(') level++
      else if (c === ')' && --level === 0) return i
    }
    return text.length
  }
  const dollar = (): void => {
    const next = text[at + 1]
    const target = open()
    if (next === '(') {
      const end = closing(at + 2)
      nested(text.slice(at + 2, end))
      at = end + 1
      return
    }
    const braced = next === '{'
    const name = names.exec(text.slice(at + (braced ? 2 : 1)))?.[0]
    const end = braced ? text.indexOf('}', at) : at + 1 + (name?.length ?? 1)
    const stop = end < 0 ? text.length : end + (braced ? 1 : 0)
    const raw = text.slice(at, stop)
    const known = name && (!braced || raw === `\${${name}}`) ? vars.get(name) : undefined
    if (known !== undefined) target.text += known
    else if (next === undefined || /[\s"]/.test(next)) target.text += '$'
    else {
      target.loose = true
      target.text += raw
      if (braced && raw.includes('$(')) nested(raw.slice(raw.indexOf('$(') + 2))
    }
    at = next === undefined || /[\s"]/.test(next) ? at + 1 : stop
  }
  const tick = (): void => {
    let end = at + 1
    while (end < text.length && text[end] !== '`') end += text[end] === '\\' ? 2 : 1
    nested(text.slice(at + 1, end).replace(/\\([`$\\])/g, '$1'))
    at = end + 1
  }
  const bodies = (): void => {
    for (const { owner, end, strip, plain } of waiting.splice(0)) {
      const lines: string[] = []
      while (at < text.length) {
        const stop = text.indexOf('\n', at)
        const line = text.slice(at, stop < 0 ? text.length : stop)
        at = stop < 0 ? text.length : stop + 1
        if ((strip ? line.replace(/^\t+/, '') : line) === end) break
        lines.push(line)
      }
      owner.body = lines.join('\n')
      if (!plain) for (const [, dollars, ticks] of owner.body.matchAll(/\$\(([^)]*)\)|`([^`]*)`/g)) owner.inner.push(parse(dollars ?? ticks ?? '', new Map(vars), depth + 1))
    }
  }

  while (at < text.length) {
    const c = text[at] ?? ''
    const two = text.slice(at, at + 2)
    if (c === '\n') {
      endCommand()
      at++
      bodies()
    } else if (/\s/.test(c)) {
      endWord()
      at++
    } else if (c === '#' && !word) {
      const stop = text.indexOf('\n', at)
      at = stop < 0 ? text.length : stop
    } else if (c === "'") {
      const stop = text.indexOf("'", at + 1)
      const target = open()
      target.text += text.slice(at + 1, stop < 0 ? text.length : stop)
      target.quoted = true
      at = stop < 0 ? text.length : stop + 1
    } else if (two === "$'") {
      let stop = at + 2
      while (stop < text.length && text[stop] !== "'") stop += text[stop] === '\\' ? 2 : 1
      const inside = text.slice(at + 2, stop)
      const target = open()
      target.text += inside
      if (inside.includes('\\')) target.loose = true
      at = stop + 1
    } else if (c === '"') {
      open().quoted = true
      at++
      while (at < text.length && text[at] !== '"') {
        if (text[at] === '\\') {
          open().text += /["\\$`]/.test(text[at + 1] ?? '') ? text[at + 1] ?? '' : text.slice(at, at + 2)
          at += 2
        } else if (text[at] === '$') dollar()
        else if (text[at] === '`') tick()
        else open().text += text[at++] ?? ''
      }
      at++
    } else if (c === '\\') {
      open().text += text[at + 1] ?? ''
      at += 2
    } else if (c === '$') dollar()
    else if (c === '`') tick()
    else if ((c === '<' || c === '>') && text[at + 1] === '(') {
      const end = closing(at + 2)
      nested(text.slice(at + 2, end))
      at = end + 1
    } else if (c === '<' || c === '>' || two === '&>') {
      if (word && /^\d+$/.test((word as Word).text)) word = null
      endWord()
      const op = /^(?:&>>|&>|<<<|<<-|<<|<>|<&|<|>>|>&|>\||>)/.exec(text.slice(at))?.[0] ?? c
      at += op.length
      redirect = op
    } else if (c === '|' || c === '&' || c === ';') {
      endCommand(two === '|&' || (c === '|' && two !== '||'))
      at += ['||', '&&', ';;', '|&'].includes(two) ? 2 : 1
    } else if (c === '(' || c === ')') {
      endCommand()
      at++
    } else {
      const target = open()
      if (/[*?[]/.test(c) || (c === '{' && /^\{[^{}\s]*(?:,|\.\.)[^{}\s]*\}/.test(text.slice(at)))) target.glob = true
      target.text += c
      at++
    }
  }
  endCommand()
  return script
}
