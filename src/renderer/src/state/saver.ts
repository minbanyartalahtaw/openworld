import type { TownSnapshot } from '../../../shared/town'
import type { TownStore } from './store'

/** Saves shortly after the last change, so a burst of changes becomes one write. */
export class Saver {
  /** False after a save failed, until one works again. */
  ok = true
  private timer: ReturnType<typeof setTimeout> | null = null

  constructor(private store: TownStore, private snapshot: () => TownSnapshot, private delay = 500) {}

  /** Plans a save. Returns whether saving has been working so far. */
  save() {
    if (this.timer !== null) clearTimeout(this.timer)
    this.timer = setTimeout(() => this.flush(), this.delay)
    return this.ok
  }

  /** Writes a planned save right away. Does nothing when there is none. */
  flush() {
    if (this.timer === null) return
    clearTimeout(this.timer)
    this.timer = null
    this.store.save(this.snapshot()).then(
      () => { this.ok = true },
      (error: unknown) => {
        this.ok = false
        console.error('Could not save the town', error)
      }
    )
  }
}
