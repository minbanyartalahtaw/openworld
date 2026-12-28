import { makeShooter } from '../world/game'
import { type Look, style } from '../world/style'
import { agents, player } from '../world/style/looks'

export const icons: Record<string, string> = {}
let shooter: ReturnType<typeof makeShooter>

export const faceOf = (look: Look) => (icons[look.kind + look.color] ??= shooter.face(style.makePerson(look)))

/** Photographs the style pack's models, so every button picture matches the town. */
export const makeIcons = () => {
  shooter = makeShooter()
  for (const [name, draw] of Object.entries(style.icons)) icons[name] = shooter.icon(draw)
  for (const look of [player, ...agents]) icons[look.id] = faceOf(look)
}
