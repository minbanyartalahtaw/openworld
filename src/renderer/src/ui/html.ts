import type { Look } from '../../../shared/town'
import { faceOf, icons } from './icons'

export type Tone = 'go' | 'main' | 'info' | 'stop' | 'plain'

export const find = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!
export const pic = (name: string) => `<img src="${icons[name]}" alt="" draggable="false">`
export const face = (look: Look) => `<img src="${faceOf(look)}" alt="" draggable="false">`
/** Makes text safe to put inside HTML. Everything a person or an agent wrote must go through this. */
export const safe = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
export const button = (text: string, tone: Tone, attrs = '', icon = '') => `<button class="btn ${tone}" ${attrs}>${icon ? pic(icon) : ''}<span>${text}</span></button>`
export const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
export const tick = (text: string, done: boolean, attrs: string) => `<li><button class="tick" role="checkbox" aria-checked="${done}" ${attrs}><i></i><span>${text}</span></button></li>`
export const toneButtons = (tones: string[], now: string, attr: string) => `<div class="tones">${tones.map((t) => `<button style="background:${t}" aria-label="Color ${t}" aria-pressed="${t === now}" data-${attr}="${t}"></button>`).join('')}</div>`
