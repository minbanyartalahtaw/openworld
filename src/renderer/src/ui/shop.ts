import { type ChannelStyle, type Good, type Priced, burnRules, firstStyle, goodOf, isFree, isPriced, offers, pricedNames, sceneryNames, spotOf, styleNames } from '../../../shared/shop'
import { type Decor, type Look, decorNames } from '../../../shared/town'
import { buy, loadPurse, mayPlace, purse } from '../state/purse'
import { residents } from '../state/town'
import { decors } from '../world/plan'
import { bare, find, pic, safe, why } from './html'
import { gardenOf, houseOf, icons, itemOf, meetingOf } from './icons'
import type { Shell } from './shell'

const aisles = { house: 'House design', decor: 'Decorations', channel: 'Channel style' }
type Aisle = keyof typeof aisles
const aisleNames = Object.keys(aisles) as Aisle[]

const model: Look = { id: '', kind: 'coordinator', name: '', color: '#f0503f', trait: '' }

export const makeShop = ({ panel, state, open, attempt, tell }: Shell, place: (item: Decor) => void) => {
  let tried: Priced = pricedNames[0]
  let viewed: Decor = sceneryNames[0]
  let met: ChannelStyle = styleNames.find((item) => !isFree(item)) ?? firstStyle
  let guest = ''
  let aisle: Aisle = 'house'

  const host = () => residents.find((r) => r.id === guest) ?? residents[0]
  const photo = (src: string) => `<img src="${src}" alt="" draggable="false">`
  const scene = (...views: [string, string][]) => `<div class="scene">${views.map(([src, text]) => `<figure>${photo(src)}<figcaption>${text}</figcaption></figure>`).join('')}</div>`
  const itemPic = (item: Priced) => photo(itemOf({ ...(host() ?? model), beside: item }))
  const wallet = () => `${pic('flame')}<b>${purse.burn} Burn</b>${why('burn', 'How to get Burn', `Just talk to your agents. The more you talk, the more Burn you earn. Each finished answer brings ${burnRules.answer}.`)}`
  const look = (item: string, name: string, image: string, on: boolean) => `<button class="try" data-try="${item}" aria-pressed="${on}" aria-label="Look at ${name}">${image}<b>${name}</b></button>`
  const card = (item: Good, image: string, on: boolean) => {
    const { name, price } = offers[item]
    const short = price - purse.burn
    return `<li>${look(item, name, image, on)}${purse.owned.includes(item) ? '<p class="own">Yours</p>' : `<button class="btn go" data-buy="${item}" aria-label="Buy ${name} for ${price} Burn" ${short > 0 ? 'disabled' : ''}>${pic('flame')}<span>${price}</span></button>${short > 0 ? `<small>${short} more to go</small>` : ''}`}</li>`
  }

  const houseStand = () => {
    const seen = { ...(host() ?? model), beside: tried }
    const deal = purse.owned.includes(tried) ? `<div class="deal"><p>This is yours. Put it beside a house, or anywhere in town.</p><button class="btn go" data-place="${spotOf(tried)}"><span>Place in town</span></button></div>` : ''
    return `${scene([itemOf(seen), offers[tried].name], [houseOf(seen), host() ? `Beside the house of ${safe(host().name)}` : 'Beside a house'])}${deal}<h3>Beside the house</h3><ul class="goods">${pricedNames.map((item) => card(item, itemPic(item), item === tried)).join('')}</ul><p class="after">Buy a thing once and use it as often as you want: anywhere in town with Layout.</p>`
  }
  const decorStand = () => {
    const mine = decorNames.filter(mayPlace)
    const left = sceneryNames.filter((item) => !mayPlace(item))
    const deal = mayPlace(viewed) ? `<p>This is yours. Place it as often as you want.</p><button class="btn go" data-place="${viewed}"><span>Place in town</span></button>` : `<p>Buy it once for <b>${offers[goodOf(viewed)!].price} Burn</b>, then place it as often as you want.</p>`
    return `${scene([icons[viewed], decors[viewed]], [gardenOf(viewed), 'In your town'])}<div class="deal">${deal}</div>
      <h3>What you have <small>${mine.length}</small></h3><ul class="goods mine">${mine.map((item) => `<li>${look(item, decors[item], pic(item), item === viewed)}</li>`).join('')}</ul>
      <h3>Buy with Burn <small>${left.length}</small></h3>${left.length ? `<ul class="goods">${left.map((item) => card(item, pic(item), item === viewed)).join('')}</ul>` : '<p>You have everything. New decorations will come here.</p>'}`
  }

  const channelStand = () => {
    const sold = styleNames.filter((item) => !isFree(item))
    if (!sold.length) return bare(sign('channel'), 'Nothing here yet', 'New styles for the meeting places of your channels will come here.', '')
    const image = (item: ChannelStyle) => photo(meetingOf(item, model.color))
    const deal = purse.owned.includes(met) ? '<p>This is yours. Choose it in the Settings of a channel.</p>' : `<p>Buy it once for <b>${offers[met].price} Burn</b>, then use it for as many channels as you want.</p>`
    return `${scene([meetingOf(met, model.color), offers[met].name])}<div class="deal">${deal}</div><h3>Meeting places</h3><ul class="goods">${sold.map((item) => card(item, image(item), item === met)).join('')}</ul>`
  }

  const sign = (one: Aisle) => one === 'house' ? photo(houseOf({ ...(host() ?? model), beside: 'none' })) : pic(one === 'decor' ? 'tree' : 'channel')
  const tabs = () => aisleNames.map((one) => `<button data-aisle="${one}" aria-pressed="${one === aisle}">${sign(one)}<span>${aisles[one]}</span></button>`).join('')
  const stands: Record<Aisle, () => string> = {
    house: houseStand,
    decor: decorStand,
    channel: channelStand
  }

  const count = () => {
    const button = find('#purse')
    button.innerHTML = `${pic('flame')}<b>${purse.burn}</b><span>Burn</span>`
    button.title = `${purse.burn} Burn. Open the Shop`
    button.setAttribute('aria-label', button.title)
  }
  const renew = () => {
    count()
    if (state.showing !== 'shop') return
    const at = document.activeElement instanceof HTMLElement ? document.activeElement.dataset : {}
    const item = at.try ?? at.buy
    panel.querySelector('.purse b')!.textContent = `${purse.burn} Burn`
    panel.querySelector('.stand')!.innerHTML = stands[aisle]()
    if (!item) return
    const again = at.buy && panel.querySelector<HTMLElement>(`[data-buy="${item}"]:enabled`)
    ;(again || panel.querySelector<HTMLElement>(`[data-try="${item}"]`))?.focus()
  }
  const show = () => {
    const [page, id] = state.showing.split(' ')
    if (page === 'look') guest = id
    else if (page !== 'shop') guest = ''
    if (page !== 'shop') {
      tried = pricedNames.find((item) => !purse.owned.includes(item)) ?? tried
      viewed = sceneryNames.find((item) => !purse.owned.includes(item)) ?? viewed
      aisle = 'house'
    }
    open('shop', 'Shop', pic('shop'), `<div class="seg aisles" role="group" aria-label="Categories">${tabs()}</div><div class="stand">${stands[aisle]()}</div>`)
    panel.querySelector('header [data-close]')!.insertAdjacentHTML('beforebegin', `<div class="purse">${wallet()}</div>`)
    loadPurse().then(renew).catch((error: unknown) => console.error('No Burn', error))
  }
  const choose = (item: string) => {
    if (aisle === 'decor') viewed = item as Decor
    else if (aisle === 'channel') met = item as ChannelStyle
    else tried = item as Priced
  }
  const press = ({ try: look, buy: item, aisle: next, place: spot }: DOMStringMap) => {
    if (next) {
      aisle = next as Aisle
      panel.querySelectorAll<HTMLElement>('[data-aisle]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.aisle === aisle)))
      renew()
    } else if (look) {
      choose(look)
      renew()
    } else if (item) {
      const good = item as Good
      choose(good)
      attempt(() => buy(good), () => {
        renew()
        tell(`Bought: ${offers[good].name}. ${aisle === 'channel' ? 'Choose it in the Settings of a channel.' : `Press Place in town to put it on the map${isPriced(good) ? ', or choose it on the Appearance page of an agent' : ''}.`}`)
      })
    } else if (spot) place(spot as Decor)
    return Boolean(look ?? item ?? next ?? spot)
  }
  count()
  return { show, press, renew }
}
