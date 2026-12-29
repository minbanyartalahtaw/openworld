import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { type Agent, type AgentChanges, type NewAgent, type Profile, askFirst, limits, newProfile, saveMemories } from '../../shared/town'
import { type Talk, agentFields, newTalk, offList, orElse, shape, skillLines, talkState, text } from './checks'
import { type Report, isMissing, readOrSetAside, stamp, syncFolder, writeJson, writeSafe } from './files'
import { agentId, newAgentId } from './ids'
import { MemoryShelf } from './memory'
import { Notes } from './notes'
import type { StorePaths } from './paths'
import { Skills } from './skills'

/**
 * What `agent.json` holds. Instructions are in `AGENTS.md`, memories in `memory/`, skills in `skills/`. The field
 * `skills` has lines from before Phase 6, until they are turned into real skills.
 */
type AgentFile = Omit<NewAgent, 'instructions'> & Omit<Profile, 'memory' | 'switches'> & {
  skills: [string, number][]; skillsOff: string[]; rules: Profile['switches']; talk: Talk; created: string; updated: string
}
const { switches, ...fields } = agentFields
/** One rule did nothing before Phase 5 and was on for everybody, so it starts again as off. The other only has a new name. */
const renamed = (list: Profile['switches']): Profile['switches'] =>
  list.map(([rule, on]) => (rule === 'Ask me before sending' ? [askFirst, false] : [rule === 'Remember our talks' ? saveMemories : rule, on]))
const rules: typeof switches = (value, at) => renamed(switches(value, at))
const agentFile = shape<AgentFile>({ ...fields, skills: skillLines, skillsOff: offList, rules, talk: orElse(talkState, newTalk), created: text(), updated: text() })

interface Entry { id: string; file: AgentFile; instructions: string; memory: MemoryShelf }
const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase()
const trashed = /^(a_[0-9a-hjkmnp-tv-z]{10})-(\d{4})-(\d\d)-(\d\d)-\d{9}$/

/** Agents as folders on disk. Everything is read once at the start; later reads come from memory. */
export class Agents {
  private shelves = new Map<string, Skills>()
  private entries = new Map<string, Entry>()

  constructor(private paths: StorePaths, private report: Report) {
    const names = readdirSync(paths.agents, { withFileTypes: true }).filter((f) => f.isDirectory()).map((f) => f.name).sort()
    // Folders that were still being made when the app was stopped.
    for (const name of names) if (name.endsWith('.tmp') && agentId.test(name.slice(0, -4))) rmSync(join(paths.agents, name), { recursive: true })
    for (const id of names.filter((name) => agentId.test(name))) {
      if (this.entries.size >= limits.agents) {
        report(`The town holds ${limits.agents} agents, so the agent in ${join(paths.agents, id)} was left out.`)
        continue
      }
      const entry = this.read(id)
      if (entry) this.keep(entry)
    }
  }

  list(): Agent[] {
    return [...this.entries.values()].map((entry) => this.show(entry)).sort((a, b) => a.slot - b.slot)
  }

  has(id: string): boolean {
    return this.entries.has(id)
  }

  ids(): string[] {
    return [...this.entries.keys()]
  }

  nameOf(id: string): string | undefined {
    return this.entries.get(id)?.file.name
  }

  /** The agent's bookshelf. */
  memory(id: string): MemoryShelf {
    return this.get(id).memory
  }

  /** The agent's own skills. */
  skills(id: string): Skills {
    const root = join(this.folder(id), 'skills')
    const skills = this.shelves.get(root) ?? new Skills(root)
    this.shelves.set(root, skills)
    return skills
  }

  /** What is turned off for this agent: its own skills, and shared ones that only it does not use. */
  skillsOff(id: string): string[] {
    return this.get(id).file.skillsOff
  }

  turnOff(id: string, skillsOff: string[]): void {
    const entry = this.get(id)
    this.write(entry, { ...entry.file, skillsOff })
  }

  /** The agent's folder, for opening it in the file manager. */
  folder(id: string): string {
    return join(this.paths.agents, this.get(id).id)
  }

  /** The only folder the agent works in. */
  workspace(id: string): string {
    const folder = join(this.folder(id), 'workspace')
    mkdirSync(folder, { recursive: true })
    return folder
  }

  /** What an answer needs to know about the agent. */
  brief(id: string): Pick<NewAgent, 'name' | 'instructions' | 'mind' | 'terminal' | 'browser'> & { talk: Talk; asksFirst: boolean; saves: boolean } {
    const { file, instructions } = this.get(id)
    const has = (wanted: string): boolean => file.rules.some(([rule, on]) => on && rule === wanted)
    return structuredClone({ name: file.name, instructions, mind: file.mind, terminal: file.terminal, browser: file.browser, talk: file.talk, asksFirst: has(askFirst), saves: has(saveMemories) })
  }

  /** Everybody in town, with the first line of what they are for. */
  people(): { id: string; name: string; about: string }[] {
    return [...this.entries.values()].map(({ id, file, instructions }) => ({ id, name: file.name, about: instructions.trim().split('\n')[0].slice(0, 100) }))
  }

  /** The agent with this name, however it is capitalised. */
  find(name: string): string | undefined {
    return [...this.entries.values()].find((e) => same(e.file.name, name.trim()))?.id
  }

  keepTalk(id: string, talk: Talk): void {
    const entry = this.get(id)
    this.write(entry, { ...entry.file, talk })
  }

  create(agent: NewAgent): Agent {
    if (this.entries.size >= limits.agents) throw new Error(`The town is full: ${limits.agents} agents`)
    if (this.nameTaken(agent.name)) throw new Error('Another agent has this name')
    if (!this.isFree(agent.slot)) throw new Error('Somebody lives there already')
    let id = newAgentId()
    while (existsSync(join(this.paths.agents, id))) id = newAgentId()
    return this.build(id, agent, { ...newProfile(), memory: [] })
  }

  /** Writes a whole agent. The folder gets its real name last, so half an agent never shows up. */
  build(id: string, { instructions, ...look }: NewAgent, { memory, skills = [], switches, ...rest }: Omit<Profile, 'memory'> & { memory: string[]; skills?: [string, number][] }): Agent {
    const [folder, temp] = [join(this.paths.agents, id), join(this.paths.agents, `${id}.tmp`)]
    const now = new Date().toISOString()
    const file: AgentFile = { ...look, ...rest, skills: [], skillsOff: [], rules: renamed(switches), talk: newTalk(), created: now, updated: now }
    rmSync(temp, { recursive: true, force: true })
    for (const part of ['memory', 'skills', 'workspace']) mkdirSync(join(temp, part), { recursive: true })
    const notes = new Notes(join(temp, 'memory'), this.report)
    for (const item of memory) notes.add(item)
    new Skills(join(temp, 'skills')).convert(skills.map(([line]) => line))
    writeSafe(join(temp, 'AGENTS.md'), `${instructions}\n`)
    writeJson(join(temp, 'agent.json'), { version: 1, id, ...file })
    renameSync(temp, folder)
    syncFolder(this.paths.agents)
    const entry = { id, file, instructions, memory: new MemoryShelf(join(folder, 'memory'), this.report) }
    this.entries.set(id, entry)
    return this.show(entry)
  }

  update(id: string, { instructions, switches, ...changes }: AgentChanges): void {
    const entry = this.get(id)
    if (changes.name !== undefined && this.nameTaken(changes.name, id)) throw new Error('Another agent has this name')
    if (instructions !== undefined) {
      writeSafe(join(this.folder(id), 'AGENTS.md'), `${instructions}\n`)
      entry.instructions = instructions
    }
    this.write(entry, { ...entry.file, ...changes, ...(switches && { rules: switches }), updated: new Date().toISOString() })
  }

  /** Moves the agent's folder to the trash as it is. */
  discard(id: string, time: number): void {
    renameSync(this.folder(id), join(this.paths.trash, `${id}-${stamp(time)}`))
    this.entries.delete(id)
  }

  /** Brings an agent back from the trash. Takes another house when somebody moved into its own. Null when it cannot come back. */
  recover(id: string, slot: number): Agent | null {
    const folder = readdirSync(this.paths.trash).filter((name) => trashed.exec(name)?.[1] === id).sort().at(-1)
    if (!folder || this.has(id) || this.entries.size >= limits.agents) return null
    renameSync(join(this.paths.trash, folder), join(this.paths.agents, id))
    const entry = this.read(id)
    if (!entry) return null
    if (slot !== entry.file.slot && this.isFree(slot)) this.write(entry, { ...entry.file, slot })
    this.keep(entry)
    return this.show(entry)
  }

  /** Whether the agent can still come back. */
  inTrash(id: string): boolean {
    return readdirSync(this.paths.trash).some((name) => trashed.exec(name)?.[1] === id)
  }

  /** Deletes what has been in the trash since before `time`, and the memories and skills that were removed before it. */
  emptyTrash(time: number): void {
    for (const { id, memory } of this.entries.values()) {
      memory.sweep(time)
      this.skills(id).sweep(time)
    }
    for (const name of readdirSync(this.paths.trash)) {
      const [, , year, month, day] = trashed.exec(name) ?? []
      if (year && Date.UTC(Number(year), Number(month) - 1, Number(day) + 1) < time) rmSync(join(this.paths.trash, name), { recursive: true, force: true })
    }
  }

  private read(id: string): Entry | null {
    const folder = join(this.paths.agents, id)
    try {
      const file = readOrSetAside(join(folder, 'agent.json'), agentFile, `The agent in ${folder}`, this.report)
      // No agent.json: it was set aside earlier, and the user was told then.
      if (!file) return null
      return { id, file, instructions: this.guide(folder), memory: new MemoryShelf(join(folder, 'memory'), this.report) }
    } catch (error) {
      console.error('Unreadable agent', folder, error)
      this.report(`The agent in ${folder} could not be read.`)
      return null
    }
  }

  private guide(folder: string): string {
    try {
      return readFileSync(join(folder, 'AGENTS.md'), 'utf8').trim()
    } catch (error) {
      if (isMissing(error)) return ''
      throw error
    }
  }

  /** Adds an agent that was read from disk, and settles a house or name that two agents share. */
  private keep(entry: Entry): void {
    const { slot, name } = entry.file
    const free = this.isFree(slot) ? slot : Array.from({ length: limits.agents }, (_, i) => i).find((i) => this.isFree(i))!
    let own = name
    for (let n = 2; this.nameTaken(own); n++) own = `${name.slice(0, limits.name - 4)} ${n}`
    if (free !== slot || own !== name) this.write(entry, { ...entry.file, slot: free, name: own })
    this.entries.set(entry.id, entry)
    this.convert(entry)
  }

  /** Turns skill lines from before Phase 6 into skills, once. */
  private convert(entry: Entry): void {
    if (!entry.file.skills.length) return
    try {
      this.skills(entry.id).convert(entry.file.skills.map(([line]) => line))
      this.write(entry, { ...entry.file, skills: [] })
    } catch (error) {
      console.error('Skill lines could not be turned into skills', entry.id, error)
    }
  }

  private write(entry: Entry, file: AgentFile): void {
    writeJson(join(this.paths.agents, entry.id, 'agent.json'), { version: 1, id: entry.id, ...file })
    entry.file = file
  }

  private show({ id, file, instructions, memory }: Entry): Agent {
    const { kind, name, color, beside, trait, slot, mind, terminal, browser, tasks, routines } = file
    return structuredClone({ id, kind, name, color, beside, trait, slot, instructions, mind, terminal, browser, profile: { switches: file.rules, memory: memory.list(), tasks, routines } })
  }

  private get(id: string): Entry {
    const entry = this.entries.get(id)
    if (!entry) throw new Error('No such agent')
    return entry
  }

  private nameTaken = (name: string, self?: string): boolean => [...this.entries.values()].some((e) => e.id !== self && same(e.file.name, name))
  private isFree = (slot: number): boolean => slot >= 0 && slot < limits.agents && ![...this.entries.values()].some((e) => e.file.slot === slot)
}
