import type { Mine } from '../../shared/town'
import { type OwnLists, mineFile } from './checks'
import { type Report, readOrSetAside, writeJson } from './files'
import { Notes } from './notes'
import type { StorePaths } from './paths'
import { Skills } from './skills'

/** The owner's notes and old tasks, and the skills that all agents share. */
export class Me {
  readonly notes: Notes
  readonly skills: Skills
  private lists: OwnLists

  constructor(private paths: StorePaths, report: Report) {
    this.notes = new Notes(paths.notes, report)
    this.skills = new Skills(paths.skills)
    this.lists = readOrSetAside(paths.me, mineFile, 'Your tasks', report) ?? { skills: [], skillsOff: [], tasks: [], hero: 'player' }
    this.convert()
  }

  load(): Mine {
    return { notes: this.notes.list(), tasks: this.lists.tasks, hero: this.lists.hero }
  }

  save(tasks: Mine['tasks'], hero: Mine['hero']): void {
    this.write({ ...this.lists, tasks, hero })
  }

  get hero(): Mine['hero'] {
    return this.lists.hero
  }

  /** Shared skills that are off for everybody. */
  get skillsOff(): string[] {
    return this.lists.skillsOff
  }

  turnOff(skillsOff: string[]): void {
    this.write({ ...this.lists, skillsOff })
  }

  /** Takes over tasks and skill lines from an older version of the app. */
  takeOver(skills: string[], tasks: Mine['tasks']): void {
    this.write({ ...this.lists, skills, tasks })
    this.convert()
  }

  /** Before Phase 6 a skill was one line in `me.json`. */
  private convert(): void {
    if (!this.lists.skills.length) return
    try {
      this.skills.convert(this.lists.skills)
      this.write({ ...this.lists, skills: [] })
    } catch (error) {
      console.error('Your skill lines could not be turned into skills', error)
    }
  }

  private write(lists: OwnLists): void {
    writeJson(this.paths.me, { version: 1, ...lists })
    this.lists = lists
  }
}
