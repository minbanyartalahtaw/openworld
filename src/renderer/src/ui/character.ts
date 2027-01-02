import { heroes, isHero } from '../../../shared/shop'
import { type Hero, heroKinds } from '../../../shared/town'
import { buy, loadPurse, mayPlay, purse } from '../state/purse'
import { mine } from '../state/town'
import { pic } from './html'
import { heroOf, stageHero } from './icons'
import { roleOf } from './looks'
import type { Shell } from './shell'
import { countWallet, showWallet } from './wallet'

export const makeCharacter = ({ panel, state, open, attempt, tell }: Shell, play: (hero: Hero) => void, count: () => void) => {
  let seen: Hero = mine.hero
  let angle = 0
  const watch = new ResizeObserver(() => paint())

  const deal = () => {
    const { name } = roleOf(seen)
    if (seen === mine.hero) return `<button class="btn plain" data-play="${seen}" aria-label="${name} is in use" aria-disabled="true"><span>In use</span></button>`
    if (!isHero(seen) || mayPlay(seen)) return `<button class="btn main" data-play="${seen}" aria-label="Use ${name}"><span>Use</span></button>`
    const { price } = heroes[seen]
    return `<button class="btn go" data-pay="${seen}" aria-label="Buy ${name} for ${price} Burn" ${price > purse.burn ? 'disabled' : ''}><span>Buy</span>${pic('flame')}<span>${price}</span></button>`
  }
  const tag = (hero: Hero) => {
    if (hero === mine.hero) return '<i class="worth">In use</i>'
    return !isHero(hero) || mayPlay(hero) ? '<i class="worth">✓ Yours</i>' : `<i class="worth">${pic('flame')}${heroes[hero].price}</i>`
  }
  const box = (hero: Hero) => `<li><button data-hero="${hero}" aria-pressed="${hero === seen}"><img src="${heroOf(hero)}" alt="" draggable="false"><b>${roleOf(hero).name}</b>${tag(hero)}</button></li>`
  const boxes = () => heroKinds.map(box).join('')
  const facts = () => `<h3>${roleOf(seen).name}</h3><p>${roleOf(seen).carries}</p>${deal()}`
  const canvas = () => panel.querySelector<HTMLCanvasElement>('.podium canvas')
  const paint = () => {
    const at = canvas()
    if (!at) return watch.disconnect()
    stageHero(seen, angle, at)
    const degrees = Math.round((angle * 180) / Math.PI)
    at.setAttribute('aria-valuenow', String(((degrees % 360) + 360) % 360))
  }

  const renew = () => {
    count()
    if (state.showing !== 'character') return
    const at = document.activeElement instanceof HTMLElement ? document.activeElement.dataset : {}
    countWallet(panel)
    panel.querySelector('.cast')!.innerHTML = boxes()
    panel.querySelector('.podium .facts-of')!.innerHTML = facts()
    if (at.hero) panel.querySelector<HTMLElement>(`[data-hero="${at.hero}"]`)?.focus()
    else if (at.play ?? at.pay) panel.querySelector<HTMLElement>(':is([data-play], [data-pay]):enabled')?.focus()
  }
  const turnable = (at: HTMLCanvasElement) => {
    let from = 0
    at.addEventListener('pointerdown', (e) => {
      from = e.clientX
      at.setPointerCapture(e.pointerId)
    })
    at.addEventListener('pointermove', (e) => {
      if (!at.hasPointerCapture(e.pointerId)) return
      angle += (e.clientX - from) * 0.012
      from = e.clientX
      paint()
    })
    at.addEventListener('keydown', (e) => {
      const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
      if (!way) return
      e.preventDefault()
      e.stopPropagation()
      angle += way * (Math.PI / 12)
      paint()
    })
  }
  const show = () => {
    seen = mine.hero
    angle = 0
    open('character', 'Your character', pic('player'), `<div class="hall"><div class="podium"><canvas tabindex="0" role="slider" aria-label="Turn the character" aria-valuemin="0" aria-valuemax="359" aria-valuenow="0"></canvas><small>Drag to turn</small><div class="facts-of">${facts()}</div></div><ul class="cast">${boxes()}</ul></div>`)
    showWallet(panel)
    const at = canvas()!
    turnable(at)
    watch.disconnect()
    watch.observe(at)
    loadPurse().then(renew).catch((error: unknown) => console.error('No Burn', error))
  }
  const press = ({ play: wanted, pay, hero: looked }: DOMStringMap) => {
    const one = heroKinds.find((hero) => hero === looked)
    if (one) {
      seen = one
      angle = 0
      renew()
      paint()
      return true
    }
    const hero = heroKinds.find((kind) => kind === (wanted ?? pay))
    if (!hero) return false
    if (pay && isHero(hero)) {
      attempt(() => buy(hero), () => {
        renew()
        tell(`Bought: ${roleOf(hero).name}. Press Use to change into it.`)
      })
    } else if (hero !== mine.hero) {
      play(hero)
      panel.querySelector('header > img')!.outerHTML = pic('player')
      renew()
      tell(`You are the ${roleOf(hero).name} now.`)
    }
    return true
  }
  return { show, press, renew }
}
