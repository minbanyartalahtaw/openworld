import { type ChannelStyles, type Sculpt, blob, box, cut, drawEmblem, drum, palette as c, poly } from '../renderer/src/world/style/village/kit'

const pi = Math.PI

const gate = (s: Sculpt, color: string) => {
  for (const k of [-1, 1]) {
    s.add('stone', c.stone, box(0.42, 0.3, 0.42, 0.08), { p: [k * 1.3, 0, 3.35] })
    s.add('wood', c.wood, box(0.24, 2.5, 0.24, 0.06), { p: [k * 1.3, 0.1, 3.35] })
    s.add('metal', c.gold, blob(0.3, 0.3, 0.3), { p: [k * 1.3, 2.72, 3.35] })
    s.add('cloth', color, cut('banner', poly([[-0.2, 0], [0.2, 0], [0.2, -1], [0, -0.78], [-0.2, -1]]), 0.04, 0.02), { p: [k * 1.3, 1.95, 3.52] })
  }
  s.add('wood', c.woodDark, box(3, 0.2, 0.2, 0.06), { p: [0, 2.2, 3.35] })
  s.add('roof', color, box(1.75, 0.72, 0.16, 0.08), { p: [0, 1.98, 3.42] })
  s.within({ p: [0, 2.02, 3.62], s: 0.42 }, () => drawEmblem(s, 'group'))
  s.add('wood', c.woodDark, drum(0.32, 0.5, 0.55, 18))
  s.add('wood', '#dba05c', drum(0.78, 0.78, 0.16, 32, 0.06), { p: [0, 0.52, 0] })
  s.add('cloth', color, drum(0.58, 0.58, 0.04, 32, 0.01), { p: [0, 0.68, 0] })
  s.within({ p: [0, 0.72, 0], r: [0, pi / 4, 0], s: 0.5 }, () => drawEmblem(s, 'chat'))
}

export const channelStyles: ChannelStyles = {
  gate: { draw: gate, solid: 0.75, posts: [[-1.3, 3.35], [1.3, 3.35]] }
}
