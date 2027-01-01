import type * as THREE from 'three'
import type { Decor, Hero, Kind, Look, Street } from '../../../../shared/town'
import type { ChannelStyle } from '../../../../shared/shop'
import type { Pavement } from './paint'
import type { Part, Sculpt, V2 } from './shapes'

export type { Kind, Look }
export type Stuff = 'wood' | 'stone' | 'plaster' | 'roof' | 'straw' | 'leaf' | 'cloth' | 'skin' | 'metal' | 'glow'
export type Tool = 'banner' | 'brush' | 'pencil' | 'hammer' | 'lens' | 'sword'
export type Emblem = 'chat' | 'group' | 'book' | 'star' | 'gear' | 'house' | 'alert' | 'check'
export type Mood = 'idle' | 'walk' | 'work' | 'talk' | 'alert' | 'sleep'

/** A character that can be moved around. `tick` plays the animation for its mood. */
export interface Person {
  look: Look
  root: THREE.Group
  mood: Mood
  facing: number
  height: number
  tick: (dt: number) => void
}

export type Draw = (s: Sculpt) => void
export type Tinted = (s: Sculpt, color: string) => void

/** `reach` is for culling, `solid` is how much of the ground it blocks. A `still` one always stands in the middle and looks the same way. */
export interface Plant { draw: Draw; fade: number; reach: number; solid: number; size: number; still?: boolean }
export interface Meeting { draw: Tinted; solid: number; posts: V2[] }

export type Tone = 'grass' | 'grassDeep' | 'forest' | 'leaf' | 'pine' | 'path' | 'wood' | 'woodDark' | 'stone' | 'stoneDark' | 'plaster' | 'straw' | 'gold' | 'water' | 'glow' | 'parchment' | 'ink' | 'white'

/**
 * Everything that decides how the town looks. World code asks the active pack (see index.ts) and
 * never imports a pack's own files.
 */
export interface StylePack {
  palette: Record<Tone, string>
  signals: Record<'go' | 'main' | 'info' | 'stop', string>
  stuff: Record<Stuff, THREE.MeshStandardMaterial>
  blobShadow: THREE.Mesh
  makePerson: (look: Look) => Person
  player: (hero: Hero) => Look
  /** The same character standing still, in few parts, for drawing crowds. */
  statue: (look: Look) => Part[]
  house: (s: Sculpt, look: Look) => void
  roofOf: (kind: Kind) => number
  mansion: Tinted
  library: Draw
  meeting: Record<ChannelStyle, Meeting>
  banner: Tinted
  mailbox: Tinted
  crown: Draw
  curb: Draw
  post: Draw
  wall: (s: Sculpt, long: number) => void
  decor: Record<Decor, Plant>
  streets: Record<Street, Pavement>
  /** One decoration on a small piece of the town, for its picture in the Shop. */
  garden: (s: Sculpt, plant: Plant) => void
  plaza: (s: Sculpt, meeting: Meeting, color: string) => void
  /** Pieces for the rooms inside buildings. */
  furniture: {
    barrel: Draw
    lamp: Draw
    pane: (s: Sculpt, w: number, h: number, box: boolean) => void
    emblem: (s: Sculpt, name: Emblem) => void
    tool: (s: Sculpt, tool: Tool, color: string) => void
  }
  /** Models that become button pictures, by icon name. */
  icons: Record<string, Draw>
}
