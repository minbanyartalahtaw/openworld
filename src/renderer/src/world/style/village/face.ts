import { type Put, type Sculpt, type V2, type V3, blob, mix, patch, tube } from '../shapes'

export type Mouth = 'smile' | 'grin' | 'smirk'

const [wide, high, deep] = [0.5, 0.45, 0.44]
const power = 2.5
/** How far the face reaches forward at a spot, so nothing on it floats in the air. */
export const faceAt = (x: number, y: number) => deep * Math.max(0, 1 - Math.abs(x / wide) ** power - Math.abs(y / high) ** power) ** (1 / power)
const facing = (x: number, y: number) => {
  const slope = (v: number, size: number) => (Math.sign(v) * Math.abs(v / size) ** (power - 1)) / size
  const n = [slope(x, wide), slope(y, high), slope(faceAt(x, y), deep)]
  const long = Math.hypot(...n)
  return n.map((v) => v / long) as V3
}
/** Puts a part flat on the face, `out` in front of the skin. */
export const onFace = (x: number, y: number, out = 0, roll = 0): Put => {
  const n = facing(x, y)
  return { p: [x + n[0] * out, y + n[1] * out, faceAt(x, y) + n[2] * out], r: [Math.atan2(-n[1], n[2]), Math.asin(n[0]), roll] }
}
const line = (points: V2[], r: number, out = 0.002) => tube(points.map(([x, y]): V3 => [x, y, faceAt(x, y) + out]), r, r, 10, 18)
const skinOf = (key: string, half: number, top: (u: number) => number, low: (u: number) => number, out: number) => patch(key, half, top, low, (x, y) => faceAt(x, y) + out, facing)

const inner = '#6e231f'
const lips: Record<Mouth, (s: Sculpt, tone: string) => void> = {
  smile: (s, tone) => {
    s.add('skin', tone, line([[-0.125, -0.19], [-0.08, -0.236], [0, -0.258], [0.08, -0.236], [0.125, -0.19]], 0.015))
    for (const k of [-1, 1]) s.add('skin', tone, blob(0.045, 0.034, 0.03, 2, 10), onFace(k * 0.127, -0.188, 0.002, k * 0.5))
  },
  grin: (s) => {
    const top = (u: number) => -0.196 + 0.026 * u * u
    const low = (u: number) => top(u) - 0.135 * Math.sqrt(Math.max(0, 1 - u * u))
    const row = (u: number) => top(u) - 0.046 * Math.sqrt(Math.max(0, 1 - u * u))
    const rim = (edge: (u: number) => number) => Array.from({ length: 9 }, (_, i): V2 => [Math.sin(((i - 4) / 8) * Math.PI) * 0.14, edge(Math.sin(((i - 4) / 8) * Math.PI))])
    s.add('skin', inner, skinOf('mouth', 0.14, top, low, 0.005))
    s.add('skin', '#ff8a80', skinOf('tongue', 0.085, (u) => -0.272 + 0.016 * Math.abs(u) - 0.014 * u * u, (u) => -0.322 + 0.046 * u * u, 0.009))
    s.add('skin', '#ffffff', skinOf('teeth', 0.126, (u) => top(u * 0.9), (u) => row(u * 0.9), 0.012))
    s.add('skin', inner, line(rim(top), 0.009, 0.006))
    s.add('skin', inner, line(rim(low), 0.009, 0.006))
  },
  smirk: (s) => {
    const top = (u: number) => -0.222 + 0.036 * u + 0.02 * u * u
    const low = (u: number) => top(u) - 0.062 * Math.sqrt(Math.max(0, 1 - u * u)) * (1 + 0.5 * u)
    const rim = (edge: (u: number) => number) => Array.from({ length: 9 }, (_, i): V2 => [Math.sin(((i - 4) / 8) * Math.PI) * 0.135, edge(Math.sin(((i - 4) / 8) * Math.PI))])
    s.add('skin', '#ffffff', skinOf('smirk', 0.135, top, low, 0.005))
    s.add('metal', '#ffc93a', skinOf('gold tooth', 0.021, (u) => top((u * 0.021 + 0.055) / 0.135), (u) => low((u * 0.021 + 0.055) / 0.135), 0.009), { p: [0.055, 0, faceAt(0.055, -0.22) - faceAt(0, -0.22)] })
    s.add('skin', inner, line(rim(top), 0.009, 0.006))
    s.add('skin', inner, line(rim(low), 0.009, 0.006))
  }
}

export const drawMouth = (s: Sculpt, skin: string, mouth: Mouth = 'smile') => lips[mouth](s, mix(skin, inner, 0.82))
export const drawCheeks = (s: Sculpt, skin: string) => {
  for (const k of [-1, 1]) s.add('skin', mix(skin, '#ff6a5e', 0.32), blob(0.17, 0.1, 0.035), onFace(k * 0.31, -0.135))
}
export const drawBrows = (s: Sculpt, tone: string, y = 0.2, tilt = -0.12) => {
  for (const k of [-1, 1]) s.add('cloth', tone, blob(0.25, 0.075, 0.07, 2.4, 12), onFace(k * 0.2, y, 0.008, k * tilt))
}
/** The eyes blink by themselves, so they are drawn around their own middle. A main character has colored eyes with lashes. */
export const drawEyes = (s: Sculpt, [x0, y0, z0]: V3, iris?: string) => s.within({ p: [-x0, -y0, -z0] }, () => {
  for (const k of [-1, 1]) s.within(onFace(k * 0.2, y0), () => {
    s.add('skin', '#ffffff', blob(0.22, 0.27, 0.09))
    if (!iris) {
      s.add('skin', '#33201c', blob(0.12, 0.17, 0.04), { p: [-k * 0.02, -0.005, 0.032] })
      s.add('skin', '#ffffff', blob(0.045, 0.055, 0.02, 2, 8), { p: [-k * 0.02 + 0.028, 0.045, 0.05] })
      return
    }
    s.add('skin', mix(iris, '#1c1420', 0.55), blob(0.148, 0.19, 0.034, 2, 18), { p: [-k * 0.02, -0.005, 0.032] })
    s.add('skin', iris, blob(0.124, 0.164, 0.034, 2, 18), { p: [-k * 0.02, -0.008, 0.036] })
    s.add('skin', mix(iris, '#ffffff', 0.35), blob(0.08, 0.055, 0.02, 2, 12), { p: [-k * 0.02, -0.055, 0.045] })
    s.add('skin', '#21161a', blob(0.074, 0.104, 0.03, 2, 14), { p: [-k * 0.02, 0, 0.043] })
    s.add('skin', '#ffffff', blob(0.05, 0.06, 0.02, 2, 10), { p: [-k * 0.02 + 0.03, 0.045, 0.056] })
    s.add('skin', '#ffffff', blob(0.024, 0.028, 0.014, 2, 8), { p: [-k * 0.02 - 0.03, -0.042, 0.055] })
    s.add('skin', '#33201c', tube([[-k * 0.1, 0.066, 0.016], [-k * 0.055, 0.12, 0.02], [0, 0.137, 0.02], [k * 0.06, 0.12, 0.018], [k * 0.104, 0.062, 0.014]], 0.014, 0.012, 8, 16))
  })
})
