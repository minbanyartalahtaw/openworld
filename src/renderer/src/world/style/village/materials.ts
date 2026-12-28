import * as THREE from 'three'
import { airy } from '../../time'
import type { Stuff } from '../types'

const size = 256
const dice = (() => {
  let s = 11
  return () => (s = (s * 16807) % 2147483647) / 2147483647
})()

const painted = (draw: (g: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  g.fillStyle = '#f4f4f4'
  g.fillRect(0, 0, size, size)
  g.lineCap = 'round'
  const wrapped = (paint: () => void) => {
    for (const x of [-size, 0, size]) for (const y of [-size, 0, size]) {
      g.save()
      g.translate(x, y)
      paint()
      g.restore()
    }
  }
  Object.assign(g, { wrapped })
  draw(g)
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

const dabs = (g: CanvasRenderingContext2D, count: number, tones: string[], long: [number, number], thick: [number, number], angle: () => number) => {
  for (let i = 0; i < count; i++) {
    const [x, y, a] = [dice() * size, dice() * size, angle()]
    const l = long[0] + dice() * (long[1] - long[0])
    const w = thick[0] + dice() * (thick[1] - thick[0])
    const tone = tones[Math.floor(dice() * tones.length)]
    ;(g as unknown as { wrapped: (paint: () => void) => void }).wrapped(() => {
      g.strokeStyle = tone
      g.lineWidth = w
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
      g.stroke()
    })
  }
}

const soft = (dark: number, light: number) => [`rgba(70,40,60,${dark})`, `rgba(255,255,255,${light})`]

const recipe = new Map<THREE.Material, [THREE.MeshStandardMaterialParameters, number]>()

const shade = (options: THREE.MeshStandardMaterialParameters, rim = 0.28, tone?: string) => {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, ...options })
  recipe.set(material, [options, rim])
  if (tone) material.defines = { ...material.defines, TEAM: '' }
  material.onBeforeCompile = (shader) => {
    if (tone) shader.uniforms.teamTone = { value: new THREE.Color(tone) }
    shader.vertexShader = shader.vertexShader.replace('#include <color_pars_vertex>', `#include <color_pars_vertex>
      #if defined( USE_INSTANCING_COLOR ) || defined( TEAM )
        attribute float team;
      #endif
      #ifdef TEAM
        uniform vec3 teamTone;
      #endif`).replace('#include <color_vertex>', `#include <color_vertex>
      #ifdef USE_INSTANCING_COLOR
        vColor.rgb = color.rgb + instanceColor.rgb * team;
      #elif defined( TEAM )
        vColor.rgb = color.rgb + teamTone * team;
      #endif`)
    airy(shader, rim)
  }
  material.customProgramCacheKey = () => `rim${rim}`
  return material
}

export const stuff: Record<Stuff, THREE.MeshStandardMaterial> = {
  wood: shade({ roughness: 0.72, map: painted((g) => {
    dabs(g, 60, soft(0.13, 0.28), [60, 200], [2, 7], () => (dice() - 0.5) * 0.06)
    dabs(g, 8, ['rgba(70,30,20,.3)'], [8, 26], [4, 7], () => 0)
  }) }),
  stone: shade({ roughness: 0.88, map: painted((g) => {
    dabs(g, 40, soft(0.09, 0.35), [10, 50], [10, 34], () => dice() * 6.3)
    dabs(g, 16, ['rgba(60,50,80,.22)'], [6, 24], [2, 4], () => dice() * 6.3)
  }) }),
  plaster: shade({ roughness: 0.95, map: painted((g) => dabs(g, 60, soft(0.05, 0.4), [30, 90], [8, 26], () => 0.5 + dice() * 0.6)) }),
  roof: shade({ roughness: 0.5, map: painted((g) => {
    dabs(g, 40, soft(0.08, 0.22), [20, 70], [6, 18], () => 1.57 + (dice() - 0.5) * 0.3)
    dabs(g, 10, ['rgba(255,255,255,.4)'], [8, 20], [3, 5], () => dice() * 6.3)
  }) }),
  straw: shade({ roughness: 0.9, map: painted((g) => dabs(g, 220, ['rgba(120,60,10,.28)', 'rgba(255,255,255,.45)'], [30, 90], [2, 5], () => (dice() - 0.5) * 0.3)) }),
  leaf: shade({ roughness: 0.8, map: painted((g) => dabs(g, 90, ['rgba(20,90,50,.14)', 'rgba(255,255,170,.4)'], [6, 18], [8, 16], () => dice() * 6.3)) }, 0.5),
  cloth: shade({ roughness: 0.86, map: painted((g) => dabs(g, 80, soft(0.05, 0.2), [20, 60], [3, 8], () => 0.8)) }, 0.4),
  skin: shade({ roughness: 0.55 }, 0.45),
  metal: shade({ roughness: 0.3, metalness: 0.55 }, 0.6),
  glow: shade({ roughness: 0.6, emissive: '#ffb83d', emissiveIntensity: 0.55 }, 0)
}

const dyes = new Map<string, THREE.MeshStandardMaterial>()
export const dyed = (kind: Stuff, color: string) => {
  const key = kind + color
  if (!dyes.has(key)) {
    const [options, rim] = recipe.get(stuff[kind])!
    dyes.set(key, shade(options, rim, color))
  }
  return dyes.get(key)!
}
