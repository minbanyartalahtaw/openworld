import { type Sculpt, drum } from '../shapes'
import type { Meeting, Plant } from '../types'
import { bloom, bush, pine, tree } from './props'
import { palette as c } from './tokens'

export const garden = (s: Sculpt, { draw, size }: Plant) => {
  s.add('leaf', '#8ccb3f', drum(1.9, 2, 0.2, 36, 0.08), { p: [0, -0.2, 0] })
  s.within({ p: [-1.15, 0, -0.95], s: 0.72 }, () => tree(s, c.leaf, 1))
  s.within({ p: [1.2, 0, -0.9], s: 0.62 }, () => pine(s))
  s.within({ p: [-1.4, 0, 0.5], s: 0.6 }, () => bush(s))
  for (const [x, z, tone] of [[1.35, 0.45, '#ffd23d'], [1.5, 0.2, '#ffffff'], [1.15, 0.8, '#b98aff']] as const) bloom(s, tone, 0.2, [x, 0, z])
  s.within({ p: [0, 0, 0.15], s: size }, () => draw(s))
}

export const plaza = (s: Sculpt, { draw }: Meeting, color: string) => {
  s.add('leaf', '#8ccb3f', drum(4.1, 4.2, 0.3, 48, 0.1), { p: [0, -0.36, 0] })
  s.add('stone', '#ecd3a4', drum(3.75, 3.75, 0.1, 48, 0.03), { p: [0, -0.1, 0] })
  draw(s, color)
}
