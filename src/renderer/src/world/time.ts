import * as THREE from 'three'
import type { Time } from '../../../shared/town'

export const timeNames: Record<Time, string> = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', midnight: 'Midnight' }
export type Ground = 'town' | 'room'
export interface Pool { x: number; z: number; r: number; power: number }

interface Tone {
  sun: THREE.Color; power: number; way: THREE.Vector3; shade: number
  sky: THREE.Color; earth: THREE.Color; dome: number; fill: number
  rim: THREE.Color; glow: number; lamp: number
  cloud: number; mist: number; fog: THREE.Color
  dust: THREE.Color; motes: number; blink: number; grain: number; smoke: THREE.Color; back: THREE.Color; puff: number
}

const color = (hex: string) => new THREE.Color(hex)
const tones: Record<Time, Tone> = {
  morning: {
    sun: color('#ffd3a0'), power: 2.6, way: new THREE.Vector3(-25, 24, 14), shade: 0.86,
    sky: color('#e4e3ff'), earth: color('#c9b98a'), dome: 0.92, fill: 0.27,
    rim: color('#ffe2c0'), glow: 0.7, lamp: 0.1,
    cloud: 0.1, mist: 0.42, fog: color('#ffeede'),
    dust: color('#fff3c4'), motes: 0.75, blink: 0.25, grain: 0.13, smoke: color('#fff4ea'), back: color('#8fcbe8'), puff: 0.5
  },
  afternoon: {
    sun: color('#fff0cf'), power: 2.05, way: new THREE.Vector3(-14, 34, 22), shade: 0.72,
    sky: color('#d9f0ff'), earth: color('#c9a56a'), dome: 1.15, fill: 0.32,
    rim: color('#fff9ee'), glow: 0.55, lamp: 0,
    cloud: 0.17, mist: 0, fog: color('#ffffff'),
    dust: color('#ffffff'), motes: 0.4, blink: 0, grain: 0.12, smoke: color('#ffffff'), back: color('#7cc4ec'), puff: 0.5
  },
  evening: {
    sun: color('#ff8f52'), power: 2.75, way: new THREE.Vector3(30, 20, 5), shade: 0.8,
    sky: color('#b79be8'), earth: color('#b0684e'), dome: 0.82, fill: 0.17,
    rim: color('#ffb27a'), glow: 1.05, lamp: 0.85,
    cloud: 0.1, mist: 0.12, fog: color('#ffb18f'),
    dust: color('#ffc46b'), motes: 0.8, blink: 0.5, grain: 0.15, smoke: color('#f2c3b4'), back: color('#bd94dc'), puff: 0.45
  },
  midnight: {
    sun: color('#86a9ff'), power: 1.25, way: new THREE.Vector3(-22, 30, 8), shade: 0.85,
    sky: color('#5877e0'), earth: color('#26406e'), dome: 0.72, fill: 0.07,
    rim: color('#4f74d8'), glow: 1.25, lamp: 1.9,
    cloud: 0, mist: 0, fog: color('#38509c'),
    dust: color('#e6ff7a'), motes: 1, blink: 1, grain: 0.2, smoke: color('#6d80b8'), back: color('#43509a'), puff: 0
  }
}

const copy = (tone: Tone) => Object.fromEntries((Object.entries(tone) as [string, number | THREE.Color | THREE.Vector3][]).map(([key, v]) => [key, typeof v === 'number' ? v : v.clone()])) as unknown as Tone
const blend = (into: Tone, from: Tone, to: Tone, t: number) => {
  for (const key of Object.keys(to) as (keyof Tone)[]) {
    const [a, b] = [from[key], to[key]]
    if (typeof b === 'number') Object.assign(into, { [key]: (a as number) + (b - (a as number)) * t })
    else if (b instanceof THREE.Color) (into[key] as THREE.Color).lerpColors(a as THREE.Color, b, t)
    else (into[key] as THREE.Vector3).lerpVectors(a as THREE.Vector3, b, t)
  }
}

const drift = (() => {
  const size = 128
  const data = new Uint8Array(size * size)
  const spot = (x: number, y: number, n: number) => {
    const v = Math.sin((x % n) * 127.1 + (y % n) * 311.7 + n * 17.3) * 43758.5453
    return v - Math.floor(v)
  }
  const ease = (t: number) => t * t * (3 - 2 * t)
  const layer = (x: number, y: number, n: number) => {
    const [px, py] = [(x / size) * n, (y / size) * n]
    const [i, j] = [Math.floor(px), Math.floor(py)]
    const [u, v] = [ease(px - i), ease(py - j)]
    const top = spot(i, j, n) * (1 - u) + spot(i + 1, j, n) * u
    const low = spot(i, j + 1, n) * (1 - u) + spot(i + 1, j + 1, n) * u
    return top * (1 - v) + low * v
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) data[y * size + x] = 255 * (layer(x, y, 4) * 0.56 + layer(x, y, 8) * 0.29 + layer(x, y, 16) * 0.15)
  const map = new THREE.DataTexture(data, size, size, THREE.RedFormat)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearFilter
  map.needsUpdate = true
  return map
})()

const sheet = document.createElement('canvas')
sheet.width = 1024
sheet.height = 832
const pool = new THREE.CanvasTexture(sheet)
pool.generateMipmaps = false
pool.minFilter = THREE.LinearFilter

const air = {
  airRim: { value: tones.afternoon.rim.clone() },
  airPool: { value: pool as THREE.Texture },
  airPlace: { value: new THREE.Vector4(0, 0, 1, 1) },
  airLamp: { value: 0 },
  airNoise: { value: drift as THREE.Texture },
  airWind: { value: new THREE.Vector2() },
  airCloud: { value: 0 },
  airMist: { value: 0 },
  airFog: { value: new THREE.Color() }
}

export const airy = (shader: THREE.WebGLProgramParametersWithUniforms, rim = 0) => {
  Object.assign(shader.uniforms, air)
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAir;').replace('#include <project_vertex>', `#include <project_vertex>
    vec4 airSpot = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      airSpot = instanceMatrix * airSpot;
    #endif
    vAir = (modelMatrix * airSpot).xyz;`)
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
    varying vec3 vAir;
    uniform vec3 airRim, airFog;
    uniform sampler2D airPool, airNoise;
    uniform vec4 airPlace;
    uniform vec2 airWind;
    uniform float airLamp, airCloud, airMist;`).replace('#include <opaque_fragment>', `
    float airEdge = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
    outgoingLight += diffuseColor.rgb * airRim * airEdge * ${rim.toFixed(2)} * (0.6 + 0.4 * normal.y);
    if (airCloud > 0.0) outgoingLight *= 1.0 - airCloud * smoothstep(0.46, 0.68, texture2D(airNoise, vAir.xz * 0.012 + airWind).r);
    if (airLamp > 0.0) {
      vec2 airAt = (vAir.xz - airPlace.xy) / airPlace.zw;
      float airWarm = texture2D(airPool, vec2(airAt.x, 1.0 - airAt.y)).r;
      airWarm *= airWarm * smoothstep(5.5, 1.0, vAir.y) * (0.62 + 0.38 * dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
      outgoingLight += mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), 0.45) * vec3(1.0, 0.56, 0.24) * airWarm * airLamp;
    }
    if (airMist > 0.0 && vAir.y < 1.7) {
      float airVeil = airMist * smoothstep(1.7, -0.1, vAir.y) * smoothstep(0.44, 0.78, texture2D(airNoise, vAir.xz * 0.021 - airWind * 2.2).r);
      outgoingLight = mix(outgoingLight, airFog, airVeil);
    }
    #include <opaque_fragment>`)
}

export const paintPools = ([x0, z0, x1, z1]: number[], pools: Pool[]) => {
  const g = sheet.getContext('2d')!
  const [w, d] = [x1 - x0, z1 - z0]
  const [kx, kz] = [sheet.width / w, sheet.height / d]
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.globalCompositeOperation = 'source-over'
  g.fillStyle = '#000'
  g.fillRect(0, 0, sheet.width, sheet.height)
  g.globalCompositeOperation = 'lighter'
  for (const { x, z, r, power } of pools) {
    g.setTransform(kx * r, 0, 0, kz * r, (x - x0) * kx, (z - z0) * kz)
    const fade = g.createRadialGradient(0, 0, 0, 0, 0, 1)
    fade.addColorStop(0, `rgba(255,255,255,${power})`)
    fade.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = fade
    g.fillRect(-1, -1, 2, 2)
  }
  pool.needsUpdate = true
  air.airPlace.value.set(x0, z0, w, d)
}

export const daylight = <T>(glow: THREE.MeshStandardMaterial, work: () => T) => {
  const now = [air.airLamp.value, air.airCloud.value, air.airMist.value, glow.emissiveIntensity]
  const rim = air.airRim.value.clone()
  air.airRim.value.copy(tones.afternoon.rim)
  ;[air.airLamp.value, air.airCloud.value, air.airMist.value, glow.emissiveIntensity] = [0, 0, 0, tones.afternoon.glow]
  const got = work()
  ;[air.airLamp.value, air.airCloud.value, air.airMist.value, glow.emissiveIntensity] = now
  air.airRim.value.copy(rim)
  return got
}

const dots = (count: number, fill: (i: number) => { at: [number, number, number]; seed: number }, uniforms: Record<string, THREE.IUniform>, body: string, soft: string, add: boolean) => {
  const [pos, seeds] = [new Float32Array(count * 3), new Float32Array(count)]
  for (let i = 0; i < count; i++) {
    const { at, seed } = fill(i)
    pos.set(at, i * 3)
    seeds[i] = seed
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('seed', new THREE.BufferAttribute(seeds, 1))
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `attribute float seed;
      uniform float clock, high, amount, grain, blink;
      uniform vec3 middle;
      varying float vShow;
      void main() {
        vec3 at = position;
        float size = grain;
        vShow = amount;
        ${body}
        vec4 eye = modelViewMatrix * vec4(at, 1.0);
        gl_Position = projectionMatrix * eye;
        gl_PointSize = size * high * projectionMatrix[1][1] / -eye.z;
      }`,
    fragmentShader: `uniform vec3 tone;
      varying float vShow;
      void main() {
        float far = length(gl_PointCoord * 2.0 - 1.0);
        float show = vShow * (${soft});
        if (show < 0.004) discard;
        gl_FragColor = vec4(tone, show);
        #include <colorspace_fragment>
      }`
  }))
  points.frustumCulled = false
  points.renderOrder = 3
  return points
}

const wide = 60
const still = matchMedia('(prefers-reduced-motion: reduce)')
const calm = () => still.matches

export class Sky {
  /** True while the light fades from one time of day to the next. */
  get turning() { return this.t < 1 }
  root = new THREE.Group()
  mode: Time = 'afternoon'
  back = new THREE.Color()
  onTurn: () => void = () => {}
  private ground: Ground | null = null
  private now = copy(tones.afternoon)
  private from = copy(tones.afternoon)
  private to = tones.afternoon
  private t = 1
  private turned = true
  private clock = { value: 0 }
  private high = { value: 1 }
  private middle = { value: new THREE.Vector3() }
  private motes = { tone: { value: new THREE.Color() }, amount: { value: 0 }, grain: { value: 0.1 }, blink: { value: 0 } }
  private smoke = { tone: { value: new THREE.Color() }, amount: { value: 0.5 }, grain: { value: 0.5 } }
  private halo = { tone: { value: new THREE.Color('#ffb04a') }, amount: { value: 0 }, grain: { value: 2.6 } }
  private specks: THREE.Points
  private extra: THREE.Points[] = []

  constructor(private world: THREE.Scene, private sun: THREE.DirectionalLight, private dome: THREE.HemisphereLight, private glow: THREE.MeshStandardMaterial) {
    const { clock, high, middle } = this
    this.specks = dots(170, () => ({ at: [Math.random() * wide, 0.35 + Math.random() * 3.4, Math.random() * wide], seed: Math.random() }), { ...this.motes, clock, high, middle }, `
      float t = clock * (0.35 + seed * 0.4);
      at.x += sin(t + seed * 40.0) * 1.6 + clock * 0.22;
      at.z += cos(t * 0.8 + seed * 70.0) * 1.6 + clock * 0.1;
      at.y += sin(t * 1.3 + seed * 90.0) * 0.45;
      at.xz = mod(at.xz - middle.xz, ${wide.toFixed(1)}) - ${(wide / 2).toFixed(1)} + middle.xz;
      float beat = 0.5 + 0.5 * sin(clock * (0.9 + seed) + seed * 60.0);
      vShow *= mix(1.0, beat * beat, blink);
      size *= 0.7 + seed * 0.6;`, 'smoothstep(1.0, 0.0, far) * 0.55 + smoothstep(0.42, 0.22, far)', false)
    this.root.add(this.specks)
  }

  furnish(lamps: [number, number, number][], stacks: [number, number, number][]) {
    for (const old of this.extra) {
      old.geometry.dispose()
      ;(old.material as THREE.Material).dispose()
      old.removeFromParent()
    }
    const { clock, high, middle } = this
    const puffs = 9
    this.extra = [
      dots(lamps.length, (i) => ({ at: lamps[i], seed: (i * 0.37) % 1 }), { ...this.halo, clock, high, middle }, 'vShow *= 0.92 + 0.08 * sin(clock * 1.7 + seed * 40.0);', 'pow(max(0.0, 1.0 - far), 2.2)', true),
      dots(stacks.length * puffs, (i) => ({ at: stacks[Math.floor(i / puffs)], seed: (i % puffs) / puffs + Math.floor(i / puffs) * 0.031 }), { ...this.smoke, clock, high, middle }, `
        float age = fract(clock * 0.085 + seed);
        at += vec3(age * 1.5 + sin(age * 7.0 + seed * 30.0) * 0.16, age * 3.1, -age * 0.5);
        size *= 0.55 + age * 1.9;
        vShow *= smoothstep(0.0, 0.14, age) * smoothstep(1.0, 0.35, age);`, 'smoothstep(1.0, 0.25, far)', false)
    ]
    this.root.add(...this.extra)
  }

  aim(mode: Time, ground: Ground) {
    if (mode === this.mode && ground === this.ground) return
    const jump = ground !== this.ground || calm()
    Object.assign(this, { mode, ground, to: tones[mode], from: copy(this.now), t: jump ? 1 : 0, turned: jump })
    if (jump) blend(this.now, this.to, this.to, 1)
    this.apply()
    if (jump && calm()) this.onTurn()
  }

  way(done = false) {
    return this.ground === 'room' ? new THREE.Vector3(16, 34, 22) : (done ? this.to : this.now).way.clone().setLength(42.9)
  }

  tick(dt: number, focus: THREE.Vector3, zoom: number, high: number) {
    if (this.t < 1) {
      this.t = Math.min(1, this.t + dt / 2.6)
      const { t } = this
      blend(this.now, this.from, this.to, t * t * (3 - 2 * t))
      this.now.shade = t < 0.5 ? this.from.shade * (1 - t * 2) : this.to.shade * (t * 2 - 1)
      if (t >= 0.5 && !this.turned) {
        this.turned = true
        this.onTurn()
      }
      this.apply()
    }
    if (!calm()) {
      this.clock.value += dt
      air.airWind.value.set((this.clock.value * 0.0045) % 1000, (this.clock.value * 0.0021) % 1000)
    }
    this.high.value = high / 2
    this.middle.value.copy(focus)
    this.specks.visible = this.ground === 'town' && zoom < 2.4
    this.motes.amount.value = this.now.motes * Math.min(1, Math.max(0, 2.4 - zoom))
  }

  private apply() {
    const { now, sun, dome, world, glow } = this
    const room = this.ground === 'room'
    sun.color.copy(now.sun)
    sun.intensity = now.power
    sun.shadow.intensity = now.shade
    dome.color.copy(now.sky)
    dome.groundColor.copy(now.earth)
    dome.intensity = now.dome
    world.environmentIntensity = now.fill
    glow.emissiveIntensity = now.glow
    air.airRim.value.copy(now.rim)
    air.airLamp.value = now.lamp
    air.airCloud.value = this.ground === 'town' ? now.cloud : 0
    air.airMist.value = this.ground === 'town' ? now.mist : 0
    air.airFog.value.copy(now.fog)
    this.back.copy(now.back)
    this.motes.tone.value.copy(now.dust)
    this.motes.blink.value = now.blink
    this.motes.grain.value = now.grain
    this.smoke.tone.value.copy(now.smoke)
    this.smoke.amount.value = now.puff
    this.halo.amount.value = Math.min(1, now.lamp * (room ? 0.35 : 0.55))
  }
}
