import { safe } from './safe'

const most = 20_000
const text = String.raw`"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?`
const word = String.raw`\b\d[\w.]*|[A-Za-z_$][\w$]*`
const slashes = String.raw`\/\/.*|\/\*[^]*?(?:\*\/|$)`
const hash = String.raw`(?<!\S)#.*`

const kinds = {
  curly: [`(${slashes})|(${text}|\`(?:[^\`\\\\]|\\\\[^])*\`?)|${word}`, 'abstract as async await bool boolean break case catch char class const continue debugger default defer delete do double else enum export extends extern false final finally float fn for foreach from func function go if impl implements import in instanceof int interface is let long loop match mod module mut namespace new nil null number of override package private protected pub public readonly return self short static string struct super switch this throw throws trait true try type typeof undefined unsafe use using val var virtual void when where while yield'],
  rust: [`(${slashes})|("(?:[^"\\\\]|\\\\[^])*"?|'(?:[^'\\\\\\n]|\\\\.)')|${word}`, 'as async await bool break char const continue crate dyn else enum extern f32 f64 false fn for i32 i64 if impl in let loop match mod move mut pub ref return self Self static str String struct super trait true type u8 u32 u64 unsafe use usize where while'],
  hash: [`(${hash})|("""[^]*?(?:"""|$)|'''[^]*?(?:'''|$)|${text})|${word}`, 'and as assert async await begin break class continue def del do elif else elsif end except False finally for from global if import in is lambda match module next nil None nonlocal not null or pass raise require rescue return self then True true false try unless until while with yield'],
  shell: [`(${hash})|("(?:[^"\\\\]|\\\\[^])*"?|'[^']*'?)|${word}`, 'case cd do done echo elif else esac exit export fi for function if in local return set source sudo then until while'],
  sql: [`(--.*|\\/\\*[^]*?(?:\\*\\/|$))|(${text})|${word}`, 'add all alter and as asc begin between by case check column commit constraint count create default delete desc distinct drop else end exists foreign from full group having in index inner insert integer into is join key left like limit not null offset on or order outer primary references returning right select set table text then union unique update values varchar view when where with'],
  tags: [`(<!--[^]*?(?:-->|$))|(${text})|(?<=<\\/?)[A-Za-z][\\w:-]*`, ''],
  style: [`(\\/\\*[^]*?(?:\\*\\/|$))|(${text})|#[\\da-fA-F]{3,8}\\b|-?\\b\\d[\\w.%]*|@?[A-Za-z-]+(?=:)|@[a-z-]+`, '']
} as const
type Kind = keyof typeof kinds
const readers = Object.fromEntries(Object.entries(kinds).map(([kind, [pattern, words]]) => [kind, { pattern, words: new Set(words.split(' ')) }])) as Record<Kind, { pattern: string; words: Set<string> }>

const known: [names: string, label: string, kind?: Kind | 'diff'][] = [
  ['js javascript mjs cjs', 'JavaScript', 'curly'], ['ts typescript', 'TypeScript', 'curly'], ['jsx', 'JSX', 'curly'], ['tsx', 'TSX', 'curly'], ['json jsonc json5', 'JSON', 'curly'],
  ['java', 'Java', 'curly'], ['kotlin kt', 'Kotlin', 'curly'], ['swift', 'Swift', 'curly'], ['c h', 'C', 'curly'], ['cpp c++ cc hpp', 'C++', 'curly'], ['cs csharp c#', 'C#', 'curly'], ['go golang', 'Go', 'curly'], ['php', 'PHP', 'curly'], ['dart', 'Dart', 'curly'], ['rust rs', 'Rust', 'rust'],
  ['py python python3', 'Python', 'hash'], ['rb ruby', 'Ruby', 'hash'], ['r', 'R', 'hash'], ['yaml yml', 'YAML', 'hash'], ['toml', 'TOML', 'hash'], ['ini env', 'Settings', 'hash'], ['makefile make', 'Makefile', 'hash'], ['dockerfile docker', 'Dockerfile', 'hash'],
  ['sh bash zsh shell console terminal', 'Terminal', 'shell'], ['powershell ps1', 'PowerShell', 'shell'], ['sql', 'SQL', 'sql'], ['html', 'HTML', 'tags'], ['xml svg', 'XML', 'tags'], ['css', 'CSS', 'style'], ['scss less', 'SCSS', 'style'],
  ['diff patch', 'Changes', 'diff'], ['md markdown', 'Markdown'], ['text txt plain plaintext', 'Text']
]
const languages = new Map(known.flatMap(([names, label, kind]) => names.split(' ').map((name) => [name, { label, kind }] as const)))

export const labelOf = (language: string) => languages.get(language.toLowerCase())?.label ?? (language.slice(0, 24) || 'Code')

const hue = (name: string, part: string) => `<span data-hue="${name}">${safe(part)}</span>`

/** Colors a piece of code. What it does not know stays plain. */
export function paint(code: string, language: string): string {
  const kind = languages.get(language.toLowerCase())?.kind
  if (!kind || code.length > most) return safe(code)
  if (kind === 'diff') return code.split('\n').map((line) => (line.startsWith('+') ? hue('new', line) : line.startsWith('-') ? hue('old', line) : line.startsWith('@@') ? hue('note', line) : safe(line))).join('\n')
  const { pattern, words } = readers[kind]
  let [html, at] = ['', 0]
  for (const found of code.matchAll(new RegExp(pattern, 'g'))) {
    const [part, note, quoted] = found
    const name = note ? 'note' : quoted ? 'text' : /^[-#]?\d/.test(part) || (kind === 'style' && part.startsWith('#')) ? 'number' : !words.has('') && !words.has(kind === 'sql' ? part.toLowerCase() : part) ? '' : 'word'
    if (!name) continue
    html += safe(code.slice(at, found.index)) + hue(name, part)
    at = found.index + part.length
  }
  return html + safe(code.slice(at))
}
