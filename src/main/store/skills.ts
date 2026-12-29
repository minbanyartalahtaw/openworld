import { createHash, randomBytes } from 'node:crypto'
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, rmdirSync, statSync, unlinkSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { type SkillInside, type SkillText, limits } from '../../shared/town'
import { real } from '../inside'
import { stamp, writeSafe } from './files'
import { emptyBin, tick } from './notes'

/** The most a copied folder may hold. */
const mostFiles = 200
const mostBytes = 10 * 1024 * 1024
/** A longer SKILL.md is not one that somebody wrote for an agent. */
const mostText = 200_000

/** A folder that cannot be a skill. The text is for the user. */
export class BadSkill extends Error {}

const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim()
const head = /^\uFEFF?---[ \t]*\r?\n([^]*?)\r?\n---[ \t]*(?:\r?\n|$)/

/** The few fields we need from the top of a SKILL.md. Knows plain and quoted values, and blocks after `>` or `|`. */
function fieldsOf(top: string): Record<string, string> {
  const fields: Record<string, string> = {}
  let name = ''
  for (const line of top.split(/\r?\n/)) {
    const [, key, value] = /^([\w-]+):[ \t]*(.*)$/.exec(line) ?? []
    if (key) {
      name = key.toLowerCase()
      fields[name] = /^[>|][+-]?\d*$/.test(value.trim()) ? '' : value
    } else if (name && /^\s+\S/.test(line)) fields[name] += ` ${line.trim()}`
  }
  const bare = (text: string): string => {
    const value = oneLine(text)
    if (/^".*"$/.test(value)) return value.slice(1, -1).replace(/\\(["\\])/g, '$1')
    return /^'.*'$/.test(value) ? value.slice(1, -1).replaceAll("''", "'") : value
  }
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, bare(value)]))
}

export function readSkill(content: string, folder: string): SkillText {
  const [whole, top] = head.exec(content) ?? ['', '']
  const { name, description } = fieldsOf(top)
  return { name: oneLine(name || folder).slice(0, limits.skillName), about: oneLine(description ?? '').slice(0, limits.skillAbout), text: content.slice(whole.length).trim() }
}

const quoted = (text: string): string => `"${oneLine(text).replace(/["\\]/g, '\\$&')}"`
/** Changes the name, the description and the text, and keeps any other field that was there. */
function writeSkill({ name, about, text }: SkillText, old = ''): string {
  const kept: string[] = []
  let ours = false
  for (const line of (head.exec(old)?.[1] ?? '').split(/\r?\n/)) {
    if (/^[\w-]+:/.test(line)) ours = /^(name|description):/i.test(line)
    if (!ours && line.trim()) kept.push(line)
  }
  return ['---', `name: ${quoted(name)}`, `description: ${quoted(about)}`, ...kept, '---', '', text, ''].join('\n')
}

/** Names that Windows keeps for itself. */
const taken = /^(con|prn|aux|nul|com\d|lpt\d)$/
const slug = (name: string): string => {
  const plain = name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
  return plain.length < 2 || taken.test(plain) ? `skill-${randomBytes(3).toString('hex')}` : plain
}

const programs = new Set(['.sh', '.bash', '.zsh', '.fish', '.py', '.rb', '.pl', '.php', '.lua', '.js', '.mjs', '.cjs', '.ts', '.ps1', '.bat', '.cmd', '.vbs', '.exe', '.com', '.msi', '.dll', '.so', '.dylib', '.jar', '.app', '.appimage', '.deb', '.rpm', '.run', '.desktop', '.wasm', '.scr', '.reg', '.lnk'])

interface Found { path: string; size: number; run: boolean }
/** Every file below a folder. A link could lead anywhere, so a folder with one is refused. */
function walk(root: string): Found[] {
  const found: Found[] = []
  let size = 0
  const go = (folder: string): void => {
    for (const item of readdirSync(join(root, folder), { withFileTypes: true })) {
      const path = folder ? `${folder}/${item.name}` : item.name
      if (item.isDirectory()) {
        if (item.name !== '.git') go(path)
        continue
      }
      if (!item.isFile()) throw new BadSkill(`This folder has a link or a special file in it (${path}), so it cannot be copied.`)
      const { size: bytes, mode } = lstatSync(join(root, path))
      found.push({ path, size: bytes, run: process.platform !== 'win32' && (mode & 0o111) !== 0 })
      size += bytes
      if (found.length > mostFiles) throw new BadSkill(`This folder has more than ${mostFiles} files. That is too much for a skill.`)
      if (size > mostBytes) throw new BadSkill('This folder is bigger than 10 MB. That is too much for a skill.')
    }
  }
  go('')
  return found.sort((a, b) => (a.path < b.path ? -1 : 1))
}

/** What to know before a copied skill is turned on. */
function warningsOf(root: string, files: Found[]): string[] {
  const named = (list: string[]): string => `${list.slice(0, 5).join(', ')}${list.length > 5 ? ` and ${list.length - 5} more` : ''}`
  const scripts: string[] = []
  const loads: string[] = []
  const commands: string[] = []
  let hooks = false
  for (const { path, size, run } of files) {
    const start = size <= 1024 * 1024 ? readFileSync(join(root, path), 'utf8') : ''
    if (run || programs.has(extname(path).toLowerCase()) || start.startsWith('#!')) scripts.push(path)
    if (start.includes('\0')) continue
    if (/\b(curl|wget|Invoke-WebRequest|iwr|npx|npm (i|install)|pnpm (i|add)|yarn add|pip3? install|uvx|git clone|brew install|apt(-get)? install)\b/i.test(start) || /https?:\/\//i.test(start)) loads.push(path)
    if (/^```(sh|bash|shell|zsh|console|powershell|cmd|bat)\b/im.test(start) || /!`[^`]+`/.test(start)) commands.push(path)
    if (path === 'SKILL.md' && /^hooks:/im.test(head.exec(start)?.[1] ?? '')) hooks = true
    if (/(^|\/)hooks(\/|\.json$)/i.test(path)) hooks = true
  }
  return [
    ...(scripts.length ? [`It has scripts or programs: ${named(scripts)}. An agent with a terminal can run them.`] : []),
    ...(hooks ? ['It has hooks: commands that would run on their own. They are ignored here.'] : []),
    ...(commands.length ? [`It tells agents to run commands: ${named(commands)}.`] : []),
    ...(loads.length ? [`It has web addresses or downloads: ${named(loads)}.`] : [])
  ]
}

export interface Loose extends SkillText { folder: string; print: string; count: number; warnings: string[] }
const isFolder = (path: string): boolean => {
  try {
    return lstatSync(path).isDirectory()
  } catch {
    return false
  }
}
const isSkill = (folder: string): boolean => {
  try {
    return isFolder(folder) && lstatSync(join(folder, 'SKILL.md')).isFile() && statSync(join(folder, 'SKILL.md')).size <= mostText
  } catch {
    return false
  }
}
function printOf(root: string, files: Found[]): string {
  const hash = createHash('sha256')
  for (const { path } of files) hash.update(`${path}\0`).update(createHash('sha256').update(readFileSync(join(root, path))).digest())
  return hash.digest('hex')
}

const installed = ['.agents', '.claude']
const shelvesOf = (workspace: string): string[] => {
  const home = real(workspace)
  return home ? installed.map((name) => join(home, name, 'skills')).filter((path) => isFolder(path) && real(path) === path) : []
}

export function looseIn(workspace: string): string[] {
  return shelvesOf(workspace).flatMap((shelf) => readdirSync(shelf).sort().map((name) => join(shelf, name)).filter(isSkill))
}

export function lookAt(folder: string): Loose {
  const files = walk(folder)
  return { ...readLoose(folder), folder, print: printOf(folder, files), count: files.length, warnings: warningsOf(folder, files) }
}

const plainName = (name: string): string => oneLine(name).toLowerCase().replace(/[\s_-]+/g, '-')

export const readLoose = (folder: string): SkillText => readSkill(readFileSync(join(folder, 'SKILL.md'), 'utf8'), basename(folder))

export function looseNamed(workspace: string, name: string): string[] {
  const wanted = plainName(name)
  return looseIn(workspace).filter((folder) => [basename(folder), readLoose(folder).name].some((one) => plainName(one) === wanted))
}

export function clearLoose(workspace: string): void {
  for (const shelf of shelvesOf(workspace)) {
    for (const name of readdirSync(shelf)) if (lstatSync(join(shelf, name)).isSymbolicLink() && !existsSync(join(shelf, name))) unlinkSync(join(shelf, name))
    for (const folder of [shelf, dirname(shelf)]) if (!readdirSync(folder).length) rmdirSync(folder)
  }
}

export function gatherLoose(workspace: string): void {
  try {
    const home = real(workspace)
    if (!home) return
    const [to, from] = installed.map((name) => join(home, name, 'skills'))
    if (!shelvesOf(workspace).includes(from)) return
    mkdirSync(to, { recursive: true })
    if (real(to) !== to) return
    for (const name of readdirSync(from)) {
      const old = join(from, name)
      if (lstatSync(old).isSymbolicLink()) {
        if (real(old)?.startsWith(join(to, '/'))) unlinkSync(old)
        continue
      }
      if (!isSkill(old)) continue
      if (existsSync(join(to, name)) && sameFiles(old, join(to, name))) {
        rmSync(old, { recursive: true })
        continue
      }
      let fresh = join(to, name)
      for (let n = 2; existsSync(fresh); n++) fresh = join(to, `${name}-${n}`)
      renameSync(old, fresh)
    }
    clearLoose(workspace)
  } catch (error) {
    console.error('Skills could not be gathered', error instanceof Error ? error.name : '')
  }
}

function sameFiles(one: string, other: string): boolean {
  try {
    return printOf(one, walk(one)) === printOf(other, walk(other))
  } catch {
    return false
  }
}

/** One place with skills, each a folder with a SKILL.md. Read from disk every time, so changes by hand count at once. */
export class Skills {
  private bin: string
  private removed = new Map<string, string>()

  constructor(private root: string) {
    this.bin = join(root, '.removed')
  }

  list(): { id: string; name: string; about: string }[] {
    if (!existsSync(this.root)) return []
    return readdirSync(this.root, { withFileTypes: true }).filter((f) => f.isDirectory() && !f.name.startsWith('.')).flatMap(({ name: id }) => {
      const found = this.peek(id)
      return found ? [{ id, name: found.name, about: found.about }] : []
    }).sort((a, b) => a.name.localeCompare(b.name)).slice(0, limits.skills)
  }

  has(id: string): boolean {
    return this.list().some((one) => one.id === id)
  }

  read(id: string): SkillText {
    this.folder(id)
    return this.peek(id)!
  }

  /** The folder of a skill. Ids come from outside, so they only pick one that is there. */
  folder(id: string): string {
    if (!this.has(id)) throw new Error('No such skill')
    return join(this.root, id)
  }

  /** The skill with this name, however it is written. */
  find(name: string): string | undefined {
    const wanted = oneLine(name).toLowerCase()
    return this.list().find((one) => one.name.toLowerCase() === wanted || one.id === wanted)?.id
  }

  findLike(name: string): string | undefined {
    const alike = this.list().filter((one) => [one.name, one.id].some((text) => plainName(text) === plainName(name)))
    return this.find(name) ?? (alike.length === 1 ? alike[0].id : undefined)
  }

  /** Makes a skill, or changes the one with this id. Other files in its folder stay. */
  save(id: string | null, skill: SkillText): string {
    if (id) {
      const file = join(this.folder(id), 'SKILL.md')
      writeSafe(file, writeSkill(skill, readFileSync(file, 'utf8')))
      return id
    }
    if (this.list().length >= limits.skills) throw new Error('Too many skills')
    const fresh = this.free(slug(skill.name))
    this.settle(fresh, (temp) => writeSafe(join(temp, 'SKILL.md'), writeSkill(skill)))
    return fresh
  }

  /** Copies a folder in. Throws `BadSkill` when it is not a skill. */
  copy(source: string): string {
    if (!existsSync(join(source, 'SKILL.md')) || !lstatSync(join(source, 'SKILL.md')).isFile()) throw new BadSkill('There is no SKILL.md in this folder, so it is not a skill.')
    if (this.list().length >= limits.skills) throw new BadSkill('There are too many skills here already.')
    const files = walk(source)
    const id = this.free(slug(readSkill(readFileSync(join(source, 'SKILL.md'), 'utf8').slice(0, mostText), basename(source)).name))
    this.settle(id, (temp) => {
      for (const { path } of files) {
        mkdirSync(join(temp, dirname(path)), { recursive: true })
        copyFileSync(join(source, path), join(temp, path))
      }
    })
    return id
  }

  take({ folder, name, print }: Loose): string | null {
    const old = this.find(name)
    if (!old && this.list().length >= limits.skills) throw new BadSkill('There are too many skills here already.')
    if (!isSkill(folder)) return null
    const temp = join(this.root, `.new-${randomBytes(6).toString('hex')}`)
    mkdirSync(this.root, { recursive: true })
    renameSync(folder, temp)
    try {
      if (!isSkill(temp) || printOf(temp, walk(temp)) !== print) {
        renameSync(temp, folder)
        return null
      }
      if (old) this.remove(old)
      const id = old ?? this.free(slug(name))
      renameSync(temp, join(this.root, id))
      return id
    } catch (error) {
      if (existsSync(temp) && !existsSync(folder)) renameSync(temp, folder)
      throw error
    }
  }

  inspect(id: string): SkillInside {
    const folder = this.folder(id)
    const files = walk(folder)
    return { files: files.slice(0, 50).map((f) => f.path), count: files.length, size: files.reduce((sum, f) => sum + f.size, 0), warnings: warningsOf(folder, files) }
  }

  /** The names of the other files of a skill. */
  extras(id: string): string[] {
    try {
      return walk(this.folder(id)).map((f) => f.path).filter((path) => path !== 'SKILL.md').slice(0, 50)
    } catch {
      return []
    }
  }

  remove(id: string): void {
    this.removed.set(id, this.discard(this.folder(id)))
  }

  discard(folder: string): string {
    mkdirSync(this.bin, { recursive: true })
    const away = join(this.bin, `${stamp(tick())}_${basename(folder)}`)
    renameSync(folder, away)
    return away
  }

  restore(id: string): void {
    const away = this.removed.get(id)
    if (!away || existsSync(join(this.root, id))) throw new Error('No such skill')
    renameSync(away, join(this.root, id))
    this.removed.delete(id)
  }

  /** Turns lines from before Phase 6 into skills. A line that was turned already is left out, so this can run twice. */
  convert(lines: string[]): void {
    for (const line of lines) {
      const text = line.trim()
      const name = oneLine(text).slice(0, limits.skillName)
      if (name && !this.find(name)) this.save(null, { name, about: oneLine(text).slice(0, limits.skillAbout), text })
    }
  }

  sweep(time: number): void {
    emptyBin(this.bin, time)
  }

  private peek(id: string): SkillText | null {
    const file = join(this.root, id, 'SKILL.md')
    try {
      if (!lstatSync(file).isFile() || statSync(file).size > mostText) return null
      return readSkill(readFileSync(file, 'utf8'), id)
    } catch {
      return null
    }
  }

  private free(id: string): string {
    let own = id
    for (let n = 2; existsSync(join(this.root, own)); n++) own = `${id}-${n}`
    return own
  }

  /** Fills a hidden folder and gives it its real name last, so half a skill never shows up. */
  private settle(id: string, fill: (temp: string) => void): void {
    const temp = join(this.root, `.new-${id}`)
    rmSync(temp, { recursive: true, force: true })
    mkdirSync(temp, { recursive: true })
    try {
      fill(temp)
      renameSync(temp, join(this.root, id))
    } catch (error) {
      rmSync(temp, { recursive: true, force: true })
      throw error
    }
  }
}
