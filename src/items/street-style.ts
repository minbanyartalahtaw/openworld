import { type Pen, type StreetStyles, daub, palette as c, pick, slab, slabs, spread, star } from '../renderer/src/world/style/village/kit'

const stone = (g: Pen, roll: number) => {
  const [r, flat] = [80 + roll * 16, 0.8 + roll * 0.16]
  for (const [tone, down, size] of [['#5f9a2c', 9, 1.07], ['#aaa6ad', 0, 1], [pick(['#d6d2ce', '#cbc7c8', '#e0dcd5'], roll), -6, 0.9]] as const) {
    g.fillStyle = tone
    g.beginPath()
    g.ellipse(0, down, r * size, r * flat * size, 0, 0, 7)
    g.fill()
  }
}

const leaf = (g: Pen, roll: number) => {
  const long = 34 + roll * 20
  g.fillStyle = pick(['#e8692c', '#f2a52e', '#c9432f', '#ffc845', '#a8542a'], roll)
  g.beginPath()
  g.moveTo(-long, 0)
  g.quadraticCurveTo(0, -long * 0.95, long, 0)
  g.quadraticCurveTo(0, long * 0.95, -long, 0)
  g.fill()
  g.strokeStyle = 'rgba(90,40,20,.45)'
  g.lineWidth = 4
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(-long * 1.35, 0)
  g.lineTo(long * 0.7, 0)
  g.stroke()
}

const petal = (g: Pen, roll: number) => {
  if (roll < 0.25) {
    for (let i = 0; i < 5; i++) {
      g.fillStyle = '#ff9fc0'
      g.beginPath()
      g.arc(Math.sin(i * 1.2566) * 21, Math.cos(i * 1.2566) * 21, 17, 0, 7)
      g.fill()
    }
    g.fillStyle = '#ffd23d'
    g.beginPath()
    g.arc(0, 0, 12, 0, 7)
    g.fill()
    return
  }
  g.fillStyle = pick(['#ffb3cc', '#ff8fb5', '#ffc9da'], roll)
  g.beginPath()
  g.ellipse(0, 0, 22, 13, 0, 0, 7)
  g.fill()
}

const herring = (g: Pen, dice: () => number) => {
  const tones = Array.from({ length: 64 }, () => pick(['#e39a6c', '#d98a5c', '#eba97c', '#cf7d52'], dice()))
  for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) {
    const step = (x - y + 8) % 4
    const tone = tones[((y + 8) % 8) * 8 + ((x + 8) % 8)]
    if (step === 0) slab(g, x * 128, y * 128, 256, 128, 6, 12, tone)
    if (step === 3) slab(g, x * 128, y * 128, 128, 256, 6, 12, tone)
  }
}

const scales = (g: Pen, dice: () => number) => {
  const tones = Array.from({ length: 128 }, () => pick(['#3fa9dc', '#2f93cc', '#5cc0e6', '#7fd6ea', '#3784c4'], dice()))
  for (let y = 18; y >= -2; y--) for (let x = -1; x < 9; x++) {
    const [px, py] = [x * 128 + (y & 1) * 64, y * 64]
    for (const [tone, r] of [['#e9f8fb', 72], [tones[((y + 16) % 16) * 8 + ((x + 8) % 8)], 63]] as const) {
      g.fillStyle = tone
      g.beginPath()
      g.arc(px, py, r, 0, 7)
      g.fill()
    }
  }
}

const stripes = (g: Pen) => {
  for (let i = -4; i < 4; i++) for (const [tone, from, wide] of [['#ff7fa6', 0, 128], ['rgba(255,255,255,.3)', 18, 22]] as const) {
    const x = i * 256 + from
    g.fillStyle = tone
    g.beginPath()
    g.moveTo(x, 0)
    g.lineTo(x + wide, 0)
    g.lineTo(x + wide + 1024, 1024)
    g.lineTo(x + 1024, 1024)
    g.fill()
  }
}

const rainbow = ['#ff6b6b', '#ff9f45', '#ffd93d', '#8fd957', '#43c6a4', '#4aa8f0', '#7c7cf0', '#c47cf0']

export const streetStyles: StreetStyles = {
  stepping: { base: c.grass, curb: false, draw: (g, dice) => spread(g, dice, 4, (roll) => stone(g, roll), 0.12) },
  leaves: { base: '#b98a55', curb: false, draw: (g, dice) => {
    daub(g, dice, 120, ['rgba(222,176,118,.5)', 'rgba(150,100,55,.3)'], 14, 60)
    spread(g, dice, 9, (roll) => leaf(g, roll))
  } },
  petals: { base: '#d8c6b4', curb: true, draw: (g, dice) => {
    slabs(g, dice, 4, 6, 5, 22, ['#fbf1e2', '#f6e9d7', '#fff7ea'])
    spread(g, dice, 9, (roll) => petal(g, roll))
  } },
  herringbone: { base: '#a8623f', curb: true, draw: herring },
  checker: { base: '#8d8795', curb: true, draw: (g) => {
    for (let i = 0; i < 16; i++) slab(g, (i % 4) * 256, Math.floor(i / 4) * 256, 256, 256, 4, 14, (i + Math.floor(i / 4)) % 2 ? '#4d4860' : '#fff3da')
  } },
  candy: { base: '#fff6f8', curb: true, draw: stripes },
  ocean: { base: '#e9f8fb', curb: true, draw: scales },
  rainbow: { base: '#fff6e2', curb: true, draw: (g) => {
    rainbow.forEach((tone, y) => {
      for (let x = -1; x < 4; x++) slab(g, x * 256 + (y % 2) * 128, y * 128, 256, 128, 5, 24, tone)
    })
  } },
  starry: { base: '#2c2f72', curb: true, draw: (g, dice) => {
    daub(g, dice, 70, ['rgba(92,78,180,.35)', 'rgba(38,40,110,.5)', 'rgba(70,110,200,.25)'], 40, 130)
    spread(g, dice, 8, (roll) => {
      g.fillStyle = roll < 0.4 ? '#ffd95a' : '#dfe6ff'
      if (roll < 0.4) star(g, 5, 34 + roll * 40, 16 + roll * 18)
      else star(g, 4, 10 + roll * 14, 4)
    })
  } },
  golden: { base: '#b9791a', curb: true, draw: (g, dice) => {
    slabs(g, dice, 6, 10, 5, 18, ['#ffd23d', '#ffc52a', '#ffdf6b', '#f7b51e'])
    spread(g, dice, 5, (roll) => {
      g.fillStyle = '#fffbe0'
      star(g, 4, 18 + roll * 24, 6)
    })
  } }
}
