/** Everything the town saves. Plain data only: main keeps it on disk, the renderer shows it. */

import { plain } from './plain'
import { type ChannelStyle, designNames, pavingNames, placedNames, heroNames } from './shop'

export const times = ['morning', 'afternoon', 'evening', 'midnight'] as const
export type Time = (typeof times)[number]

export const freeStreets = ['sand', 'cobble', 'brick', 'plank', 'slab', 'dirt'] as const
export type FreeStreet = (typeof freeStreets)[number]
export const streetNames = [...freeStreets, ...pavingNames] as const
export type Street = (typeof streetNames)[number]
export const freeDecor = ['oak', 'lime', 'pine', 'bush', 'flower', 'rock', 'stump', 'lamp', 'barrel', 'crate'] as const
export type FreeDecor = (typeof freeDecor)[number]
export const decorNames = [...freeDecor, ...placedNames] as const
export type Decor = (typeof decorNames)[number]
export type Site = 'mine' | 'library'
export const freeKinds = ['coordinator', 'frontend', 'logo', 'build', 'research'] as const
export type FreeKind = (typeof freeKinds)[number]
/** The looks an agent can have: the free ones, and the agent designs of the Shop. */
export const agentKinds = [...freeKinds, ...designNames] as const
export type AgentKind = (typeof agentKinds)[number]
export const heroKinds = ['player', ...heroNames] as const
export type Hero = (typeof heroKinds)[number]
export type Kind = Hero | AgentKind
/** What every view needs to show somebody. The style pack decides what a kind looks like. */
export interface Look { id: string; kind: Kind; name: string; color: string; trait: string }

/** Limits on what can be made and typed. Main refuses anything over them. */
export const limits = {
  agents: 100, channels: 12, members: 12,
  name: 24, instructions: 20_000, about: 60, message: 4000, note: 4000, answer: 12_000, line: 200, key: 500,
  /** Memories: letters in one, how many, and how many bytes of essential ones go with every message. */
  memory: 2000, memories: 256, essential: 4096,
  /** Skills: letters in the name, the description and the text, and how many are on for one agent. */
  skillName: 60, skillAbout: 200, skill: 20_000, skillsOn: 20, skills: 200,
  seen: 20, path: 1000, command: 20_000, output: 40_000,
  files: 10, file: 20_000_000, allFiles: 50_000_000, view: 1_500_000, photo: 300_000, fileName: 100
}

/** A building's place: x and z on the map, and quarter turns (0 to 3). */
export interface Spot { x: number; z: number; turn: number }

/** One saved note or memory. Its id is the name of its file. */
export interface Note { id: string; text: string }

/** Something an agent remembers. Essential ones go with every message, the others are found by searching. */
export interface Memory extends Note { essential: boolean }

/** Who a skill belongs to: `me` for the ones all agents share, or an agent's id. */
export type Owner = 'me' | (string & {})
/** Something an agent knows how to do. `id` is the name of its folder. */
export interface Skill { place: Owner; id: string; name: string; about: string; on: boolean }
/** What you write for a skill. Agents always see the first two, and the text only when they use it. */
export interface SkillText { name: string; about: string; text: string }
/** What is inside the folder of a skill. */
export interface SkillInside { files: string[]; count: number; size: number; warnings: string[] }

/** `text`, `table` and `picture` files only show something. Anything else could be a program. */
export type FileKind = 'text' | 'table' | 'picture' | 'other'
/** A file in the Library. `place` is an agent's id, or `shared`. `by` is the agent that made it, or null when it was you. */
export interface LibraryFile { id: number; place: string; path: string; by: string | null; kind: FileKind; size: number; at: number }
/** What the app can show of a file: the beginning of a text, or a picture as a `data:` address. */
export type Peek = { text: string; cut: boolean } | { picture: string }

export interface Ran { command: string; output: string; code: number | null; ms: number }
/** Something said in a chat. `who` is `player`, an agent's id, `note` for the app itself, or empty when that agent is long gone. */
export interface Line { who: string; name: string; text: string }
/** What one answer used. The money is an estimate: with a plan you do not pay it. */
export interface Use { model: string; tokens: number; usd: number; ms: number }
/** `stopped` marks an answer that was cut off. `to` is the agent it was sent to, when another agent wrote it. */
export interface Message extends Line { id: number; at: number; stopped: boolean; to: string | null; use: Use | null; ran: Ran | null; files?: Attached[] }
export interface Attached { id: number; name: string; path: string; size: number; picture: boolean }
export interface Sending { name: string; bytes: Uint8Array; view: Uint8Array | null }
export const gistOf = ({ text, files = [] }: Pick<Message, 'text' | 'files'>): string => {
  if (text || !files.length) return plain(text)
  const photos = files.every((one) => one.picture)
  if (files.length > 1) return `${files.length} ${photos ? 'photos' : 'files'}`
  return photos ? 'Photo' : files[0].name
}
/** A chat: yours with an agent, a channel, or what two agents write to each other. */
export interface Thread { kind: 'agent' | 'channel' | 'pair'; id: string }
export const pairOf = (a: string, b: string): Thread => ({ kind: 'pair', id: [a, b].sort().join('.') })

export interface Profile {
  switches: [string, boolean][]
  memory: Memory[]
  tasks: [string, boolean][]
  routines: [string, string][]
}
/** The rule that lets an agent message others only after you said yes. */
export const askFirst = 'Ask me before messaging other agents'
/** The rule that lets an agent save new memories. What it remembers already is used either way. */
export const saveMemories = 'Save memories'
export const newProfile = (): Profile => ({
  memory: [], tasks: [], routines: [],
  switches: [[saveMemories, true], [askFirst, false], ['Work while I am away', false]]
})

/** A model of one AI service. */
export interface Model { provider: string; id: string }
/** What an agent thinks with, and how hard. Null means: the same as the town. */
export interface Mind { model: Model | null; thinking: string | null }
export const townMind = (): Mind => ({ model: null, thinking: null })

export const terminalModes = ['off', 'own', 'full'] as const
export type TerminalMode = (typeof terminalModes)[number]
export interface Seen { path: string; write: boolean }
export interface Terminal { mode: TerminalMode; see: Seen[]; steps: number | null }
export const ownTerminal = (): Terminal => ({ mode: 'own', see: [], steps: null })
export const stepLimits = { least: 10, most: 300, off: 40, on: 100 }
export const usualSteps = (mode: TerminalMode): number => mode === 'off' ? stepLimits.off : stepLimits.on
export const stepsOf = ({ mode, steps }: Terminal): number => steps ?? usualSteps(mode)

/** What you type and pick when you make an agent. The rest of its look comes from the style pack, by `kind`. */
export interface NewAgent {
  kind: AgentKind
  name: string
  color: string
  trait: string
  slot: number
  instructions: string
  mind: Mind
  terminal: Terminal
  /** Whether it has a browser of its own. */
  browser: boolean
}
export interface Agent extends NewAgent { id: string; profile: Profile }
/** What can change about an agent. Memories and skills are added and removed one by one. */
export type AgentChanges = Partial<Omit<NewAgent, 'slot'> & Omit<Profile, 'memory'>>

export interface Mine { notes: Note[]; tasks: [string, boolean][]; hero: Hero }

export interface NewChannel { name: string; about: string; color: string; style: ChannelStyle; members: string[]; lead: string | null }
export interface Channel extends NewChannel { id: string; count: number; last: Line | null }

/** The map. Layout mode's "Save file" writes exactly this. */
export interface MapSnapshot {
  kind: 'open-world-map'
  version: 2
  auto: boolean
  own: boolean
  fed: string[]
  away: string[]
  roads: [number, Street][]
  decor: [number, Decor][]
  homes: [number, number, number][]
  sites: Record<Site, Spot>
  spots: [string, Spot][]
}

/** What `town.json` holds. */
export interface Town { map: MapSnapshot; time: Time; color: string }
