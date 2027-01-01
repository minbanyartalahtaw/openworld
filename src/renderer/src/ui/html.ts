import type { Look } from '../../../shared/town'
import { photoOf } from '../state/photos'
import { faceOf, icons } from './icons'
import { safe } from './safe'

export { safe }
export type Tone = 'go' | 'main' | 'info' | 'stop' | 'plain'

export const find = <T extends HTMLElement>(q: string) => document.querySelector<T>(q)!
export const pic = (name: string) => `<img src="${icons[name]}" alt="" draggable="false">`
/** What an agent looks like in town, also when it has a photo. */
export const figurine = (look: Look) => `<img src="${faceOf(look)}" alt="" draggable="false">`
/** The photo of an agent, or its look in town. */
export const face = (look: Look) => {
  const photo = photoOf(look.id)
  return photo ? `<img class="photo" src="${photo}" alt="" draggable="false">` : figurine(look)
}
/** Lets a long name such as `my_long_file.txt` go to the next line after `_`, `-` or `.`. Give it safe text. */
export const bend = (text: string) => text.replace(/[_.-](?=[^\s_.-])/g, '$&<wbr>')
export const button = (text: string, tone: Tone, attrs = '', icon = '') => `<button class="btn ${tone}" ${attrs}>${icon ? pic(icon) : ''}<span>${text}</span></button>`
export const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
export const tick = (text: string, done: boolean, attrs: string) => `<li><button class="tick" role="checkbox" aria-checked="${done}" ${attrs}><i></i><span>${text}</span></button></li>`
const toneNames: Record<string, string> = {
  '#f0503f': 'Red', '#ffb21e': 'Yellow', '#20b978': 'Green', '#2f9df4': 'Blue', '#9b5cf0': 'Purple', '#ff7fb6': 'Pink',
  '#22b8c4': 'Turquoise', '#8a5cd8': 'Violet', '#e8792b': 'Orange', '#7ba82a': 'Olive', '#3f6fe0': 'Royal blue'
}
export const toneName = (tone: string) => toneNames[tone] ?? tone
export const toneButtons = (tones: string[], now: string, attr: string) => `<div class="tones">${tones.map((t) => `<button type="button" style="background:${t}" title="${toneName(t)}" aria-label="${toneName(t)}" aria-pressed="${t === now}" data-${attr}="${t}"></button>`).join('')}</div>`
export const switchRow = (text: string, on: boolean, attrs: string) => `<li><span>${text}</span><button class="switch" role="switch" aria-checked="${on}" aria-label="${text}" ${attrs}></button></li>`
/** A small round button that says more while the mouse or the keyboard is on it. */
export const why = (id: string, title: string, text: string) => `<button type="button" class="why" aria-label="${title}" aria-describedby="tip-${id}">!<small class="tip" id="tip-${id}" role="tooltip"><strong>${title}</strong>${text}</small></button>`
export const topic = (name: string, more: string) => `<div class="topic"><h3>${name}</h3>${more}</div>`
export const pageEnd = (drop: string, next: string) => `<div class="ask end">${button('Delete', 'stop', drop)}${next}</div>`
/** Says under a field why it is not saved. An empty `why` takes that away. */
export const flaw = (field: HTMLElement, why: string) => {
  const id = `${field.id}-flaw`
  const old = document.getElementById(id)
  field.setAttribute('aria-invalid', String(Boolean(why)))
  if (!why) old?.remove()
  else if (old) old.textContent = why
  else field.insertAdjacentHTML('afterend', `<p class="wrong" id="${id}" role="alert">${safe(why)}</p>`)
}
export const none = (text: string) => `<li class="none">${text}</li>`
export const bare = (icon: string, title: string, text: string, act: string) => `<div class="bare">${icon}<h3>${title}</h3><p>${text}</p><div class="ask">${act}</div></div>`
