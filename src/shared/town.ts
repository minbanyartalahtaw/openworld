/** Everything the town saves. Plain data only, so main can store it on disk later. */

export const times = ['morning', 'afternoon', 'evening', 'midnight'] as const
export type Time = (typeof times)[number]

export type Street = 'sand' | 'cobble' | 'brick' | 'plank' | 'slab' | 'dirt'
export type Decor = 'oak' | 'lime' | 'pine' | 'bush' | 'flower' | 'rock' | 'stump' | 'lamp' | 'barrel' | 'crate'
export type Site = 'mine' | 'library'
export type Kind = 'player' | 'coordinator' | 'frontend' | 'logo' | 'build' | 'research'

/** A building's place: x and z on the map, and quarter turns (0 to 3). */
export interface Spot { x: number; z: number; turn: number }

export interface Line { who: string; name: string; text: string }
export interface Profile {
  switches: [string, boolean][]
  memory: string[]
  skills: [string, number][]
  tasks: [string, boolean][]
  routines: [string, string][]
  talk?: Line[]
}
export interface Mine { notes: string[]; skills: string[]; tasks: [string, boolean][]; color: string }
export interface Channel {
  id: string
  name: string
  about: string
  color: string
  members: string[]
  lead: string | null
  talk: Line[]
}

/** An agent as saved. The rest of its look comes from the style pack, by `kind`. */
export interface SavedAgent {
  id: string
  kind: Kind
  name: string
  color: string
  trait: string
  slot: number
  instructions: string
}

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

export interface TownSnapshot {
  version: 1
  map: MapSnapshot
  mine: Mine
  library: { samples: boolean }
  time: Time
  residents: SavedAgent[]
  channels: Channel[]
  profiles: [string, Profile][]
}
