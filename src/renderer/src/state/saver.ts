/** One thing that is saved on its own, such as the map or one agent. */
export interface Part {
  key: string
  fields: Record<string, unknown>
  /** Saves it. `names` are the fields that changed. */
  send: (names: string[]) => Promise<void>
}

export const part = <T extends object>(key: string, value: T, send: (changed: Partial<T>, all: T) => Promise<void>): Part => ({
  key, fields: Object.fromEntries(Object.entries(value)),
  send: (names) => send(Object.fromEntries(Object.entries(value).filter(([name]) => names.includes(name))) as Partial<T>, value)
})

/** Saves shortly after the last change, so a burst of changes becomes one write. Sends only what changed. */
export class Saver {
  /** False after a save failed, until one works again. */
  ok = true
  private timer: ReturnType<typeof setTimeout> | null = null
  private busy: Promise<void> = Promise.resolve()
  /** What is on disk already: part and field -> value as text. */
  private sent = new Map<string, string>()

  constructor(private parts: () => Part[], private delay = 500) {}

  /** Plans a save. Returns whether saving has been working so far. */
  save() {
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.flush(), this.delay)
    return this.ok
  }

  /** Marks everything as already on disk, except the parts named in `not`. */
  settle(not: string[] = []) {
    this.sent.clear()
    for (const { key, fields } of this.parts()) if (!not.includes(key)) for (const name in fields) this.sent.set(`${key} ${name}`, JSON.stringify(fields[name]))
  }

  /** Writes what a planned or failed save left open. Resolves when it is on disk. Never throws. */
  flush(): Promise<void> {
    if (this.timer === null && this.ok) return this.busy
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = null
    this.busy = Promise.all(this.parts().map((item) => this.write(item))).then((done) => { this.ok = done.every(Boolean) })
    return this.busy
  }

  private async write({ key, fields, send }: Part) {
    const changed = Object.entries(fields).map(([name, value]) => [name, `${key} ${name}`, JSON.stringify(value)]).filter(([, at, text]) => this.sent.get(at) !== text)
    if (!changed.length) return true
    for (const [, at, text] of changed) this.sent.set(at, text)
    try {
      await send(changed.map(([name]) => name))
      return true
    } catch (error) {
      for (const [, at, text] of changed) if (this.sent.get(at) === text) this.sent.delete(at)
      console.error('Could not save', key, error)
      return false
    }
  }
}
