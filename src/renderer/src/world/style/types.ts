import type * as THREE from 'three'
import type { Decor, Kind } from '../../../../shared/town'
import type { Part, Sculpt } from './shapes'

export type { Kind }
export type Stuff = 'wood' | 'stone' | 'plaster' | 'roof' | 'straw' | 'leaf' | 'cloth' | 'skin' | 'metal' | 'glow'
export type Tool = 'banner' | 'brush' | 'pencil' | 'hammer' | 'lens' | 'sword'
export type Emblem = 'chat' | 'group' | 'book' | 'star' | 'gear' | 'house' | 'alert' | 'check'
export type Mood = 'idle' | 'walk' | 'work' | 'talk' | 'alert' | 'sleep'

export interface Look {
  id: string
  kind: Kind
  name: string
  color: string
  tool: Tool
  skin: string
  hair: string
  wide: number
  trait: string
}

/** A character that can be moved around. `tick` plays the animation for its mood. */
export interface Person {
  look: Look
  root: THREE.Group
  mood: Mood
  facing: number
  height: number
  tick: (dt: number) => void
}

type Draw = (s: Sculpt) => void
type Tinted = (s: Sculpt, color: string) => void

/** `reach` is for culling, `solid` is how much of the ground it blocks. */
export interface Plant { draw: Draw; fade: number; reach: number; solid: number; size: number }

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
  /** The same character standing still, in few parts, for drawing crowds. */
  statue: (look: Look) => Part[]
  house: (s: Sculpt, look: Look) => void
  mansion: Tinted
  library: Draw
  forum: Tinted
  banner: Tinted
  mailbox: Tinted
  crown: Draw
  curb: Draw
  post: Draw
  wall: (s: Sculpt, long: number) => void
  decor: Record<Decor, Plant>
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
