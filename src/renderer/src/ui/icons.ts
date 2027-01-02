import type { ChannelStyle } from '../../../shared/shop'
import type { Decor, Hero, Street } from '../../../shared/town'
import { makeShooter } from '../world/game'
import { avenue, swatch } from '../world/village'
import { type Look, style } from '../world/style'
import { mine } from '../state/town'
import { agents } from '../world/style/looks'

export const icons: Record<string, string> = {}
let shooter: ReturnType<typeof makeShooter>

export const faceOf = (look: Look) => (icons[look.kind + look.color] ??= shooter.face(style.makePerson(look)))
export const showPlayer = (hero: Hero) => { icons.player = faceOf(style.player(hero)) }
/** The whole agent with its tool, and the house it lives in. */
export const figureOf = (look: Look) => (icons[`figure ${look.kind}${look.color}`] ??= shooter.figure(style.makePerson(look)))
const posed = new Map<Hero, ReturnType<typeof style.makePerson>>()
const poseOf = (hero: Hero) => {
  const ready = posed.get(hero)
  if (ready) return ready
  const person = style.makePerson(style.player(hero))
  for (let i = 0; i < 40; i++) person.tick(0.03)
  posed.set(hero, person)
  return person
}
export const heroOf = (hero: Hero) => (icons[`hero ${hero}`] ??= shooter.portrait(style.makePerson(style.player(hero))))
export const stageHero = (hero: Hero, angle: number, to: HTMLCanvasElement) => shooter.stage(poseOf(hero), angle, to)
export const houseOf = (look: Look) => (icons[`house ${look.kind}${look.color}`] ??= shooter.icon((s) => style.house(s, look)))
export const mansionOf = (color: string) => (icons[`mansion ${color}`] ??= shooter.icon((s) => style.mansion(s, color)))
export const portraitOf = (item: Decor) => (icons[`portrait ${item}`] ??= shooter.icon(style.icons[item]))
export const gardenOf = (item: Decor) => (icons[`garden ${item}`] ??= shooter.icon((s) => style.garden(s, style.decor[item])))
export const pavingOf = (street: Street) => (icons[`paving ${street}`] ??= swatch(street))
export const closeUpOf = (street: Street) => (icons[`close ${street}`] ??= swatch(street, 480))
export const avenueOf = (street: Street) => (icons[`avenue ${street}`] ??= shooter.view(avenue(street), 2.2))
export const meetingOf = (name: ChannelStyle, color: string) => (icons[`meeting ${name}${color}`] ??= shooter.icon((s) => style.plaza(s, style.meeting[name], color)))

/** Photographs the style pack's models, so every button picture matches the town. */
export const makeIcons = () => {
  shooter = makeShooter()
  for (const [name, draw] of Object.entries(style.icons)) icons[name] = shooter.icon(draw)
  for (const look of agents) icons[look.id] = faceOf(look)
  showPlayer(mine.hero)
  shooter.sharpen()
}
