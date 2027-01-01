import { designs, heroes, isDesign, isHero } from '../../../shared/shop'
import { type AgentKind, type FreeKind, type Hero, agentKinds } from '../../../shared/town'
import { mayWear } from '../state/purse'

const free: Record<FreeKind, { name: string; carries: string }> = {
  coordinator: { name: 'Crown', carries: 'Banner' },
  frontend: { name: 'Beret', carries: 'Paintbrush' },
  logo: { name: 'Pointed hat', carries: 'Pencil' },
  build: { name: 'Helmet', carries: 'Hammer' },
  research: { name: 'Explorer hat', carries: 'Magnifying glass' }
}
export const wearOf = (kind: AgentKind) => (isDesign(kind) ? designs[kind] : free[kind])
export const roleOf = (hero: Hero) => (isHero(hero) ? heroes[hero] : { name: 'Explorer', carries: 'Wooden sword' })
export const wardrobe = (now?: AgentKind) => agentKinds.filter((kind) => mayWear(kind) || kind === now)
