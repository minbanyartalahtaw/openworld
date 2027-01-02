import { type ChannelStyle, type Good, designNames, firstStyle, goodOf, isFree, offers, pavingNames, styleNames } from '../../../shared/shop'
import { type FreeSupply, isFreeSupply, isStreet, packOf } from '../../../shared/supplies'
import { type AgentKind, type Decor, type Look, type Street, decorNames, freeKinds, streetNames } from '../../../shared/town'
import { buy, buyMore, loadPurse, mayPave, mayPlace, mayWear, leftText, numberOf, purse, leftOf } from '../state/purse'
import { growTown, limit, residents } from '../state/town'
import { decors, now, streets } from '../world/plan'
import { bare, find, pic, safe } from './html'
import { avenueOf, closeUpOf, figureOf, gardenOf, houseOf, meetingOf, pavingOf, portraitOf } from './icons'
import { wardrobe, wearOf } from './looks'
import type { Shell } from './shell'
import { countWallet, showWallet } from './wallet'

const aisles = { agent: 'Agents', decor: 'Decorations', channel: 'Group style' }
type Aisle = keyof typeof aisles
const after: Record<Aisle, string> = {
  agent: 'Its house comes with it.',
  decor: 'Press Place in town to put it on the map.',
  channel: 'Choose it in the Settings of a group.'
}
const aisleNames = Object.keys(aisles) as Aisle[]

const goodFor = (key: string) => goodOf(key) ?? (key as Good)
const model: Look = { id: '', kind: 'coordinator', name: '', color: '#f0503f', trait: '' }

export const makeShop = ({ panel, state, open, attempt, tell, applySoon }: Shell, place: (item: Decor | Street) => void) => {
  let worn: AgentKind = designNames[0] ?? freeKinds[0]
  let viewed: Decor | Street = decorNames[0]
  let met: ChannelStyle = styleNames.find((item) => !isFree(item)) ?? firstStyle
  let guest = ''
  let aisle: Aisle = 'agent'

  const host = () => residents.find((r) => r.id === guest) ?? residents[0]
  const photo = (src: string) => `<img src="${src}" alt="" draggable="false">`
  const scene = (...views: [string, string][]) => `<div class="scene">${views.map(([src, text]) => `<figure>${photo(src)}<figcaption>${text}</figcaption></figure>`).join('')}</div>`
  const halves = (views: string, deal: string, wares: string) => `<div class="seen">${views}${deal ? `<div class="deal">${deal}</div>` : ''}</div><div class="wares">${wares}</div>`
  const cellsOf = (item: Decor | Street) => (isStreet(item) ? now.plan.roads : now.plan.decor)
  const look = (item: string, name: string, image: string, on: boolean, extra = '') => `<button class="try" data-try="${item}" aria-pressed="${on}" aria-label="Look at ${name}${extra}">${image}<b>${name}</b></button>`
  const owned = (item: string, name: string, image: string, on: boolean) => {
    if (aisle !== 'decor') return `<li class="mine">${look(item, name, image, on, ', purchased')}<i class="have" title="Purchased">✓</i></li>`
    const cells = cellsOf(item as Decor | Street)
    const left = leftOf(item as Decor | Street, cells)
    const text = leftText(item as Decor | Street, cells)
    return `<li class="mine">${look(item, name, image, on, `, ${text}`)}<i class="have ${left ? '' : 'zero'}" title="${text}">${numberOf(left)}</i></li>`
  }
  const card = (key: string, image: string, on: boolean) => {
    const { name, price } = offers[goodFor(key)]
    return `<li>${look(key, name, image, on)}<button class="btn go" data-buy="${key}" aria-label="Buy ${name} for ${price} Burn" ${price > purse.burn ? 'disabled' : ''}>${pic('flame')}<span>${price}</span></button></li>`
  }
  const shelf = <T extends string>(all: readonly T[], has: (item: T) => boolean, name: (item: T) => string, image: (item: T) => string, chosen: string, kind = '') =>
    `<ul class="goods${kind}">${all.filter(has).map((item) => owned(item, name(item), image(item), item === chosen)).join('')}${all.filter((item) => !has(item)).map((item) => card(item, image(item), item === chosen)).join('')}</ul>`

  const agentStand = () => {
    const color = (host() ?? model).color
    const image = (kind: AgentKind) => photo(figureOf({ ...model, kind, color }))
    const { name, carries } = wearOf(worn)
    const visitor = residents.find((r) => r.id === guest)
    const use = visitor ? `<button class="btn go" data-looks="${visitor.id}"><span>Choose for ${safe(visitor.name)}</span></button>` : `<button class="btn go" data-shape="" ${residents.length >= limit ? 'disabled' : ''}><span>Create New Agent</span></button>`
    const seen = { ...model, kind: worn, color }
    return halves(scene([figureOf(seen), `${name}, with ${carries.toLowerCase()}`], [houseOf(seen), 'Its house']), mayWear(worn) ? use : '', shelf([...wardrobe(), ...designNames.filter((item) => !mayWear(item))], mayWear, (kind) => wearOf(kind).name, image, worn))
  }
  const nextStreet = () => pavingNames.find((item) => !mayPave(item)) ?? pavingNames[0]
  const decorStand = () => {
    const racks = `<div class="seg racks" role="group" aria-label="Show">${[['decor', 'Things'], ['street', 'Streets']].map(([id, text]) => `<button data-rack="${id}" aria-pressed="${(id === 'street') === isStreet(viewed)}">${text}</button>`).join('')}</div>`
    return isStreet(viewed) ? streetRack(viewed, racks) : gardenRack(viewed, racks)
  }
  const placing = (item: Decor | Street) => !leftOf(item, cellsOf(item)) ? '' : `<button class="btn go" data-place="${item}"><span>Place in town</span></button>`
  const another = (item: Decor | Street) => {
    const { name, pack, price } = packOf(item)
    const words = pack > 1 ? `Buy ${pack} more` : 'Buy another'
    return `<button class="btn main" data-${isFreeSupply(item) ? 'refill' : 'buy'}="${item}" aria-label="${words}: ${name}, for ${price} Burn" ${price > purse.burn ? 'disabled' : ''}><span>${words}</span>${pic('flame')}<span>${price}</span></button>`
  }
  const streetRack = (street: Street, racks: string) =>
    halves(scene([closeUpOf(street), mayPave(street) ? streets[street] : `${streets[street]}, ${packOf(street).pack} squares`], [avenueOf(street), 'In your town']).replace('scene', 'scene wide'), mayPave(street) ? placing(street) + another(street) : '', racks + shelf(streetNames, mayPave, (item) => streets[item], (item) => photo(pavingOf(item)), street, ' paved'))
  const gardenRack = (item: Decor, racks: string) =>
    halves(scene([portraitOf(item), decors[item]], [gardenOf(item), 'In your town']), mayPlace(item) ? placing(item) + another(item) : '', racks + shelf(decorNames, mayPlace, (one) => decors[one], pic, item))

  const channelStand = () => {
    if (styleNames.every(isFree)) return bare(sign('channel'), 'Nothing here yet', 'New styles for the meeting places of your groups will come here.', '')
    return halves(scene([meetingOf(met, model.color), offers[met].name]), '', shelf(styleNames, (item) => isFree(item) || purse.owned.includes(item), (item) => offers[item].name, (item) => photo(meetingOf(item, model.color)), met))
  }

  const sign = (one: Aisle) => pic(one === 'agent' ? 'agent' : one === 'decor' ? 'tree' : 'channel')
  const tabs = () => aisleNames.map((one) => `<button data-aisle="${one}" aria-pressed="${one === aisle}">${sign(one)}<span>${aisles[one]}</span></button>`).join('')
  const stands: Record<Aisle, () => string> = {
    agent: agentStand,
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
    const item = at.try ?? at.buy ?? at.refill
    countWallet(panel)
    panel.querySelector('.stand')!.innerHTML = stands[aisle]()
    if (!item) return
    const again = !at.try && panel.querySelector<HTMLElement>(`[data-buy="${item}"]:enabled, [data-refill="${item}"]:enabled`)
    ;(again || panel.querySelector<HTMLElement>(`[data-try="${item}"]`))?.focus()
  }
  const show = () => {
    const [page, id] = state.showing.split(' ')
    if (page === 'look') guest = id
    else if (page !== 'shop') guest = ''
    if (page !== 'shop') {
      worn = designNames.find((item) => !mayWear(item)) ?? worn
      viewed = decorNames[0]
      aisle = 'agent'
    }
    open('shop', 'Shop', pic('shop'), `<div class="seg aisles" role="group" aria-label="Categories">${tabs()}</div><div class="stand">${stands[aisle]()}</div>`)
    showWallet(panel)
    loadPurse().then(renew).catch((error: unknown) => console.error('No Burn', error))
  }
  const boughtText = (item: Decor | Street) => {
    const { name, pack } = packOf(item)
    return `${pack > 1 ? `${pack} more of ` : ''}${name}. You have ${numberOf(leftOf(item, cellsOf(item)))} left now.`
  }
  const choose = (item: string) => {
    if (aisle === 'agent') worn = item as AgentKind
    else if (aisle === 'decor') viewed = item as Decor | Street
    else met = item as ChannelStyle
  }
  const press = ({ try: look, buy: item, refill, aisle: next, place: spot, rack }: DOMStringMap) => {
    if (next) {
      aisle = next as Aisle
      panel.querySelectorAll<HTMLElement>('[data-aisle]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.aisle === aisle)))
      renew()
      panel.querySelector('.body')!.scrollTop = 0
    } else if (rack) {
      viewed = rack === 'street' ? nextStreet() : decorNames[0]
      renew()
      panel.querySelector<HTMLElement>(`[data-rack=${rack}]`)?.focus()
    } else if (look) {
      choose(look)
      renew()
    } else if (item ?? refill) {
      const key = (item ?? refill)!
      const good = goodFor(key)
      const again = aisle === 'decor' && (refill !== undefined || purse.owned.includes(good))
      choose(key)
      attempt(() => (refill ? buyMore(refill as FreeSupply) : buy(good)), () => {
        if (isStreet(key) && !now.plan.own) {
          growTown()
          applySoon()
        }
        renew()
        ;((again && panel.querySelector<HTMLElement>(`[data-buy="${key}"]:enabled, [data-refill="${key}"]:enabled`)) || panel.querySelector<HTMLElement>(`[data-try="${key}"]`))?.focus()
        tell(again ? `Bought: ${boughtText(key as Decor | Street)}` : `Bought: ${offers[good].name}. ${after[aisle]}`)
      })
    } else if (spot) place(spot as Decor | Street)
    return Boolean(look ?? item ?? refill ?? next ?? spot ?? rack)
  }
  count()
  return { show, press, renew }
}
