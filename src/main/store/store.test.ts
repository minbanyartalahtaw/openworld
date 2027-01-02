import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Settings } from '../../shared/agent-events'
import { type Good, burnRules, decorLimits, designNames, firstStyle, heroNames, offers, pavingNames, placeOf, sceneryNames } from '../../shared/shop'
import { freeSupplies, packOf, streetPack, supplies } from '../../shared/supplies'
import { type Decor, type MapSnapshot, type NewAgent, type Street, type Town, freeKinds, freeStreets, limits, saveMemories } from '../../shared/town'
import { agentIdFrom } from './ids'
import { type Store, keepFor, openStore } from './index'
import type { Lock } from './keys'

let root: string
let store: Store
const reopen = (now?: number) => {
  store.close()
  store = openStore(root, now)
}
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'openworld-'))
  store = openStore(root)
})
afterEach(() => {
  store.close()
  rmSync(root, { recursive: true })
  vi.restoreAllMocks()
})

const [thing, other] = sceneryNames
const [plant, bigger, third] = sceneryNames.filter((item) => placeOf(item) === item) as Extract<Decor, Good>[]
const saveBurn = (burn: number, owned: string[] = []) => {
  writeFileSync(join(root, 'burn.json'), JSON.stringify({ version: 1, burn, owned }))
  reopen()
}
const draft = (name: string, slot: number): NewAgent => ({ kind: 'logo', name, color: '#f0503f', trait: 'Your agent', slot, instructions: `Help with ${name}.`, mind: { model: null, thinking: null }, terminal: { mode: 'off', see: [], steps: null }, browser: false })
const map: MapSnapshot = {
  kind: 'open-world-map', version: 2, auto: true, own: false, fed: [], away: [], roads: [[3, 'sand']], decor: [], homes: [],
  sites: { mine: { x: 0, z: 0, turn: 0 }, library: { x: 8, z: 0, turn: 1 } }, spots: []
}
const town = { map, time: 'evening', color: '#3f6fe0' } as const
const files = (...path: string[]) => readdirSync(join(root, ...path)).sort()
const quiet = () => vi.spyOn(console, 'error').mockImplementation(() => {})

test('a new agent gets its own folder, named by its id', () => {
  const agent = store.agents.create(draft('Ann', 0))
  expect(agent.id).toMatch(/^a_[0-9a-z]{10}$/)
  expect(files('agents')).toEqual([agent.id])
  expect(files('agents', agent.id)).toEqual(['AGENTS.md', 'agent.json', 'memory', 'skills', 'workspace'])
  expect(readFileSync(join(root, 'agents', agent.id, 'AGENTS.md'), 'utf8')).toBe('Help with Ann.\n')
  reopen()
  expect(store.agents.list()).toEqual([agent])
})

test('changing an agent keeps its folder, and leaves files alone that did not change', () => {
  const { id } = store.agents.create(draft('Ann', 0))
  writeFileSync(join(root, 'agents', id, 'AGENTS.md'), 'Edited by hand.\n')
  store.agents.update(id, { name: 'Anna', color: '#20b978', tasks: [['Water', true]] })
  reopen()
  expect(store.agents.list()[0]).toMatchObject({ id, name: 'Anna', color: '#20b978', instructions: 'Edited by hand.', profile: { tasks: [['Water', true]] } })
  expect(files('agents')).toEqual([id])
})

test('an agent that had a thing beside its house loads without it', () => {
  const { id } = store.agents.create(draft('Ann', 0))
  store.close()
  const path = join(root, 'agents', id, 'agent.json')
  writeFileSync(path, JSON.stringify({ ...(JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>), beside: 'campfire' }))
  store = openStore(root)
  expect(store.problems()).toEqual([])
  expect(store.agents.list()[0]).toMatchObject({ id, name: 'Ann' })
  expect(store.agents.list()[0]).not.toHaveProperty('beside')
})

test('names, houses and the size of the town are guarded', () => {
  const { id } = store.agents.create(draft('Ann', 0))
  store.agents.create(draft('Bo', 1))
  expect(() => store.agents.create(draft('ANN', 2))).toThrow('name')
  expect(() => store.agents.create(draft('Cy', 1))).toThrow('lives there')
  expect(() => store.agents.update(id, { name: 'bo' })).toThrow('name')
  store.agents.update(id, { name: 'ann' })
  for (let i = 2; i < limits.agents; i++) store.agents.create(draft(`Agent ${i}`, i))
  expect(() => store.agents.create(draft('One more', 5))).toThrow('full')
})

test('delete moves an agent to the trash, and undo brings everything back exactly', () => {
  const [a, b] = [store.agents.create(draft('Ann', 0)), store.agents.create(draft('Bo', 1))]
  store.agents.memory(a.id).add('Likes roses', true)
  writeFileSync(join(root, 'agents', a.id, 'workspace', 'plan.txt'), 'roses')
  const team = store.channels.create({ name: 'Team', about: '', color: '#f0503f', style: firstStyle, members: [a.id, b.id], lead: a.id })
  store.addMessage({ kind: 'agent', id: a.id }, { who: 'player', name: 'You', text: 'Hi' })
  const before = store.agents.list()

  expect(store.deleteAgents([a.id])).toEqual([{ ...team, members: [b.id], lead: b.id }])
  expect(files('agents')).toEqual([b.id])
  expect(files('trash')[0]).toMatch(new RegExp(`^${a.id}-`))
  expect(() => store.readMessages({ kind: 'agent', id: a.id }, null)).toThrow('No such chat')

  const back = store.restoreAgents([{ id: a.id, slot: 0 }])
  expect(back.channels).toEqual([team])
  expect(store.agents.list()).toEqual(before)
  expect(files('trash')).toEqual([])
  expect(readFileSync(join(root, 'agents', a.id, 'workspace', 'plan.txt'), 'utf8')).toBe('roses')
  expect(store.readMessages({ kind: 'agent', id: a.id }, null).messages).toHaveLength(1)
})

test('an agent whose house or name is taken meanwhile still comes back', () => {
  const { id } = store.agents.create(draft('Ann', 0))
  store.deleteAgents([id])
  store.agents.create(draft('Ann', 0))
  expect(store.restoreAgents([{ id, slot: 0 }]).agents[0]).toMatchObject({ id, slot: 1, name: 'Ann 2' })
  expect(store.restoreAgents([{ id: 'a_0000000000', slot: 5 }]).agents).toEqual([])
})

test('the trash and deleted chats are emptied after 30 days, not before', () => {
  const [a, b] = [store.agents.create(draft('Ann', 0)), store.agents.create(draft('Bo', 1))]
  const team = store.channels.create({ name: 'Team', about: '', color: '#f0503f', style: firstStyle, members: [b.id], lead: b.id })
  for (const thread of [{ kind: 'agent', id: a.id }, { kind: 'agent', id: b.id }, { kind: 'channel', id: team.id }] as const) store.addMessage(thread, { who: 'player', name: 'You', text: 'Hi' })
  store.deleteAgents([a.id])
  store.channels.delete(team.id)
  const day = 24 * 60 * 60 * 1000
  reopen(Date.now() + keepFor - day)
  expect(files('trash')).toHaveLength(1)
  expect(store.channels.restore(team.id)).toMatchObject({ count: 1, members: [b.id] })
  store.channels.delete(team.id)
  reopen(Date.now() + keepFor + 2 * day)
  expect(files('trash')).toEqual([])
  expect(store.restoreAgents([{ id: a.id, slot: 0 }]).agents).toEqual([])
  expect(() => store.channels.restore(team.id)).toThrow()
  expect(store.readMessages({ kind: 'agent', id: b.id }, null).messages).toHaveLength(1)
})

test('chats keep their whole history and are read page by page', () => {
  const { id } = store.agents.create(draft('Ann', 0))
  const thread = { kind: 'agent', id } as const
  for (let i = 0; i < 260; i++) store.addMessage(thread, { who: 'player', name: 'You', text: `Line ${i}` })
  reopen()
  const all: string[] = []
  let [before, more]: [number | null, boolean] = [null, true]
  while (more) {
    const page = store.readMessages(thread, before)
    all.unshift(...page.messages.map((m) => m.text))
    before = page.messages[0].id
    more = page.more
  }
  expect(all).toEqual(Array.from({ length: 260 }, (_, i) => `Line ${i}`))
})

test('notes are Markdown files that keep their order, also after undo and edits by hand', () => {
  const notes = store.me.notes
  const [, second] = ['One', 'Two\nlines', 'Three'].map((text) => notes.add(text))
  notes.remove(second.id)
  expect(notes.list().map((n) => n.text)).toEqual(['One', 'Three'])
  notes.restore(second.id)
  writeFileSync(join(root, 'me', 'notes', 'by hand.md'), 'Mine\n')
  reopen()
  expect(store.me.load().notes.map((n) => n.text)).toEqual(['One', 'Two\nlines', 'Three', 'Mine'])
  expect(() => store.me.notes.remove('../../town')).toThrow('No such note')
  expect(() => store.me.notes.restore('../../town')).toThrow('No such note')
  store.me.notes.remove('by hand')
  expect(files('me', 'notes')).toHaveLength(3)
})

test('the map and your own lists survive a restart', () => {
  store.town.save(town)
  store.me.save([['Rest', false]], 'player')
  reopen()
  expect(store.town.load()).toEqual(town)
  expect(store.me.load()).toEqual({ notes: [], tasks: [['Rest', false]], hero: 'player' })
})

test('damaged files are set aside and reported, and the rest still opens', () => {
  quiet()
  const [a, b] = [store.agents.create(draft('Ann', 0)), store.agents.create(draft('Bo', 1))]
  store.town.save(town)
  store.close()
  writeFileSync(join(root, 'town.json'), '{"map":')
  writeFileSync(join(root, 'agents', a.id, 'agent.json'), '{}')
  writeFileSync(join(root, 'openworld.sqlite'), 'this is not a database, but it is long enough to look like a file')
  for (const extra of ['-wal', '-shm']) rmSync(join(root, `openworld.sqlite${extra}`), { force: true })
  store = openStore(root)
  expect(store.town.load()).toBeNull()
  expect(store.agents.list().map((x) => x.id)).toEqual([b.id])
  expect(store.channels.list()).toEqual([])
  expect(store.problems()).toHaveLength(3)
  expect(store.problems()).toEqual([])
  const aside = files().filter((f) => f.includes('.broken-'))
  expect(aside).toHaveLength(2)
  expect(readFileSync(join(root, aside.find((f) => f.startsWith('town.json'))!), 'utf8')).toBe('{"map":')
  expect(files('agents', a.id).some((f) => f.startsWith('agent.json.broken-'))).toBe(true)
  reopen()
  expect(store.problems()).toEqual([])
})

test('half-made agent folders are cleaned up, and other folders are left alone', () => {
  mkdirSync(join(root, 'agents', 'a_0000000000.tmp', 'memory'), { recursive: true })
  mkdirSync(join(root, 'agents', 'my own folder'))
  reopen()
  expect(files('agents')).toEqual(['my own folder'])
  expect(store.agents.list()).toEqual([])
})

const old = {
  version: 1, map, time: 'midnight', library: { samples: true },
  mine: { notes: ['First', 'Second'], skills: ['Draw'], tasks: [['Rest', true]], color: '#20b978' },
  residents: [{ id: 'a-abc', ...draft('Ann', 3) }, { id: 'a-def', ...draft('Bo', 0) }],
  channels: [{ id: 'c-lx3k9a2b', name: 'Team', about: 'Plans', color: '#f0503f', members: ['a-abc', 'a-def'], lead: 'a-def', talk: [{ who: 'player', name: 'You', text: 'Hi all' }, { who: 'a-abc', name: 'Ann', text: 'Hi' }, { who: 'a-gone', name: 'Cy', text: 'Bye' }] }],
  profiles: [['a-abc', { switches: [['Remember our talks', false]], memory: ['Roses', 'Tulips'], skills: [], tasks: [], routines: [], talk: [{ who: 'player', name: 'You', text: 'Hello' }] }]]
}

test('the old browser save is imported once, with nothing lost', () => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  const [ann, bo] = ['a-abc', 'a-def'].map(agentIdFrom)
  expect(store.importOld(old)).toBe('done')
  reopen()
  expect(store.town.load()).toEqual({ map, time: 'midnight', color: '#20b978' })
  expect(store.agents.list().map((a) => [a.id, a.name, a.slot])).toEqual([[bo, 'Bo', 0], [ann, 'Ann', 3]])
  const { profile } = store.agents.list()[1]
  expect([profile.switches, profile.memory.map((n) => n.text)]).toEqual([[[saveMemories, false]], ['Roses', 'Tulips']])
  expect(store.me.load().notes.map((n) => n.text)).toEqual(['First', 'Second'])
  expect(store.me.skills.list().map((s) => s.name)).toEqual(['Draw'])
  expect(store.channels.list()).toEqual([{ id: 'c-lx3k9a2b', name: 'Team', about: 'Plans', color: '#f0503f', style: firstStyle, members: [ann, bo], lead: bo, count: 3, last: { who: '', name: 'Cy', text: 'Bye' } }])
  expect(store.readMessages({ kind: 'channel', id: 'c-lx3k9a2b' }, null).messages.map((m) => m.who)).toEqual(['player', ann, ''])
  // Asked again, for example because the browser save could not be cleared: nothing doubles.
  expect(store.importOld(old)).toBe('done')
  expect(store.agents.list()).toHaveLength(2)
})

test('an import that was cut off runs again without doubling anything', () => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  store.importOld(old)
  rmSync(join(root, 'town.json')) // It is written last, so without it the import did not finish.
  reopen()
  expect(store.importOld(old)).toBe('done')
  expect(store.agents.list()).toHaveLength(2)
  expect(store.me.load().notes).toHaveLength(2)
  expect(store.channels.list()[0].count).toBe(3)
})

test('an old save never replaces a newer town, and a damaged one changes nothing', () => {
  quiet()
  expect(store.importOld({ ...old, residents: [{ id: 'x' }] })).toBe('damaged')
  expect(store.importOld(null)).toBe('damaged')
  expect(files('agents')).toEqual([])
  store.me.notes.add('Newer')
  expect(store.importOld(old)).toBe('skipped')
  store.town.save(town)
  expect(store.importOld(old)).toBe('skipped')
  expect(existsSync(join(root, 'agents', agentIdFrom('a-abc')))).toBe(false)
})

test('an agent from before Phase 4 opens as before, and thinks like the town', () => {
  const { id } = store.agents.create(draft('Ann', 0))
  const file = join(root, 'agents', id, 'agent.json')
  const before = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>
  writeFileSync(file, JSON.stringify({ ...before, mind: undefined, talk: undefined }))
  reopen()
  expect(store.problems()).toEqual([])
  expect(store.agents.brief(id)).toEqual({ name: 'Ann', instructions: 'Help with Ann.', mind: { model: null, thinking: null }, terminal: { mode: 'off', see: [], steps: null }, browser: false, talk: { session: null, heard: 0, since: 0, cost: 0, fill: null, forgot: [], version: 2 }, asksFirst: false, saves: true })
})

test('a model, a conversation and settings are still there after a restart', () => {
  const { id } = store.agents.create(draft('Ann', 0))
  const mind = { model: { provider: 'claude', id: 'opus' }, thinking: 'high' }
  const talk = { session: { provider: 'claude', id: 's1' }, heard: 7, since: 2, cost: 0.25, fill: { used: 900, size: 100_000 }, forgot: ['Likes tea'], version: 2 }
  const next = { model: { provider: 'claude', id: 'haiku' }, thinking: 'low', atOnce: 5, budget: 2, opens: 'midnight', text: 'larger', picture: 'high', view: 'messages', list: 'icons', groups: [{ name: 'Work', chats: [id], shut: true }] } satisfies Settings
  store.agents.update(id, { mind })
  store.agents.keepTalk(id, talk)
  store.settings.save(next)
  reopen()
  expect(store.agents.brief(id)).toMatchObject({ mind, talk })
  expect(store.agents.list()[0]).not.toHaveProperty('talk')
  expect(store.settings.load()).toEqual(next)
})

test('settings from before a choice existed keep what was chosen', () => {
  const old = { model: { provider: 'claude', id: 'opus' }, thinking: 'high', atOnce: 7, budget: 5 }
  writeFileSync(join(root, 'settings.json'), JSON.stringify({ version: 1, ...old }))
  reopen()
  expect(store.settings.load()).toEqual({ ...old, opens: 'last', text: 'normal', picture: 'auto', view: 'world', list: 'full', groups: [] })
  expect(store.problems()).toEqual([])
})

test('damaged settings are set aside and the usual ones are used', () => {
  quiet()
  writeFileSync(join(root, 'settings.json'), '{"atOnce": 900}')
  reopen()
  expect(store.settings.load().atOnce).toBe(3)
  expect(store.problems()).toHaveLength(1)
})

test('API keys are only written down locked, and not at all without a safe lock', async () => {
  const flip = (text: string) => Buffer.from(text).reverse().toString('base64')
  const lock: Lock = { safe: () => Promise.resolve(true), close: (secret) => Promise.resolve(flip(secret)), open: (locked) => Promise.resolve(Buffer.from(locked, 'base64').reverse().toString()) }
  const open = (with_: Lock) => {
    store.close()
    store = openStore(root, undefined, with_)
  }
  open(lock)
  await store.keys.set('claude', 'sk-very-secret')
  expect(readFileSync(join(root, 'keys.json'), 'utf8')).not.toContain('sk-very-secret')
  open(lock)
  expect([await store.keys.get('claude'), await store.keys.state('claude')]).toEqual(['sk-very-secret', 'saved'])
  await store.keys.set('claude', null)
  expect(existsSync(join(root, 'keys.json'))).toBe(false)
  open({ ...lock, safe: () => Promise.resolve(false) })
  await store.keys.set('claude', 'sk-very-secret')
  expect([await store.keys.get('claude'), await store.keys.state('claude')]).toEqual(['sk-very-secret', 'session'])
  expect(existsSync(join(root, 'keys.json'))).toBe(false)
})

test('a key that can no longer be unlocked counts as no key', async () => {
  quiet()
  writeFileSync(join(root, 'keys.json'), '{"keys":{"claude":"abc"}}')
  reopen()
  expect([await store.keys.get('claude'), await store.keys.state('claude')]).toEqual([null, 'none'])
})

test('the chat list gets the last thing said in every chat, without notes and long texts', () => {
  const [a, b] = [store.agents.create(draft('Ann', 0)), store.agents.create(draft('Bob', 1))]
  const team = store.channels.create({ name: 'Team', about: '', color: '#f0503f', style: firstStyle, members: [a.id], lead: a.id })
  const thread = { kind: 'agent', id: a.id } as const
  store.addMessage(thread, { who: 'player', name: 'You', text: 'Hello' })
  store.addMessage(thread, { who: a.id, name: 'Ann', text: 'x'.repeat(5000) })
  store.addMessage(thread, { who: 'note', name: '', text: 'Stopped' })
  store.addMessage({ kind: 'channel', id: team.id }, { who: 'player', name: 'You', text: 'Hi all' })
  const latest = store.latestMessages()
  expect(latest.map(({ id }) => id)).toEqual([a.id, team.id])
  expect(latest.map(({ message }) => [message.who, message.text.length])).toEqual([[a.id, limits.line], ['player', 6]])
  expect(latest.some(({ id }) => id === b.id)).toBe(false)
})

test('Burn starts with a gift, and every answer brings more without a limit', () => {
  expect(store.burn.load()).toEqual({ burn: burnRules.gift, owned: [], pieces: {}, more: {} })
  expect(store.burn.earn()).toEqual({ burn: burnRules.gift + burnRules.answer, owned: [], pieces: {}, more: {} })
  for (let i = 0; i < 99; i++) store.burn.earn()
  expect(store.burn.load().burn).toBe(burnRules.gift + 100 * burnRules.answer)
  reopen()
  expect(store.burn.load()).toEqual({ burn: burnRules.gift + 100 * burnRules.answer, owned: [], pieces: {}, more: {} })
})

test('Burn saved while there was a daily limit is kept', () => {
  writeFileSync(join(root, 'burn.json'), '{"version":1,"burn":150,"day":"2026-12-29","today":100,"owned":[]}')
  reopen()
  expect(store.burn.load()).toEqual({ burn: 150, owned: [], pieces: {}, more: {} })
  expect(store.burn.earn().burn).toBe(155)
  expect(store.problems()).toEqual([])
})

test('a thing is bought only with enough Burn, and stays bought', () => {
  const { price } = offers[thing]
  saveBurn(price - 1)
  expect(() => store.burn.buy(thing)).toThrow('Not enough Burn')
  expect(() => store.burn.check(thing)).toThrow('not bought')
  saveBurn(price + 3)
  expect(store.burn.buy(thing)).toEqual({ burn: 3, owned: [thing], pieces: { [thing]: 1 }, more: {} })
  expect(() => store.burn.buy(thing)).toThrow('Not enough Burn')
  reopen()
  expect(store.burn.load()).toEqual({ burn: 3, owned: [thing], pieces: { [thing]: 1 }, more: {} })
  for (const free of [thing, 'banner', firstStyle, null, undefined]) store.burn.check(free)
  expect(() => store.burn.check(other)).toThrow('not bought')
  expect(() => store.burn.buy(firstStyle)).toThrow('yours already')
})

const townOf = (...names: Decor[]): Town => ({ map: { ...map, decor: names.map((name, i) => [i, name]) }, time: 'midnight', color: '#20b978' })

test('a decoration is placed only after it was bought, and what is in the saved town is yours', () => {
  saveBurn(offers[plant].price)
  store.burn.checkTown(townOf('oak', 'pine', 'lamp', 'barrel'))
  expect(() => store.burn.checkTown(townOf('oak', plant))).toThrow('not bought')
  expect(store.burn.buy(plant)).toEqual({ burn: 0, owned: [plant], pieces: { [plant]: 1 }, more: {} })
  expect(() => store.burn.buy(bigger)).toThrow('Not enough Burn')
  store.burn.checkTown(townOf(plant, 'oak', 'oak'))
  expect(() => store.burn.checkTown(townOf(plant, 'oak', plant))).toThrow('Not enough of this')
  expect(() => store.burn.checkTown(townOf(third))).toThrow('not bought')
  store.town.save(townOf(plant, 'pine', bigger, bigger, third))
  rmSync(join(root, 'burn.json'))
  reopen()
  expect(store.burn.load()).toEqual({ burn: burnRules.gift, owned: [plant, bigger, third], pieces: { [plant]: 1, [bigger]: 2, [third]: 1 }, more: {} })
  store.burn.checkTown(townOf(plant, 'pine', bigger, bigger, third))
})

test('a street style is drawn only after it was bought, and a deleted one becomes a free street', () => {
  const [style, other] = pavingNames
  const paved = (...names: string[]): Town => ({ ...townOf(), map: { ...map, decor: [], roads: names.map((name, i) => [i, name as Street]) } })
  saveBurn(offers[style].price)
  store.burn.checkTown(paved(...freeStreets))
  expect(() => store.burn.checkTown(paved('sand', style))).toThrow('not bought')
  expect(store.burn.buy(style)).toEqual({ burn: 0, owned: [style], pieces: {}, more: { [style]: streetPack } })
  store.burn.checkTown(paved(style, 'sand', style))
  expect(() => store.burn.checkTown(paved(other))).toThrow('not bought')
  store.town.save(paved(style, 'brick', other))
  const file = join(root, 'town.json')
  writeFileSync(file, readFileSync(file, 'utf8').replace(`"${style}"`, '"gone"'))
  rmSync(join(root, 'burn.json'))
  reopen()
  expect(store.problems()).toEqual([])
  expect(store.town.load()?.map.roads).toEqual([[0, freeStreets[0]], [1, 'brick'], [2, other]])
  expect(store.burn.load()).toEqual({ burn: burnRules.gift, owned: [other], pieces: {}, more: { [other]: streetPack } })
})

test('what was bought for beside a house is still yours, as a decoration', () => {
  const old = sceneryNames.filter((item) => placeOf(item) !== item)
  saveBurn(20, ['lamp', ...old, 'barrel'])
  expect(store.problems()).toEqual([])
  expect(store.burn.load()).toEqual({ burn: 20, owned: old, pieces: Object.fromEntries(old.map((item) => [item, 1])), more: {} })
  store.burn.checkTown(townOf(...old.map(placeOf), 'lamp', 'barrel'))
  saveBurn(20)
  for (const item of old) expect(() => store.burn.checkTown(townOf(placeOf(item))), item).toThrow('not bought')
})

test('an agent design is worn only after it was bought, and what an agent wears is yours', () => {
  const [design] = designNames
  saveBurn(offers[design].price)
  expect(() => store.burn.check(design)).toThrow('not bought')
  for (const kind of freeKinds) store.burn.check(kind)
  expect(store.burn.buy(design)).toEqual({ burn: 0, owned: [design], pieces: {}, more: {} })
  saveBurn(5000, [design])
  expect(() => store.burn.buy(design)).toThrow('yours already')
  store.burn.check(design)
  store.agents.create({ ...draft('Ann', 0), kind: design })
  rmSync(join(root, 'burn.json'))
  reopen()
  expect(store.burn.load()).toEqual({ burn: burnRules.gift, owned: [design], pieces: {}, more: {} })
})

test('the main character is kept, and the one you play as is yours', () => {
  const [hero] = heroNames
  saveBurn(offers[hero].price)
  expect(() => store.burn.check(hero)).toThrow('not bought')
  store.burn.check('player')
  expect(store.burn.buy(hero)).toEqual({ burn: 0, owned: [hero], pieces: {}, more: {} })
  store.me.save([['Rest', true]], hero)
  rmSync(join(root, 'burn.json'))
  reopen()
  expect(store.me.load()).toEqual({ notes: [], tasks: [['Rest', true]], hero })
  expect(store.burn.load().owned).toEqual([hero])
  const path = join(root, 'me', 'me.json')
  writeFileSync(path, readFileSync(path, 'utf8').replace(`"${hero}"`, '"gone"'))
  reopen()
  expect(store.problems()).toEqual([])
  expect(store.me.load()).toEqual({ notes: [], tasks: [['Rest', true]], hero: 'player' })
})

test('an agent whose design is gone from the app gets a free look', () => {
  const [design] = designNames
  const { id } = store.agents.create({ ...draft('Ann', 0), kind: design })
  store.close()
  const path = join(root, 'agents', id, 'agent.json')
  writeFileSync(path, readFileSync(path, 'utf8').replace(`"${design}"`, '"gone"'))
  store = openStore(root)
  expect(store.problems()).toEqual([])
  expect(store.agents.list()[0]).toMatchObject({ name: 'Ann', kind: freeKinds[0] })
})

test('an item that is gone from the app takes nothing else with it', () => {
  const { id } = store.agents.create(draft('Ann', 0))
  const channel = store.channels.create({ name: 'Team', about: '', color: '#f0503f', style: firstStyle, members: [id], lead: id })
  store.town.save(townOf('oak', plant))
  store.close()
  const change = (path: string, from: string) => writeFileSync(path, readFileSync(path, 'utf8').replace(`"${from}"`, '"gone"'))
  change(join(root, 'town.json'), plant)
  writeFileSync(join(root, 'burn.json'), JSON.stringify({ version: 1, burn: 700, owned: ['gone', plant] }))
  const db = new DatabaseSync(join(root, 'openworld.sqlite'))
  db.exec("UPDATE channels SET style = 'gone'")
  db.close()
  store = openStore(root)
  expect(store.problems()).toEqual([])
  expect(store.burn.load()).toEqual({ burn: 700, owned: [plant], pieces: { [plant]: 1 }, more: {} })
  expect(store.town.load()?.map.decor).toEqual([[0, 'oak']])
  expect(store.agents.list()[0]).toMatchObject({ name: 'Ann' })
  expect(store.channels.list()[0]).toEqual(channel)
})

test('a decoration can be bought again, and each one stands in the town once', () => {
  saveBurn(offers[plant].price * 3)
  store.burn.buy(plant)
  expect(store.burn.buy(plant).pieces).toEqual({ [plant]: 2 })
  store.burn.checkTown(townOf(plant, 'oak', plant))
  expect(() => store.burn.checkTown(townOf(plant, plant, plant))).toThrow('Not enough of this')
  reopen()
  expect(store.burn.load()).toEqual({ burn: offers[plant].price, owned: [plant], pieces: { [plant]: 2 }, more: {} })
})

test('a town from before the change keeps every decoration', () => {
  const many = (n: number, item: Decor) => townOf(...Array<Decor>(n).fill(item))
  store.town.save(many(340, plant))
  saveBurn(20, [plant, bigger])
  expect(store.burn.load().pieces).toEqual({ [plant]: 340, [bigger]: 1 })
  store.burn.checkTown(many(340, plant))
  store.town.save(many(2, plant))
  reopen()
  expect(store.burn.load().pieces).toEqual({ [plant]: 340, [bigger]: 1 })
  store.burn.checkTown(many(decorLimits.shop, plant))
  expect(() => store.burn.checkTown(many(decorLimits.shop + 1, plant))).toThrow('Too many things')
})

test('simple decorations and streets have a number too, and more are bought in packs', () => {
  const paved = (n: number, street: Street): Town => ({ ...townOf(), map: { ...map, decor: [], roads: Array.from({ length: n }, (_, i) => [i, street] as [number, Street]) } })
  const many = (n: number, item: Decor) => townOf(...Array<Decor>(n).fill(item))
  const { base, pack, price } = supplies.pine
  saveBurn(price)
  store.burn.checkTown(many(base, 'pine'))
  expect(() => store.burn.checkTown(many(base + 1, 'pine'))).toThrow('Not enough of this')
  expect(store.burn.more('pine')).toEqual({ burn: 0, owned: [], pieces: {}, more: { pine: pack } })
  store.burn.checkTown(many(base + pack, 'pine'))
  expect(() => store.burn.checkTown(many(base + pack + 1, 'pine'))).toThrow('Not enough of this')
  for (const item of freeSupplies) expect(() => store.burn.more(item), item).toThrow('Not enough Burn')
  store.burn.checkTown(paved(supplies.sand.base, 'sand'))
  expect(() => store.burn.checkTown(paved(supplies.sand.base + 1, 'sand'))).toThrow('Not enough of this')
  reopen()
  expect(store.burn.load().more).toEqual({ pine: pack })
})

test('a street style is bought again for more squares', () => {
  const [style] = pavingNames
  const paved = (n: number): Town => ({ ...townOf(), map: { ...map, decor: [], roads: Array.from({ length: n }, (_, i) => [i, style] as [number, Street]) } })
  saveBurn(packOf(style).price * 2)
  store.burn.buy(style)
  store.burn.checkTown(paved(streetPack))
  expect(() => store.burn.checkTown(paved(streetPack + 1))).toThrow('Not enough of this')
  expect(store.burn.buy(style)).toEqual({ burn: 0, owned: [style], pieces: {}, more: { [style]: streetPack * 2 } })
  store.burn.checkTown(paved(streetPack * 2))
})

test('a town from before the numbers keeps all its trees and streets', () => {
  const [style, unused] = pavingNames
  const trees = supplies.oak.base + 70
  const old: Town = { ...townOf(), map: { ...map, decor: Array.from({ length: trees }, (_, i) => [i, 'oak'] as [number, Decor]), roads: Array.from({ length: 900 }, (_, i) => [1000 + i, style] as [number, Street]) } }
  store.town.save(old)
  saveBurn(20, [style, unused])
  const more = { oak: 70, [style]: 900, [unused]: streetPack }
  expect(store.burn.load().more).toEqual(more)
  store.burn.checkTown(old)
  store.town.save(townOf('oak'))
  reopen()
  expect(store.burn.load().more).toEqual(more)
  store.burn.checkTown(old)
})

test('damaged Burn is set aside and told', () => {
  quiet()
  writeFileSync(join(root, 'burn.json'), '{"version":1,"burn":-5,"owned":[]}')
  reopen()
  expect(store.burn.load().burn).toBe(burnRules.gift)
  expect(store.problems()[0]).toMatch(/^Your Burn could not be read/)
  expect(files().some((name) => name.startsWith('burn.json.broken-'))).toBe(true)
})

test('attached files are saved beside the agent, also under the same name, and survive a restart', () => {
  const { id } = store.agents.create(draft('Ann', 0))
  const thread = { kind: 'agent', id } as const
  const view = new Uint8Array([7, 7])
  const one = store.say(thread, '', [{ name: 'fox.png', bytes: new Uint8Array([1]), view }, { name: 'fox.png', bytes: new Uint8Array([2, 2]), view: null }])
  reopen()
  const [message] = store.readMessages(thread, null).messages
  expect(message.files).toEqual(one.files)
  expect(message.files?.map(({ path, size, picture }) => [path, size, picture])).toEqual([['attachments/fox.png', 1, true], ['attachments/fox-2.png', 2, false]])
  expect([...readFileSync(join(root, 'agents', id, 'workspace', 'attachments', 'fox-2.png'))]).toEqual([2, 2])
  expect(store.pictures([one.id]).map(({ path, data }) => [path, [...data]])).toEqual([['attachments/fox.png', [7, 7]]])
  expect([...store.picture(message.files![0].id)!]).toEqual([7, 7])
  expect([store.picture(message.files![1].id), store.picture(999)]).toEqual([null, null])
})

test('the photo of an agent survives a restart and Undo, and goes away with the agent', () => {
  const { id } = store.agents.create(draft('Ann', 0))
  const shown = () => store.photos.list().map(({ agent, picture }) => [agent, [...picture]])
  store.photos.save(id, new Uint8Array([1]))
  store.photos.save(id, new Uint8Array([2, 2]))
  store.deleteAgents([id])
  reopen()
  store.restoreAgents([{ id, slot: 0 }])
  expect(shown()).toEqual([[id, [2, 2]]])
  store.deleteAgents([id], Date.now() - 2 * keepFor)
  reopen()
  expect(shown()).toEqual([])
})

test('files of a channel go to the shared folder, and its last line names them', () => {
  const { id } = store.agents.create(draft('Ann', 0))
  const channel = store.channels.create({ name: 'Team', about: '', color: '#f0503f', style: firstStyle, members: [id], lead: id })
  const said = store.say({ kind: 'channel', id: channel.id }, '', [{ name: 'plan.txt', bytes: new Uint8Array([1]), view: null }])
  expect(existsSync(said.files![0].path)).toBe(true)
  expect(said.files![0].path).toBe(join(root, 'shared', 'attachments', 'plan.txt'))
  expect(store.channels.list()[0].last?.text).toBe('plan.txt')
})

test('usage is counted for each of the last 60 days, and today is the last one', () => {
  const now = new Date(2026, 11, 31, 15)
  const use = (tokens: number, ...at: [number, number, number, number?]) => store.records.use({ agent: null, message: null, chain: null, kind: 'answer', provider: 'claude', model: 'small', read: tokens, cached: 0, written: 1, usd: 0.5, ms: 1 }, new Date(...at).getTime())
  use(9, 2026, 11, 31)
  use(19, 2026, 11, 31, 14)
  use(4, 2026, 11, 30, 23)
  use(6, 2026, 10, 2)
  use(99, 2026, 10, 1, 23)
  const { days } = store.records.report(now)
  expect(days).toHaveLength(60)
  expect(days.at(-1)).toEqual({ answers: 2, tokens: 30, usd: 1 })
  expect(days.at(-2)).toEqual({ answers: 1, tokens: 5, usd: 0.5 })
  expect(days[0]).toEqual({ answers: 1, tokens: 7, usd: 0.5 })
  expect(days.reduce((sum, day) => sum + day.answers, 0)).toBe(4)
})
