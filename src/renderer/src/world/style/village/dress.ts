import { agentDesigns } from '../../../../../items/agent-design'
import { mainCharacters } from '../../../../../items/main-character'
import { isDesign, isHero } from '../../../../../shared/shop'
import type { FreeKind } from '../../../../../shared/town'
import type { Sculpt } from '../shapes'
import type { Kind, Look, Tool } from '../types'
import { drawTool } from './props'

/** How the item sits in the fist: tip forward, tip outward, and a turn around its own handle. */
export type Hold = [forward: number, outward: number, turn: number]
const firm: Hold = [1, 0.42, 0.9]

interface Body { tool: Tool; hold?: Hold; skin: string; hair: string; wide: number; tall: number; roof: number }
const bodies: Record<'player' | FreeKind, Body> = {
  player: { tool: 'sword', skin: '#f3b98a', hair: '#7b4526', wide: 1, tall: 2.25, roof: 4 },
  coordinator: { tool: 'banner', hold: [0.72, 0.42, 0.5], skin: '#f6bd92', hair: '#f4efe6', wide: 1.2, tall: 2.55, roof: 4.4 },
  frontend: { tool: 'brush', skin: '#c98254', hair: '#40241c', wide: 0.95, tall: 2.25, roof: 3.9 },
  logo: { tool: 'pencil', skin: '#f8c9a4', hair: '#f08a3c', wide: 0.9, tall: 2.75, roof: 5.4 },
  build: { tool: 'hammer', skin: '#eba878', hair: '#a5512a', wide: 1.25, tall: 2.25, roof: 3.9 },
  research: { tool: 'lens', hold: [0.85, 0.5, 0.45], skin: '#9a603c', hair: '#2d1f22', wide: 1, tall: 2.25, roof: 3.9 }
}
const bodyOf = (kind: Kind): Omit<Body, 'tool'> => (isDesign(kind) ? agentDesigns[kind] : isHero(kind) ? { ...mainCharacters[kind], roof: 4 } : bodies[kind])

export type Figure = Look & Omit<Body, 'tool'>
export const dress = (look: Look): Figure => {
  const { skin, hair, wide, tall, roof } = bodyOf(look.kind)
  return { ...look, skin, hair, wide, tall, roof }
}
export const roofOf = (kind: Kind) => bodyOf(kind).roof
export const holdOf = (kind: Kind): Hold => (isDesign(kind) ? agentDesigns[kind] : isHero(kind) ? mainCharacters[kind] : bodies[kind]).hold ?? firm
export const carry = (s: Sculpt, { kind, color }: Look) => (isDesign(kind) ? agentDesigns[kind].tool(s, color) : isHero(kind) ? mainCharacters[kind].tool(s, color) : drawTool(s, bodies[kind].tool, color))
