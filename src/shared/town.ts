/** Everything the town saves. Plain data only: main keeps it on disk, the renderer shows it. */

export const times = ['morning', 'afternoon', 'evening', 'midnight'] as const
export type Time = (typeof times)[number]

export const streetNames = ['sand', 'cobble', 'brick', 'plank', 'slab', 'dirt'] as const
export type Street = (typeof streetNames)[number]
export const decorNames = ['oak', 'lime', 'pine', 'bush', 'flower', 'rock', 'stump', 'lamp', 'barrel', 'crate'] as const
export type Decor = (typeof decorNames)[number]
export type Site = 'mine' | 'library'
/** The looks an agent can have. */
export const agentKinds = ['coordinator', 'frontend', 'logo', 'build', 'research'] as const
export type AgentKind = (typeof agentKinds)[number]
export type Kind = 'player' | AgentKind
/** What every view needs to show somebody. The style pack decides what a kind looks like. */
export interface Look { id: string; kind: Kind; name: string; color: string; trait: string }

/** Limits on what can be made and typed. Main refuses anything over them. */
export const limits = {
  agents: 100, channels: 12, members: 12,
  name: 24, instructions: 20_000, about: 60, message: 4000, note: 4000, answer: 12_000, line: 200, key: 500
}

/** A building's place: x and z on the map, and quarter turns (0 to 3). */
export interface Spot { x: number; z: number; turn: number }

/** One saved note or memory. Its id is the name of its file. */
export interface Note { id: string; text: string }

/** Something said in a chat. `who` is `player`, an agent's id, `note` for the app itself, or empty when that agent is long gone. */
export interface Line { who: string; name: string; text: string }
/** What one answer used. The money is an estimate: with a plan you do not pay it. */
export interface Use { model: string; tokens: number; usd: number; ms: number }
/** `stopped` marks an answer that was cut off. `to` is the agent it was sent to, when another agent wrote it. */
export interface Message extends Line { id: number; at: number; stopped: boolean; to: string | null; use: Use | null }
/** A chat: yours with an agent, a channel, or what two agents write to each other. */
export interface Thread { kind: 'agent' | 'channel' | 'pair'; id: string }
export const pairOf = (a: string, b: string): Thread => ({ kind: 'pair', id: [a, b].sort().join('.') })

export interface Profile {
  switches: [string, boolean][]
  memory: Note[]
  skills: [string, number][]
  tasks: [string, boolean][]
  routines: [string, string][]
}
/** The rule that lets an agent message others only after you said yes. */
export const askFirst = 'Ask me before messaging other agents'
export const newProfile = (): Profile => ({
  memory: [], skills: [], tasks: [], routines: [],
  switches: [['Remember our talks', true], [askFirst, false], ['Work while I am away', false]]
})

/** A model of one AI service. */
export interface Model { provider: string; id: string }
/** What an agent thinks with, and how hard. Null means: the same as the town. */
export interface Mind { model: Model | null; thinking: string | null }
export const townMind = (): Mind => ({ model: null, thinking: null })

/** What you type and pick when you make an agent. The rest of its look comes from the style pack, by `kind`. */
export interface NewAgent {
  kind: AgentKind
  name: string
  color: string
  trait: string
  slot: number
  instructions: string
  mind: Mind
}
export interface Agent extends NewAgent { id: string; profile: Profile }
/** What can change about an agent. Memories are notes, so they are added and removed one by one. */
export type AgentChanges = Partial<Omit<NewAgent, 'slot'> & Omit<Profile, 'memory'>>

export interface Mine { notes: Note[]; skills: string[]; tasks: [string, boolean][] }

export interface NewChannel { name: string; about: string; color: string; members: string[]; lead: string | null }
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
