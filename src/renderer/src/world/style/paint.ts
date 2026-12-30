export type Pen = Pick<CanvasRenderingContext2D, 'fillStyle' | 'strokeStyle' | 'lineWidth' | 'lineCap' | 'beginPath' | 'closePath' | 'moveTo' | 'lineTo' | 'quadraticCurveTo' | 'arc' | 'ellipse' | 'roundRect' | 'fill' | 'stroke' | 'fillRect' | 'save' | 'restore' | 'translate' | 'rotate' | 'scale'>
export type Dice = () => number
export interface Pavement { base: string; curb: boolean; tile?: number; draw: (g: Pen, dice: Dice) => void }

export const sheet = 1024
const turns = [-sheet, 0, sheet]
export const pick = <T>(list: readonly T[], roll: number) => list[Math.floor(roll * list.length)]

export const daub = (g: Pen, dice: Dice, count: number, tones: string[], small: number, big: number) => {
  for (let i = 0; i < count; i++) {
    g.fillStyle = tones[Math.floor(dice() * tones.length)]
    const [x, y, r] = [dice() * sheet, dice() * sheet, small + dice() * (big - small)]
    for (const dx of turns) for (const dy of turns) {
      g.beginPath()
      g.ellipse(x + dx, y + dy, r, r * 0.55, -0.78, 0, 7)
      g.fill()
    }
  }
}

export const slab = (g: Pen, x: number, y: number, w: number, h: number, gap: number, round: number, tone: string) => {
  g.fillStyle = tone
  g.beginPath()
  g.roundRect(x + gap, y + gap, w - gap * 2, h - gap * 2, round)
  g.fill()
  g.fillStyle = 'rgba(255,255,255,.2)'
  g.beginPath()
  g.roundRect(x + gap * 2, y + gap * 1.6, w - gap * 4, h * 0.16, round)
  g.fill()
}

export const slabs = (g: Pen, dice: Dice, across: number, down: number, gap: number, round: number, tones: string[], shift = true) => {
  const [w, h] = [sheet / across, sheet / down]
  for (let y = 0; y < down; y++) {
    const line = Array.from({ length: across }, () => tones[Math.floor(dice() * tones.length)])
    for (let x = -1; x < across; x++) slab(g, x * w + (shift ? (y % 2) * (w / 2) : 0), y * h, w, h, gap, round, line[(x + across) % across])
  }
}

export const spread = (g: Pen, dice: Dice, across: number, draw: (roll: number) => void, loose = 0.7) => {
  const step = sheet / across
  for (let i = 0; i < across * across; i++) {
    const [x, y, turn, roll] = [((i % across) + 0.5 + (dice() - 0.5) * loose) * step, (Math.floor(i / across) + 0.5 + (dice() - 0.5) * loose) * step, dice() * Math.PI * 2, dice()]
    for (const dx of turns) for (const dy of turns) {
      g.save()
      g.translate(x + dx, y + dy)
      g.rotate(turn)
      draw(roll)
      g.restore()
    }
  }
}

export const star = (g: Pen, points: number, outer: number, inner: number) => {
  g.beginPath()
  for (let i = 0; i < points * 2; i++) {
    const [r, a] = [i % 2 ? inner : outer, (i / points) * Math.PI]
    g.lineTo(Math.sin(a) * r, Math.cos(a) * r)
  }
  g.closePath()
  g.fill()
}
