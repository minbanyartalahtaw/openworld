import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import type { Note } from '../../shared/town'
import { type Report, stamp, writeSafe } from './files'

let last = 0
/** The time now, but never the same twice, so file names keep the order in which notes were written. */
export const tick = (): number => (last = Math.max(Date.now(), last + 1))

/** Files in a bin start with the moment they were thrown away. */
const thrown = /^(\d{4})-(\d\d)-(\d\d)-\d{9}_/
/** Deletes what has been in a bin since before `time`. */
export function emptyBin(bin: string, time: number): void {
  if (!existsSync(bin)) return
  for (const name of readdirSync(bin)) {
    const [, year, month, day] = thrown.exec(name) ?? []
    if (year && Date.UTC(Number(year), Number(month) - 1, Number(day) + 1) < time) rmSync(join(bin, name), { recursive: true, force: true })
  }
}

/** A folder with one Markdown file per note: your own notes, or an agent's memories. */
export class Notes {
  private notes: Note[]
  /** Removed since the app started, and where the file is now. Only these can come back. */
  private removed = new Map<string, { note: Note; file: string | null }>()

  /** With a `bin`, removed notes are kept there for a while. */
  constructor(private folder: string, report: Report, private bin: string | null = null) {
    const files = existsSync(folder) ? readdirSync(folder, { withFileTypes: true }).filter((f) => f.isFile() && f.name.endsWith('.md')) : []
    this.notes = files.flatMap(({ name }) => {
      try {
        return [{ id: name.slice(0, -3), text: readFileSync(join(folder, name), 'utf8').replace(/\r?\n$/, '') }]
      } catch (error) {
        console.error('Unreadable note', name, error)
        report(`A note could not be read: ${join(folder, name)}`)
        return []
      }
    })
    this.sort()
  }

  list(): Note[] {
    return this.notes.map((note) => ({ ...note }))
  }

  add(text: string): Note {
    let id = stamp(tick())
    while (existsSync(this.file(id))) id = stamp(tick())
    return this.put({ id, text })
  }

  update(id: string, text: string): Note {
    const note = this.find(id)
    writeSafe(this.file(note.id), `${text}\n`)
    note.text = text
    return { ...note }
  }

  remove(id: string): void {
    const note = this.find(id)
    let file: string | null = null
    if (this.bin) {
      mkdirSync(this.bin, { recursive: true })
      file = join(this.bin, `${stamp(tick())}_${note.id}.md`)
      renameSync(this.file(note.id), file)
    } else rmSync(this.file(note.id), { force: true })
    this.notes = this.notes.filter((n) => n !== note)
    this.removed.set(note.id, { note, file })
  }

  restore(id: string): Note {
    const gone = this.removed.get(id)
    if (!gone) throw new Error('No such note')
    const note = this.put(gone.note)
    this.removed.delete(id)
    if (gone.file) rmSync(gone.file, { force: true })
    return note
  }

  /** Ids come from the page or from an agent, so they only pick a note we listed. They never become a path. */
  private find(id: string): Note {
    const note = this.notes.find((n) => n.id === id)
    if (!note) throw new Error('No such note')
    return note
  }

  private put(note: Note): Note {
    writeSafe(this.file(note.id), `${note.text}\n`)
    this.notes.push(note)
    this.sort()
    return { ...note }
  }

  private file = (id: string): string => join(this.folder, `${id}.md`)
  private sort(): void {
    this.notes.sort((a, b) => (a.id < b.id ? -1 : 1))
  }
}
