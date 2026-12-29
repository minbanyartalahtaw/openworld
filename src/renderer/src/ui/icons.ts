import { makeShooter } from '../world/game'
import { type Look, style } from '../world/style'
import { agents, player } from '../world/style/looks'

export const icons: Record<string, string> = {}
let shooter: ReturnType<typeof makeShooter>

export const faceOf = (look: Look) => (icons[look.kind + look.color] ??= shooter.face(style.makePerson(look)))
/** The whole agent with its tool, and the house it lives in. */
export const figureOf = (look: Look) => (icons[`figure ${look.kind}${look.color}`] ??= shooter.figure(style.makePerson(look)))
export const houseOf = (look: Look) => (icons[`house ${look.kind}${look.color}`] ??= shooter.icon((s) => style.house(s, look)))

/** Photographs the style pack's models, so every button picture matches the town. */
export const makeIcons = () => {
  shooter = makeShooter()
  for (const [name, draw] of Object.entries(style.icons)) icons[name] = shooter.icon(draw)
  for (const look of [player, ...agents]) icons[look.id] = faceOf(look)
}
