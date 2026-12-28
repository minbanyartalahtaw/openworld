import type { Mine } from '../../shared/town'
import { shelvesFile } from './checks'
import { type Report, readOrSetAside, writeJson } from './files'
import { Notes } from './notes'
import type { StorePaths } from './paths'

/** The owner's Study notes, skills and tasks. */
export class Me {
  readonly notes: Notes
  private shelves: Omit<Mine, 'notes'>

  constructor(private paths: StorePaths, report: Report) {
    this.notes = new Notes(paths.notes, report)
    this.shelves = readOrSetAside(paths.me, shelvesFile, 'Your skills and tasks', report) ?? { skills: [], tasks: [] }
  }

  load(): Mine {
    return { notes: this.notes.list(), ...this.shelves }
  }

  save({ skills, tasks }: Omit<Mine, 'notes'>): void {
    writeJson(this.paths.me, { version: 1, skills, tasks })
    this.shelves = { skills, tasks }
  }
}
