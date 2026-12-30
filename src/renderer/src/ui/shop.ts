import { type ChannelStyle, type Good, burnRules, designNames, firstStyle, goodOf, isFree, offers, pavingNames, placedNames, styleNames } from '../../../shared/shop'
import { type AgentKind, type Decor, type Look, type Street, decorNames, freeKinds, streetNames } from '../../../shared/town'
import { buy, loadPurse, mayPave, mayPlace, mayWear, purse } from '../state/purse'
import { limit, residents } from '../state/town'
import { decors, isStreet, streets } from '../world/plan'
import { bare, find, pic, safe, why } from './html'
import { avenueOf, figureOf, gardenOf, houseOf, icons, meetingOf, pavingOf } from './icons'
import { wardrobe, wearOf } from './looks'
import type { Shell } from './shell'

const aisles = { agent: 'Agents', decor: 'Decorations', channel: 'Channel style' }
type Aisle = keyof typeof aisles
const after: Record<Aisle, string> = {
  agent: 'Its house comes with it.',
  decor: 'Press Place in town to put it on the map.',
  channel: 'Choose it in the Settings of a channel.'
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

  const host = () => residents.find((r) => r.id === guest) ?? residents[0]
  const photo = (src: string) => `<img src="${src}" alt="" draggable="false">`
  const scene = (...views: [string, string][]) => `<div class="scene">${views.map(([src, text]) => `<figure>${photo(src)}<figcaption>${text}</figcaption></figure>`).join('')}</div>`
  const halves = (views: string, deal: string, wares: string) => `<div class="seen">${views}${deal ? `<div class="deal">${deal}</div>` : ''}</div><div class="wares">${wares}</div>`
  const wallet = () => `${pic('flame')}<b>${purse.burn} Burn</b>${why('burn', 'How to get Burn', `Just talk to your agents. The more you talk, the more Burn you earn. Each finished answer brings ${burnRules.answer}.`)}`
  const look = (item: string, name: string, image: string, on: boolean) => `<button class="try" data-try="${item}" aria-pressed="${on}" aria-label="Look at ${name}">${image}<b>${name}</b></button>`
  const card = (key: Good | Decor | Street, image: string, on: boolean) => {
    const item = goodFor(key)
    const { name, price } = offers[item]
    const short = price - purse.burn
    return `<li>${look(key, name, image, on)}${purse.owned.includes(item) ? '<p class="own">Yours</p>' : `<button class="btn go" data-buy="${key}" aria-label="Buy ${name} for ${price} Burn" ${short > 0 ? 'disabled' : ''}>${pic('flame')}<span>${price}</span></button>${short > 0 ? `<small>${short} more to go</small>` : ''}`}</li>`
  }

  const agentStand = () => {
    const color = (host() ?? model).color
    const image = (kind: AgentKind) => photo(figureOf({ ...model, kind, color }))
    const mine = wardrobe()
    const left = designNames.filter((item) => !mayWear(item))
    const { name, carries } = wearOf(worn)
    const visitor = residents.find((r) => r.id === guest)
    const use = visitor ? `<button class="btn go" data-looks="${visitor.id}"><span>Choose for ${safe(visitor.name)}</span></button>` : `<button class="btn go" data-shape="" ${residents.length >= limit ? 'disabled' : ''}><span>Create New Agent</span></button>`
    const deal = mayWear(worn) ? `<p>This is yours. Choose it under Appearance in the Settings of an agent.</p>${use}` : `<p>Buy it once for <b>${offers[worn as Good].price} Burn</b>. You get the agent and its house, for as many agents as you want.</p>`
    const seen = { ...model, kind: worn, color }
    return halves(scene([figureOf(seen), `${name}, with ${carries.toLowerCase()}`], [houseOf(seen), 'Its house']), deal, `<h3>What you have <small>${mine.length}</small></h3><ul class="goods mine">${mine.map((kind) => `<li>${look(kind, wearOf(kind).name, image(kind), kind === worn)}</li>`).join('')}</ul>
      <h3>Buy with Burn <small>${left.length}</small></h3>${left.length ? `<ul class="goods">${left.map((item) => card(item, image(item), item === worn)).join('')}</ul>` : '<p>You have every design. New ones will come here.</p>'}`)
  }
  const nextDecor = () => placedNames.find((item) => !mayPlace(item)) ?? placedNames[0]
  const nextStreet = () => pavingNames.find((item) => !mayPave(item)) ?? pavingNames[0]
  const decorStand = () => {
    const racks = `<div class="seg racks" role="group" aria-label="Show">${[['decor', 'Things'], ['street', 'Streets']].map(([id, text]) => `<button data-rack="${id}" aria-pressed="${(id === 'street') === isStreet(viewed)}">${text}</button>`).join('')}</div>`
    return isStreet(viewed) ? streetRack(viewed, racks) : gardenRack(viewed, racks)
  }
  const streetRack = (street: Street, racks: string) => {
    const mine = streetNames.filter(mayPave)
    const left = pavingNames.filter((item) => !mayPave(item))
    const deal = mayPave(street) ? `<p>This is yours. Draw it as often as you want.</p><button class="btn go" data-place="${street}"><span>Place in town</span></button>` : `<p>Buy it once for <b>${offers[street as Good].price} Burn</b>, then draw it as often as you want.</p>`
    return halves(scene([avenueOf(street), streets[street]]).replace('scene', 'scene wide'), deal, `${racks}<h3>What you have <small>${mine.length}</small></h3><ul class="goods mine paved">${mine.map((item) => `<li>${look(item, streets[item], photo(pavingOf(item)), item === street)}</li>`).join('')}</ul>
      <h3>Buy with Burn <small>${left.length}</small></h3>${left.length ? `<ul class="goods paved">${left.map((item) => card(item, photo(pavingOf(item)), item === street)).join('')}</ul>` : '<p>You have every street. New ones will come here.</p>'}`)
  }
  const gardenRack = (viewed: Decor, racks: string) => {
    const mine = decorNames.filter(mayPlace)
    const left = placedNames.filter((item) => !mayPlace(item))
    const deal = mayPlace(viewed) ? `<p>This is yours. Place it as often as you want.</p><button class="btn go" data-place="${viewed}"><span>Place in town</span></button>` : `<p>Buy it once for <b>${offers[goodOf(viewed)!].price} Burn</b>, then place it as often as you want.</p>`
    return halves(scene([icons[viewed], decors[viewed]], [gardenOf(viewed), 'In your town']), deal, `${racks}<h3>What you have <small>${mine.length}</small></h3><ul class="goods mine">${mine.map((item) => `<li>${look(item, decors[item], pic(item), item === viewed)}</li>`).join('')}</ul>
      <h3>Buy with Burn <small>${left.length}</small></h3>${left.length ? `<ul class="goods">${left.map((item) => card(item, pic(item), item === viewed)).join('')}</ul>` : '<p>You have everything. New decorations will come here.</p>'}`)
  }

  const channelStand = () => {
    const sold = styleNames.filter((item) => !isFree(item))
    if (!sold.length) return bare(sign('channel'), 'Nothing here yet', 'New styles for the meeting places of your channels will come here.', '')
    const image = (item: ChannelStyle) => photo(meetingOf(item, model.color))
    const deal = purse.owned.includes(met) ? '<p>This is yours. Choose it in the Settings of a channel.</p>' : `<p>Buy it once for <b>${offers[met].price} Burn</b>, then use it for as many channels as you want.</p>`
    return halves(scene([meetingOf(met, model.color), offers[met].name]), deal, `<h3>Meeting places</h3><ul class="goods">${sold.map((item) => card(item, image(item), item === met)).join('')}</ul>`)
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
  const press = ({ try: look, buy: item, aisle: next, place: spot, rack }: DOMStringMap) => {
    if (next) {
      aisle = next as Aisle
      panel.querySelectorAll<HTMLElement>('[data-aisle]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.aisle === aisle)))
      renew()
      panel.querySelector('.body')!.scrollTop = 0
    } else if (rack) {
      viewed = rack === 'street' ? nextStreet() : nextDecor()
      renew()
      panel.querySelector<HTMLElement>(`[data-rack=${rack}]`)?.focus()
    } else if (look) {
      choose(look)
      renew()
    } else if (item) {
      const good = goodFor(item)
      choose(item)
      attempt(() => buy(good), () => {
        renew()
        tell(`Bought: ${offers[good].name}. ${after[aisle]}`)
      })
    } else if (spot) place(spot as Decor | Street)
    return Boolean(look ?? item ?? next ?? spot ?? rack)
  }
  count()
  return { show, press, renew }
}
