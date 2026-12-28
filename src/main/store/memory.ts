import { join } from 'node:path'
import { type Memory, limits } from '../../shared/town'
import type { Report } from './files'
import { Notes, emptyBin } from './notes'

const header = /^---\r?\n(?:[^\n]*\n)*?inclusion:[ \t]*(\w+)[ \t]*\r?\n(?:[^\n]*\n)*?---\r?\n?/
const read = ({ id, text }: { id: string; text: string }): Memory => {
  const [head, inclusion] = header.exec(text) ?? ['', '']
  return { id, text: text.slice(head.length), essential: inclusion === 'essential' }
}
const write = (text: string, essential: boolean): string => `---\ninclusion: ${essential ? 'essential' : 'searchable'}\n---\n${text}`
const weight = (text: string): number => Buffer.byteLength(text)

const splitter = new Intl.Segmenter(undefined, { granularity: 'word' })
/** The words of a text, in any language. Single Latin letters say nothing. */
export const wordsOf = (text: string): string[] =>
  [...new Set([...splitter.segment(text.toLowerCase())].filter((part) => part.isWordLike && !/^[a-z]$/.test(part.segment)).map((part) => part.segment))]

export const most = 10
/** How much of a memory a search shows. */
const glimpse = 300

/**
 * An agent's bookshelf. Essential memories go with every message, inside a fixed budget. The others
 * wait on disk until the agent searches for them.
 */
export class MemoryShelf {
  private notes: Notes
  private bin: string

  constructor(folder: string, report: Report) {
    this.bin = join(folder, '.forgotten')
    this.notes = new Notes(folder, report, this.bin)
  }

  list(): Memory[] {
    return this.notes.list().map(read)
  }

  get(id: string): Memory | undefined {
    return this.list().find((one) => one.id === id)
  }

  get full(): boolean {
    return this.notes.list().length >= limits.memories
  }

  /** The memories that go with every message. A file somebody edited by hand cannot break the budget. */
  essential(): Memory[] {
    let left = limits.essential
    return this.list().filter(({ essential, text }) => essential && (left -= weight(text)) >= 0)
  }

  /** Saves a new memory. An essential one becomes searchable when the budget is used up. */
  add(text: string, essential: boolean): Memory {
    if (this.full) throw new Error('Memory is full')
    return read(this.notes.add(write(text, essential && this.fits(text))))
  }

  update(id: string, text: string, essential: boolean): Memory {
    return read(this.notes.update(id, write(text, essential && this.fits(text, id))))
  }

  forget(id: string): void {
    this.notes.remove(id)
  }

  restore(id: string): Memory {
    if (this.full) throw new Error('Memory is full')
    const { text, essential } = read(this.notes.restore(id))
    return this.update(id, text, essential)
  }

  /** The memories with the most words of the question, the newest first among equals. */
  search(query: string): { id: string; text: string }[] {
    const words = wordsOf(query)
    return this.list().map((one) => {
      const text = one.text.toLowerCase()
      return { one, hits: words.filter((word) => text.includes(word)).length }
    }).filter(({ hits }) => hits).sort((a, b) => b.hits - a.hits || (a.one.id < b.one.id ? 1 : -1)).slice(0, most)
      .map(({ one: { id, text } }) => ({ id, text: text.length > glimpse ? `${text.slice(0, glimpse)}…` : text }))
  }

  /** Deletes what was forgotten before `time`. */
  sweep(time: number): void {
    emptyBin(this.bin, time)
  }

  private fits(text: string, not?: string): boolean {
    return this.list().reduce((sum, one) => (one.essential && one.id !== not ? sum + weight(one.text) : sum), weight(text)) <= limits.essential
  }
}
