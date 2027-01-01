import { type ChannelStyle, type Good, burnRules, designNames, firstStyle, goodOf, isFree, isScenery, offers, pavingNames, placedNames, styleNames } from '../../../shared/shop'
import { type AgentKind, type Decor, type Look, type Street, decorNames, freeKinds, streetNames } from '../../../shared/town'
import { buy, loadPurse, mayPave, mayPlace, mayWear, leftText, purse, leftOf } from '../state/purse'
import { limit, residents } from '../state/town'
import { decors, isStreet, now, streets } from '../world/plan'
import { bare, find, pic, safe, why } from './html'
import { avenueOf, closeUpOf, figureOf, gardenOf, houseOf, meetingOf, pavingOf, portraitOf } from './icons'
import { wardrobe, wearOf } from './looks'
import type { Shell } from './shell'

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

export const makeShop = ({ panel, state, open, attempt, tell }: Shell, place: (item: Decor | Street) => void) => {
  let worn: AgentKind = designNames[0] ?? freeKinds[0]
  let viewed: Decor | Street = placedNames[0]
  let met: ChannelStyle = styleNames.find((item) => !isFree(item)) ?? firstStyle
  let guest = ''
  let aisle: Aisle = 'agent'
  const unfolded = new Map<string, boolean>()

  const host = () => residents.find((r) => r.id === guest) ?? residents[0]
  const photo = (src: string) => `<img src="${src}" alt="" draggable="false">`
  const scene = (...views: [string, string][]) => `<div class="scene">${views.map(([src, text]) => `<figure>${photo(src)}<figcaption>${text}</figcaption></figure>`).join('')}</div>`
  const halves = (views: string, deal: string, wares: string) => `<div class="seen">${views}${deal ? `<div class="deal">${deal}</div>` : ''}</div><div class="wares">${wares}</div>`
  const wallet = () => `${pic('flame')}<b>${purse.burn} Burn</b>${why('burn', 'How to get Burn', `Just talk to your agents. The more you talk, the more Burn you earn. Each finished answer brings ${burnRules.answer}.`)}`
  const spare = (item: string) => {
    const good = goodOf(item)
    return good && purse.owned.includes(good) ? `<small>${leftText(item as Decor, now.plan.decor)}</small>` : ''
  }
  const look = (item: string, name: string, image: string, on: boolean) => `<button class="try" data-try="${item}" aria-pressed="${on}" aria-label="Look at ${name}">${image}<b>${name}</b></button>`
  const card = (key: string, image: string, on: boolean) => {
    const { name, price } = offers[goodFor(key)]
    const short = price - purse.burn
    return `<li>${look(key, name, image, on)}<button class="btn go" data-buy="${key}" aria-label="Buy ${name} for ${price} Burn" ${short > 0 ? 'disabled' : ''}>${pic('flame')}<span>${price}</span></button>${short > 0 ? `<small>${short} more to go</small>` : ''}</li>`
  }
  const rackOf = () => (aisle === 'decor' && isStreet(viewed) ? 'street' : aisle)
  const part = (id: 'mine' | 'left', title: string, count: number, start: boolean, goods: string) => {
    const key = `${rackOf()} ${id}`
    const on = unfolded.get(key) ?? start
    return `<h3><button data-fold="${key}" aria-expanded="${on}">${title} <small>${count}</small></button></h3>${on ? goods : ''}`
  }
  const parts = <T extends string>(all: readonly T[], has: (item: T) => boolean, name: (item: T) => string, image: (item: T) => string, chosen: string, kind = '') => {
    const mine = all.filter(has)
    const left = all.filter((item) => !has(item))
    return part('mine', 'Purchased', mine.length, !left.length, `<ul class="goods mine${kind}">${mine.map((item) => `<li>${look(item, name(item), image(item), item === chosen)}${spare(item)}</li>`).join('')}</ul>`)
      + part('left', 'Unpurchased', left.length, true, left.length ? `<ul class="goods${kind}">${left.map((item) => card(item, image(item), item === chosen)).join('')}</ul>` : '<p>You have everything here. New ones will come.</p>')
  }

  const agentStand = () => {
    const color = (host() ?? model).color
    const image = (kind: AgentKind) => photo(figureOf({ ...model, kind, color }))
    const { name, carries } = wearOf(worn)
    const visitor = residents.find((r) => r.id === guest)
    const use = visitor ? `<button class="btn go" data-looks="${visitor.id}"><span>Choose for ${safe(visitor.name)}</span></button>` : `<button class="btn go" data-shape="" ${residents.length >= limit ? 'disabled' : ''}><span>Create New Agent</span></button>`
    const seen = { ...model, kind: worn, color }
    return halves(scene([figureOf(seen), `${name}, with ${carries.toLowerCase()}`], [houseOf(seen), 'Its house']), mayWear(worn) ? use : '', parts([...wardrobe(), ...designNames.filter((item) => !mayWear(item))], mayWear, (kind) => wearOf(kind).name, image, worn))
  }
  const nextDecor = () => placedNames.find((item) => !mayPlace(item)) ?? placedNames[0]
  const nextStreet = () => pavingNames.find((item) => !mayPave(item)) ?? pavingNames[0]
  const decorStand = () => {
    const racks = `<div class="seg racks" role="group" aria-label="Show">${[['decor', 'Things'], ['street', 'Streets']].map(([id, text]) => `<button data-rack="${id}" aria-pressed="${(id === 'street') === isStreet(viewed)}">${text}</button>`).join('')}</div>`
    return isStreet(viewed) ? streetRack(viewed, racks) : gardenRack(viewed, racks)
  }
  const placing = (item: Decor | Street) => `<button class="btn go" data-place="${item}"><span>Place in town</span></button>`
  const another = (item: Decor) => {
    const good = goodOf(item)
    if (!good) return ''
    const { name, price } = offers[good]
    return `<button class="btn main" data-buy="${item}" aria-label="Buy another ${name} for ${price} Burn" ${price > purse.burn ? 'disabled' : ''}><span>Buy another</span>${pic('flame')}<span>${price}</span></button>`
  }
  const streetRack = (street: Street, racks: string) =>
    halves(scene([closeUpOf(street), streets[street]], [avenueOf(street), 'In your town']).replace('scene', 'scene wide'), mayPave(street) ? placing(street) : '', racks + parts(streetNames, mayPave, (item) => streets[item], (item) => photo(pavingOf(item)), street, ' paved'))
  const gardenRack = (item: Decor, racks: string) =>
    halves(scene([portraitOf(item), decors[item]], [gardenOf(item), 'In your town']), mayPlace(item) ? (leftOf(item, now.plan.decor) ? placing(item) : '') + another(item) : '', racks + parts(decorNames, mayPlace, (one) => decors[one], pic, item))

  const channelStand = () => {
    if (styleNames.every(isFree)) return bare(sign('channel'), 'Nothing here yet', 'New styles for the meeting places of your groups will come here.', '')
    return halves(scene([meetingOf(met, model.color), offers[met].name]), '', parts(styleNames, (item) => isFree(item) || purse.owned.includes(item), (item) => offers[item].name, (item) => photo(meetingOf(item, model.color)), met))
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
      worn = designNames.find((item) => !mayWear(item)) ?? worn
      viewed = nextDecor()
      aisle = 'agent'
      unfolded.clear()
    }
    open('shop', 'Shop', pic('shop'), `<div class="seg aisles" role="group" aria-label="Categories">${tabs()}</div><div class="stand">${stands[aisle]()}</div>`)
    panel.querySelector('header [data-close]')!.insertAdjacentHTML('beforebegin', `<div class="purse">${wallet()}</div>`)
    loadPurse().then(renew).catch((error: unknown) => console.error('No Burn', error))
  }
  const choose = (item: string) => {
    if (aisle === 'agent') worn = item as AgentKind
    else if (aisle === 'decor') viewed = item as Decor | Street
    else met = item as ChannelStyle
  }
  const press = ({ try: look, buy: item, aisle: next, place: spot, rack, fold }: DOMStringMap) => {
    if (next) {
      aisle = next as Aisle
      panel.querySelectorAll<HTMLElement>('[data-aisle]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.aisle === aisle)))
      renew()
      panel.querySelector('.body')!.scrollTop = 0
    } else if (rack) {
      viewed = rack === 'street' ? nextStreet() : nextDecor()
      renew()
      panel.querySelector<HTMLElement>(`[data-rack=${rack}]`)?.focus()
    } else if (fold) {
      unfolded.set(fold, panel.querySelector(`[data-fold="${fold}"]`)?.getAttribute('aria-expanded') !== 'true')
      renew()
      panel.querySelector<HTMLElement>(`[data-fold="${fold}"]`)?.focus()
    } else if (look) {
      choose(look)
      renew()
    } else if (item) {
      const good = goodFor(item)
      const more = isScenery(good) && purse.owned.includes(good)
      choose(item)
      attempt(() => buy(good), () => {
        unfolded.set(`${rackOf()} mine`, true)
        renew()
        ;((more && panel.querySelector<HTMLElement>(`[data-buy="${item}"]:enabled`)) || panel.querySelector<HTMLElement>(`[data-try="${item}"]`))?.focus()
        tell(`Bought: ${offers[good].name}. ${more ? `You have ${isScenery(good) ? purse.pieces[good] : 1} now.` : after[aisle]}`)
      })
    } else if (spot) place(spot as Decor | Street)
    return Boolean(look ?? item ?? next ?? spot ?? rack ?? fold)
  }
  count()
  return { show, press, renew }
}
