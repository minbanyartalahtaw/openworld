import { closeSync, existsSync, type FSWatcher, lstatSync, openSync, readdirSync, readSync, watch } from 'node:fs'
import { extname, join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import type { FileKind, LibraryFile } from '../../shared/town'
import { inside } from '../inside'
import { transaction } from './db'
import { isMissing } from './files'
import type { StorePaths } from './paths'

/** The folder all agents share, as a place in the Library. */
export const shared = 'shared'

/** Files that only show something. Everything else could be a program, so it is never opened from here. */
const types: Record<Exclude<FileKind, 'other'>, readonly string[]> = {
  text: ['.txt', '.md', '.markdown', '.log', '.json', '.yaml', '.yml', '.pdf', '.docx', '.odt', '.rtf'],
  table: ['.csv', '.tsv', '.xlsx', '.ods'],
  picture: ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.avif']
}
const plain = new Set(['.txt', '.md', '.markdown', '.log', '.json', '.yaml', '.yml', '.csv', '.tsv'])
export const kindOf = (path: string): FileKind => {
  const end = extname(path).toLowerCase()
  return (Object.keys(types) as (keyof typeof types)[]).find((kind) => types[kind].includes(end)) ?? 'other'
}

const biggest = 200 * 1024 * 1024
/** So a folder full of thousands of files cannot fill the Library. */
export const mostPerPlace = 2000
const beginning = 100_000
/** Files often change several times in a row, so the Library looks once, this many milliseconds later. */
const calm = 300
/** How often it looks by itself when the system has no room for another watcher. */
const often = 4000

interface Seen { size: number; at: number }

/** Every file in the agents' own folders and in the shared one, kept up to date while the app runs. */
export class Library {
  private watchers: FSWatcher[] = []
  private dirty = new Set<string>()
  private timer: NodeJS.Timeout | null = null
  private rounds: NodeJS.Timeout | null = null
  /** Called when files came, changed or went. */
  onChange: () => void = () => {}

  constructor(private db: DatabaseSync, private paths: StorePaths, private places: () => string[], private inTrash: (agent: string) => boolean) {}

  /** Reads all folders, and then follows every change. */
  start(): void {
    const known = new Set(this.everywhere())
    for (const { place } of this.db.prepare('SELECT DISTINCT place FROM library_files').all() as { place: string }[]) {
      if (!known.has(place) && !this.inTrash(place)) this.db.prepare('DELETE FROM library_files WHERE place = ?').run(place)
    }
    for (const place of known) this.scan(place)
    this.follow(this.paths.agents, (path) => {
      const [agent, part] = path.split(/[\\/]/)
      return part === undefined || part === 'workspace' ? agent : null
    })
    this.follow(this.paths.shared, () => shared)
  }

  list(): LibraryFile[] {
    // Without a watcher the Library is only right when it looks now.
    if (this.watchers.length < 2) for (const place of this.everywhere()) this.scan(place)
    const known = new Set(this.everywhere())
    const rows = this.db.prepare(`SELECT id, place, l.path, l.size, l.changed_at, folder, coalesce(made_by, agent_id) AS made
      FROM library_files l LEFT JOIN agent_files f ON f.agent_id = place AND f.path = l.path ORDER BY l.changed_at DESC, id DESC`).all()
    return rows.filter((row) => known.has(row['place'] as string)).map((row) => {
      const path = row['path'] as string
      const kind = kindOf(path)
      return { id: row['id'] as number, place: row['place'] as string, path, by: row['made'] as string | null, kind, opens: kind !== 'other', size: row['size'] as number, at: row['changed_at'] as number, folder: row['folder'] as string }
    })
  }

  /** Where a file really is, checked again. Throws when it is gone or leads somewhere else. */
  file(id: number, toOpen = false): string {
    const row = this.db.prepare('SELECT place, path FROM library_files WHERE id = ?').get(id) as { place: string; path: string } | undefined
    if (!row || !this.everywhere().includes(row.place)) throw new Error('No such file')
    const root = this.rootOf(row.place)
    const file = inside(root, row.path)
    if (!file || !lstatSync(join(root, row.path)).isFile()) throw new Error('No such file')
    if (toOpen && (kindOf(row.path) === 'other' || kindOf(file) === 'other')) throw new Error('This kind of file is not opened from here')
    return file
  }

  /** The beginning of a file, when it is plain text. */
  read(id: number): { text: string; cut: boolean } | null {
    const file = this.file(id)
    if (!plain.has(extname(file).toLowerCase())) return null
    const handle = openSync(file, 'r')
    try {
      const bytes = Buffer.alloc(beginning + 1)
      const got = readSync(handle, bytes, 0, bytes.length, 0)
      const cut = got > beginning
      // A letter that was cut in two is left out.
      return { text: new TextDecoder().decode(bytes.subarray(0, Math.min(got, beginning)), { stream: cut }).replaceAll('\0', ''), cut }
    } finally {
      closeSync(handle)
    }
  }

  setFolder(id: number, folder: string): void {
    this.db.prepare('UPDATE library_files SET folder = ? WHERE id = ?').run(folder, id)
  }

  /** The file with this path in a place. Looks at the disk first, because an agent may have just written it. */
  find(place: string, path: string): number | undefined {
    this.scan(place)
    return this.db.prepare('SELECT id FROM library_files WHERE place = ? AND path = ?').get(place, path)?.['id'] as number | undefined
  }

  /** Brings one place up to date. True when something was different. */
  scan(place: string): boolean {
    const now = this.look(this.rootOf(place))
    const old = new Map(this.db.prepare('SELECT id, path, size, changed_at FROM library_files WHERE place = ?').all(place).map((row) => [row['path'] as string, row]))
    const gone = [...old].filter(([path]) => !now.has(path)).map(([, row]) => row['id'] as number)
    const fresh = [...now].filter(([path, { size, at }]) => old.get(path)?.['size'] !== size || old.get(path)?.['changed_at'] !== at)
    if (!gone.length && !fresh.length) return false
    const [remove, put] = [this.db.prepare('DELETE FROM library_files WHERE id = ?'), this.db.prepare(`INSERT INTO library_files (place, path, size, changed_at) VALUES (?, ?, ?, ?)
      ON CONFLICT DO UPDATE SET size = excluded.size, changed_at = excluded.changed_at`)]
    transaction(this.db, () => {
      for (const id of gone) remove.run(id)
      for (const [path, { size, at }] of fresh) put.run(place, path, size, at)
    })
    return true
  }

  close(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    if (this.rounds) clearInterval(this.rounds)
    this.rounds = null
    for (const watcher of this.watchers) watcher.close()
    this.watchers = []
  }

  private everywhere = (): string[] => [shared, ...this.places()]
  private rootOf = (place: string): string => (place === shared ? this.paths.shared : join(this.paths.agents, place, 'workspace'))

  /** The files below a folder. Hidden ones, links and very big ones are left out. */
  private look(root: string): Map<string, Seen> {
    const found = new Map<string, Seen>()
    const go = (folder: string): void => {
      let items
      try {
        items = readdirSync(join(root, folder), { withFileTypes: true })
      } catch (error) {
        if (!isMissing(error)) console.error('Unreadable folder in the Library', error instanceof Error && 'code' in error ? error.code : '')
        return
      }
      for (const item of items) {
        if (found.size >= mostPerPlace) return
        if (item.name.startsWith('.')) continue
        const path = folder ? `${folder}/${item.name}` : item.name
        if (item.isDirectory()) go(path)
        if (!item.isFile()) continue
        const info = lstatSync(join(root, path), { throwIfNoEntry: false })
        if (info && info.size <= biggest) found.set(path, { size: info.size, at: Math.floor(info.mtimeMs) })
      }
    }
    if (existsSync(root)) go('')
    return found
  }

  private follow(folder: string, placeOf: (path: string) => string | null): void {
    try {
      const watcher = watch(folder, { recursive: true, persistent: false }, (_event, path) => {
        // Some systems do not say what changed.
        for (const place of path === null ? this.everywhere() : [placeOf(path)]) if (place) this.dirty.add(place)
        if (this.dirty.size) this.timer ??= setTimeout(() => this.settle(), calm)
      })
      watcher.on('error', (error) => {
        watcher.close()
        this.watchers = this.watchers.filter((one) => one !== watcher)
        this.lookOften(error)
      })
      this.watchers.push(watcher)
    } catch (error) {
      this.lookOften(error)
    }
  }

  /** Other programs can use up all watchers of the system. Then the Library looks for itself every few seconds. */
  private lookOften(error: unknown): void {
    if (this.rounds) return
    console.error('The Library cannot follow changes, so it looks every few seconds', error instanceof Error && 'code' in error ? error.code : '')
    this.rounds = setInterval(() => {
      for (const place of this.everywhere()) this.dirty.add(place)
      this.settle()
    }, often)
    this.rounds.unref()
  }

  private settle(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    const known = new Set(this.everywhere())
    const places = [...this.dirty].filter((place) => known.has(place))
    this.dirty.clear()
    try {
      if (places.map((place) => this.scan(place)).some(Boolean)) this.onChange()
    } catch (error) {
      console.error('The Library could not be brought up to date', error)
    }
  }
}
