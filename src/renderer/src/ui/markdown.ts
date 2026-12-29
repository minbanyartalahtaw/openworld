import { webAddress } from '../../../shared/link'
import { labelOf, paint } from './paint'
import { safe } from './safe'

const deepest = 8
const itemLine = /^( *)([-*+]|\d{1,3}[.)])(?: +(.*))?$/
const fenceLine = /^( *)(`{3,}|~{3,}) *([^`]*)$/
const headLine = /^ {0,3}(#{1,6})(?: +(.*))?$/
const ruleLine = /^ {0,3}([-*_])(?: *\1){2,} *$/
const quoteLine = /^ {0,3}> ?/
const linkAt = /!?\[((?:[^[\]\\]|\\.|\[[^[\]]*\])*)\]\( *<?([^\s()<>]*(?:\([^\s()<>]*\)[^\s()<>]*)*)>?(?: +"[^"\n]*")? *\)/y
const addressAt = /https?:\/\/[^\s<>"`]+/iy
const angledAt = /<(https?:\/\/[^\s<>]+)>/iy
const breakAt = /<br ?\/?>/iy
const dullAt = /[^\\`*_~[!<hH]+/y
const letter = /[A-Za-z0-9]/
const blank = (line: string) => !line.trim()
const indentOf = (line: string) => line.length - line.trimStart().length
const matchAt = (pattern: RegExp, text: string, at: number) => {
  pattern.lastIndex = at
  return pattern.exec(text)
}

/** Where code inside a line starts and ends. Marks in there are not formatting. */
function codeIn(text: string): Map<number, { from: number; to: number; end: number }> {
  const runs = [...text.matchAll(/`+/g)].map((run) => ({ at: run.index, size: run[0].length }))
  const next: (number | undefined)[] = []
  const seen = new Map<number, number>()
  for (let i = runs.length - 1; i >= 0; i--) {
    next[i] = seen.get(runs[i].size)
    seen.set(runs[i].size, i)
  }
  const found = new Map<number, { from: number; to: number; end: number }>()
  for (let i = 0; i < runs.length; i++) {
    const [{ at, size }, close] = [runs[i], next[i]]
    if (close === undefined || text[at - 1] === '\\') continue
    found.set(at, { from: at + size, to: runs[close].at, end: runs[close].at + size })
    i = close
  }
  return found
}

interface Run { at: number; size: number; closes: boolean }

/** Turns the marks inside a text into HTML. `open`: more text is coming, so what is not closed yet counts as closed at the end. */
function inline(text: string, open = false, linked = false, deep = 0): string {
  if (deep > deepest) return safe(text)
  const codes = codeIn(text)
  const runs: Record<string, Run[]> = { '*': [], _: [], '~': [] }
  for (let i = 0; i < text.length;) {
    const code = codes.get(i)
    const list = runs[text[i]] as Run[] | undefined
    let size = 1
    if (code) size = code.end - i
    else if (text[i] === '\\') size = 2
    else if (list) {
      while (text[i + size] === text[i]) size++
      list.push({ at: i, size, closes: i > 0 && !/\s/.test(text[i - 1]) })
    }
    i += size
  }
  const passed: Record<string, number> = { '*': 0, _: 0, '~': 0 }
  const dead = new Set<string>()
  const lastBracket = text.lastIndexOf('[')
  const closing = (mark: string, size: number, from: number) => {
    const key = mark.repeat(size)
    if (dead.has(key)) return -1
    const list = runs[mark]
    while (passed[mark] < list.length && list[passed[mark]].at < from) passed[mark]++
    for (let i = passed[mark]; i < list.length; i++) {
      const run = list[i]
      const fits = size === 1 ? run.size === 1 || run.size === 3 : size === 2 ? run.size === 2 || (run.size === 3 && mark !== '~') : run.size === 3
      const tight = mark === '_' || (mark === '*' && size === 1)
      if (run.closes && fits && !(tight && letter.test(text[run.at + run.size] ?? ''))) return run.at + run.size - size
    }
    dead.add(key)
    return -1
  }
  const deeper = (from: number, to: number, link = linked) => inline(text.slice(from, to), open && to === text.length, link, deep + 1)
  const anchor = (address: string, inner: string) => `<a href="${safe(address)}" data-link>${inner}</a>`
  let html = ''
  for (let i = 0; i < text.length;) {
    const dull = matchAt(dullAt, text, i)
    if (dull) {
      html += safe(dull[0])
      i += dull[0].length
      continue
    }
    const c = text[i]
    const code = codes.get(i)
    if (code) {
      const inside = text.slice(code.from, code.to).replace(/\n/g, ' ')
      html += `<code>${safe(inside.length > 2 && inside.startsWith(' ') && inside.endsWith(' ') ? inside.slice(1, -1) : inside)}</code>`
      i = code.end
      continue
    }
    if (c === '`') {
      let end = i
      while (text[end] === '`') end++
      if (open && end === text.length) break
      if (open && end - i === 1) return `${html}<code>${safe(text.slice(end))}</code>`
      html += text.slice(i, end)
      i = end
      continue
    }
    if (c === '\\' && /[*_~`[\]|#<>!-]/.test(text[i + 1] ?? '')) {
      html += safe(text[i + 1])
      i += 2
      continue
    }
    if (c in runs) {
      let end = i
      while (text[end] === c) end++
      const size = end - i
      if (open && end === text.length) break
      const [before, after] = [text[i - 1] ?? '', text[end] ?? '']
      const opens = after && !/\s/.test(after) && (c === '~' ? size === 2 : size <= 3) && !(letter.test(before) && (c === '_' || size === 1))
      const to = opens ? closing(c, size, end) : -1
      if (opens && (to > end || (to < 0 && open))) {
        const stop = to < 0 ? text.length : to
        const [first, last] = c === '~' ? ['<s>', '</s>'] : size === 1 ? ['<i>', '</i>'] : size === 2 ? ['<strong>', '</strong>'] : ['<strong><i>', '</i></strong>']
        html += first + deeper(end, stop) + last
        i = to < 0 ? stop : stop + size
      } else {
        html += text.slice(i, end)
        i = end
      }
      continue
    }
    if (c === '[' || (c === '!' && text[i + 1] === '[')) {
      const found = matchAt(linkAt, text, i)
      if (found) {
        const [whole, label, target] = found
        const address = webAddress(target)
        const start = i + (c === '!' ? 2 : 1)
        const inner = label.trim() ? deeper(start, start + label.length, true) : safe(address ?? '')
        const shown = c === '!' && !label.trim() ? 'Picture' : inner
        html += address && !linked ? anchor(address, shown) : c === '!' || !target || label === target ? shown : `${shown} (${safe(target)})`
        i += whole.length
        continue
      }
      if (open && lastBracket === i + (c === '!' ? 1 : 0)) {
        const half = /^\[([^\]]*)(?:$|\]\([^)]*$)/.exec(text.slice(lastBracket))
        if (half) return html + inline(half[1], true, true, deep + 1)
      }
    }
    if (c === '<') {
      const line = matchAt(breakAt, text, i)
      const found = line ? null : matchAt(angledAt, text, i)
      const address = found && webAddress(found[1])
      if (line ?? address) {
        html += line ? '\n' : linked ? safe(found![1]) : anchor(address!, safe(found![1]))
        i += (line ?? found!)[0].length
        continue
      }
    }
    if ((c === 'h' || c === 'H') && !letter.test(text[i - 1] ?? '')) {
      const found = matchAt(addressAt, text, i)?.[0]
      if (found) {
        const shown = trimmed(found)
        const address = webAddress(shown)
        html += address && !linked ? anchor(address, safe(shown)) : safe(shown)
        i += shown.length
        continue
      }
    }
    html += safe(c)
    i++
  }
  return html
}

/** An address in a sentence, without the full stop or the bracket behind it. */
function trimmed(address: string): string {
  let end = address.length
  let extra = 0
  for (const c of address) extra += c === ')' ? 1 : c === '(' ? -1 : 0
  for (; end > 8; end--) {
    const c = address[end - 1]
    if (c === ')' && extra > 0) extra--
    else if (!'.,:;!?\'*_~]'.includes(c)) break
  }
  return address.slice(0, end)
}

function cellsOf(row: string): string[] {
  const line = row.trim()
  const codes = codeIn(line)
  const cells: string[] = []
  let from = line.startsWith('|') ? 1 : 0
  for (let i = from; i < line.length; i++) {
    const code = codes.get(i)
    if (code) i = code.end - 1
    else if (line[i] === '\\') i++
    else if (line[i] === '|') {
      cells.push(line.slice(from, i).trim())
      from = i + 1
    }
  }
  if (from < line.length) cells.push(line.slice(from).trim())
  return cells
}
const isTable = (head: string, under: string | undefined) => {
  if (!head.includes('|') || !under || !/^[\s|:-]+$/.test(under) || !under.includes('-')) return false
  const marks = cellsOf(under)
  return marks.every((mark) => /^:?-+:?$/.test(mark)) && marks.length === cellsOf(head).length
}

const starts = (line: string, next: string | undefined) => {
  const item = itemLine.exec(line)
  return fenceLine.test(line) || headLine.test(line) || ruleLine.test(line) || quoteLine.test(line) || (item?.[3] && /^(?:[-*+]|1[.)])$/.test(item[2])) || isTable(line, next)
}

function read(lines: string[], open: boolean, deep = 0): string[] {
  const blocks: string[] = []
  for (let i = 0; i < lines.length;) {
    const line = lines[i]
    if (blank(line)) {
      i++
      continue
    }
    const fence = fenceLine.exec(line)
    if (fence) {
      const [, indent, marks, about] = fence
      const code: string[] = []
      for (i++; i < lines.length; i++) {
        const end = lines[i].trim()
        if (end.length >= marks.length && end === marks[0].repeat(end.length)) break
        code.push(lines[i].slice(Math.min(indent.length, indentOf(lines[i]))))
      }
      i++
      const language = about.trim().split(/[\s{,:]/)[0]
      blocks.push(`<div class="code"><div class="lang"><span>${safe(labelOf(language))}</span><button type="button" data-copy>Copy</button></div><pre tabindex="0"><code>${paint(code.join('\n'), language)}</code></pre></div>`)
      continue
    }
    const head = headLine.exec(line)
    if (head) {
      i++
      const title = (head[2] ?? '').trim()
      let end = title.length
      while (title[end - 1] === '#') end--
      const size = head[1].length < 3 ? 'h4' : head[1].length === 3 ? 'h5' : 'h6'
      blocks.push(`<${size}>${inline(end === 0 || title[end - 1] === ' ' ? title.slice(0, end).trim() : title, open && i === lines.length)}</${size}>`)
      continue
    }
    if (ruleLine.test(line)) {
      i++
      blocks.push('<hr>')
      continue
    }
    if (deep < deepest && quoteLine.test(line)) {
      const inner: string[] = []
      for (; i < lines.length && quoteLine.test(lines[i]); i++) inner.push(lines[i].replace(quoteLine, ''))
      blocks.push(`<blockquote>${read(inner, open && i === lines.length, deep + 1).join('')}</blockquote>`)
      continue
    }
    if (isTable(line, lines[i + 1])) {
      const sides = cellsOf(lines[i + 1]).map((mark) => (mark.endsWith(':') ? (mark.startsWith(':') ? ' class="mid"' : ' class="end"') : ''))
      const row = (text: string, tag: string, last: boolean) => `<tr>${cellsOf(text).map((cell, at, all) => `<${tag}${sides[at] ?? ''}>${inline(cell, last && at === all.length - 1)}</${tag}>`).join('')}</tr>`
      const top = row(line, 'th', false)
      const rows: string[] = []
      for (i += 2; i < lines.length && lines[i].includes('|') && !blank(lines[i]); i++) rows.push(row(lines[i], 'td', open && i === lines.length - 1))
      blocks.push(`<div class="sheet" tabindex="0"><table><thead>${top}</thead><tbody>${rows.join('')}</tbody></table></div>`)
      continue
    }
    const item = deep < deepest && itemLine.exec(line)
    if (item) {
      const [base, ordered] = [item[1].length, item[2].length > 1]
      const items: string[][] = []
      let width = 0
      for (; i < lines.length; i++) {
        let at = i
        while (at < lines.length && blank(lines[at])) at++
        if (at === lines.length) {
          i = at
          break
        }
        const [indent, found] = [indentOf(lines[at]), itemLine.exec(lines[at])]
        if (found && indent < base + 2) {
          if (found[2].length > 1 !== ordered || ruleLine.test(lines[at])) break
          items.push([found[3] ?? ''])
          width = indent + found[2].length + 1
        } else if (indent >= base + 2) {
          for (; i < at; i++) items.at(-1)!.push('')
          items.at(-1)!.push(lines[at].slice(Math.min(indent, width)))
        } else break
        i = at
      }
      const tag = ordered ? 'ol' : 'ul'
      const start = ordered && parseInt(item[2]) !== 1 ? ` start="${parseInt(item[2])}"` : ''
      blocks.push(`<${tag}${start}>${items.map((one, at) => {
        const box = /^\[([ xX])\](?: |$)/.exec(one[0])
        const inner = read(box ? [one[0].slice(4), ...one.slice(1)] : one, open && i === lines.length && at === items.length - 1, deep + 1).join('')
        return box ? `<li class="todo"><span class="box" role="img" aria-label="${box[1] === ' ' ? 'To do' : 'Done'}">${box[1] === ' ' ? '' : '✓'}</span><div>${inner}</div></li>` : `<li>${inner}</li>`
      }).join('')}</${tag}>`)
      continue
    }
    const text = [line]
    for (i++; i < lines.length && !blank(lines[i]) && !starts(lines[i], lines[i + 1]); i++) text.push(lines[i])
    blocks.push(`<p>${inline(text.join('\n').trimEnd(), open && i === lines.length)}</p>`)
  }
  return blocks
}

/** Leaves out the end of a text that is still being written, where it is not clear yet what it becomes. */
function settled(all: string[]): string[] {
  let [marks, since] = ['', 0]
  all.forEach((line, i) => {
    const bare = line.trim()
    if (!marks) [marks, since] = [fenceLine.exec(line)?.[2] ?? '', i]
    else if (bare.length >= marks.length && bare === marks[0].repeat(bare.length)) marks = ''
  })
  const lines = !marks && all.length > 1 && blank(all.at(-1)!) ? all.slice(0, -1) : all
  const last = lines.at(-1)!.trim()
  if (marks) return since === lines.length - 1 || (last && last.length < marks.length && last === marks[0].repeat(last.length)) ? lines.slice(0, -1) : lines
  if (/^(?:[-*+] \[[ xX]?\]?|\d{1,3}[.)]|#{1,6}|>|[-*+_`~]{1,3})$/.test(last) && !ruleLine.test(last)) return lines.slice(0, -1)
  let from = lines.length
  while (from > 0 && lines[from - 1].trimStart().startsWith('|')) from--
  const size = lines.length - from
  return size && size < 3 && !isTable(lines[from], lines[from + 1]) ? lines.slice(0, from) : lines
}

/** Turns Markdown into HTML, one piece for each paragraph, list, table or box of code. `open`: the text is still being written. */
export function markdown(text: string, open = false): string[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n').map((line) => line.replace(/^[ \t]+/, (space) => space.replace(/\t/g, '    ')))
  return read(open ? settled(lines) : lines, open)
}
