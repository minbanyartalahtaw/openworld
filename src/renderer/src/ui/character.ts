import { heroes, isHero } from '../../../shared/shop'
import { type Hero, heroKinds } from '../../../shared/town'
import { buy, loadPurse, mayPlay, purse } from '../state/purse'
import { mine } from '../state/town'
import { pic } from './html'
import { heroOf } from './icons'
import { roleOf } from './looks'
import type { Shell } from './shell'
import { countWallet, showWallet } from './wallet'

export const makeCharacter = ({ panel, state, open, attempt, tell }: Shell, play: (hero: Hero) => void, count: () => void) => {
  const deal = (hero: Hero) => {
    const { name } = roleOf(hero)
    if (hero === mine.hero) return `<button class="btn plain" data-play="${hero}" aria-label="${name} is in use" aria-disabled="true"><span>In use</span></button>`
    if (!isHero(hero) || mayPlay(hero)) return `<button class="btn main" data-play="${hero}" aria-label="Use ${name}"><span>Use</span></button>`
    const { price } = heroes[hero]
    const short = price - purse.burn
    return `<button class="btn go" data-pay="${hero}" aria-label="Buy ${name} for ${price} Burn" ${short > 0 ? 'disabled' : ''}><span>Buy</span>${pic('flame')}<span>${price}</span></button>${short > 0 ? `<small>${short} more to go</small>` : ''}`
  }
  const box = (hero: Hero) => `<li class="${hero === mine.hero ? 'on' : ''}"><img src="${heroOf(hero)}" alt="" draggable="false"><b>${roleOf(hero).name}</b>${deal(hero)}</li>`
  const boxes = () => heroKinds.map(box).join('')

  const renew = () => {
    count()
    if (state.showing !== 'character') return
    const at = document.activeElement instanceof HTMLElement ? document.activeElement.dataset : {}
    const hero = at.play ?? at.pay
    countWallet(panel)
    panel.querySelector('.cast')!.innerHTML = boxes()
    if (hero) panel.querySelector<HTMLElement>(`:is([data-play="${hero}"], [data-pay="${hero}"]):enabled`)?.focus()
  }
  const show = () => {
    open('character', 'Your character', pic('player'), `<p>This is you in the town. Buy a character once and change whenever you like.</p><ul class="goods cast">${boxes()}</ul>`)
    showWallet(panel)
    loadPurse().then(renew).catch((error: unknown) => console.error('No Burn', error))
  }
  const press = ({ play: wanted, pay }: DOMStringMap) => {
    const hero = heroKinds.find((one) => one === (wanted ?? pay))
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
