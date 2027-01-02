import { isAbsolute } from 'node:path'
import {
  type AgentKind, type AgentChanges, type Hero, type Line, type MapSnapshot, type Memory, type Mind, type Mine, type Model, type NewAgent, type NewChannel, type Owner, type Seen, type Sending, type SkillText, type Spot, type Terminal, type Thread, type Town,
  agentKinds, decorNames, freeKinds, freeStreets, heroKinds, limits, ownTerminal, pairOf, stepLimits, streetNames, terminalModes, times, townMind
} from '../../shared/town'
import { type Fill, type Group, type Settings, type Way, atOnceLimits, budgetLimits, groupLimits, listSizes, newSettings, pictures, textNames, views, ways } from '../../shared/agent-events'
import { webAddress } from '../../shared/link'
import { type Good, type More, type Pieces, goodNames, sceneryNames, styleNames } from '../../shared/shop'
import { type FreeSupply, freeSupplies, suppliedNames } from '../../shared/supplies'
import { agentId, channelId } from './ids'

/** Turns something unknown into a T, or throws and says where it went wrong. Unknown fields are dropped. */
export type Check<T> = (value: unknown, at?: string) => T

export class BadData extends Error {}
const fail = (at: string, want: string): never => { throw new BadData(`${at} must be ${want}`) }

export const text = (max = Infinity): Check<string> => (value, at = 'value') =>
  typeof value === 'string' && value.length <= max ? value : fail(at, `text of at most ${max} characters`)

/** Text that is not blank. Spaces around it are cut off. */
export const filled = (max = Infinity): Check<string> => (value, at = 'value') =>
  text(max)(value, at).trim() || fail(at, 'filled in')

/** One line without control characters, such as a name. */
export const line = (max: number): Check<string> => (value, at = 'value') => {
  const good = filled(max)(value, at)
  return /\p{Cc}/u.test(good) ? fail(at, 'one line') : good
}

export const flag: Check<boolean> = (value, at = 'value') => (typeof value === 'boolean' ? value : fail(at, 'true or false'))

export const whole = (min: number, max: number): Check<number> => (value, at = 'value') =>
  Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max ? (value as number) : fail(at, `a whole number from ${min} to ${max}`)

/** Any number, such as an amount of money. */
export const amount = (min: number, max: number): Check<number> => (value, at = 'value') =>
  typeof value === 'number' && value >= min && value <= max ? value : fail(at, `a number from ${min} to ${max}`)

export const oneOf = <const T extends string | number>(options: readonly T[]): Check<T> => (value, at = 'value') =>
  options.find((option) => option === value) ?? fail(at, `one of ${options.join(', ')}`)

export const match = (pattern: RegExp, what: string): Check<string> => (value, at = 'value') =>
  typeof value === 'string' && pattern.test(value) ? value : fail(at, what)

export const maybe = <T>(check: Check<T>): Check<T | null> => (value, at) => (value === null ? null : check(value, at))

/** Something older files do not have yet. */
export const orElse = <T>(check: Check<T>, other: () => T): Check<T> => (value, at) => (value === undefined ? other() : check(value, at))

export const listOf = <T>(check: Check<T>, max = Infinity): Check<T[]> => (value, at = 'value') =>
  Array.isArray(value) && value.length <= max ? value.map((item: unknown, i) => check(item, `${at}[${i}]`)) : fail(at, `a list of at most ${max}`)

export const tuple = <T extends unknown[]>(...checks: { [K in keyof T]: Check<T[K]> }): Check<T> => (value, at = 'value') =>
  Array.isArray(value) && value.length === checks.length ? (checks.map((check, i) => check(value[i], `${at}[${i}]`)) as T) : fail(at, `a list of ${checks.length}`)

type Shape<T> = { [K in keyof T]-?: Check<T[K]> }
const fieldsOf = (value: unknown, at: string): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : fail(at, 'an object')

export const shape = <T extends object>(checks: Shape<T>): Check<T> => (value, at = 'value') => {
  const fields = fieldsOf(value, at)
  return Object.fromEntries(Object.entries<Check<unknown>>(checks).map(([name, check]) => [name, check(fields[name], `${at}.${name}`)])) as T
}

/** Like `shape`, but every field may be missing. */
export const partial = <T extends object>(checks: Shape<T>): Check<Partial<T>> => (value, at = 'value') => {
  const fields = fieldsOf(value, at)
  return Object.fromEntries(Object.entries<Check<unknown>>(checks).filter(([name]) => fields[name] !== undefined).map(([name, check]) => [name, check(fields[name], `${at}.${name}`)])) as Partial<T>
}

const unique = <T>(check: Check<T[]>): Check<T[]> => (value, at = 'value') => {
  const list = check(value, at)
  return new Set(list).size === list.length ? list : fail(at, 'without repeats')
}

const bytes = (max: number): Check<Uint8Array> => (value, at = 'value') =>
  value instanceof Uint8Array && value.length <= max ? value : fail(at, `at most ${max} bytes`)

export const sound = (max: number): Check<Float32Array> => (value, at = 'value') =>
  value instanceof Float32Array && value.length > 0 && value.length <= max && value.every((one) => Math.abs(one) <= 8) ? value : fail(at, `sound of at most ${max} samples`)

const webpOf = (max: number): Check<Uint8Array> => (value, at = 'value') => {
  const view = bytes(max)(value, at)
  const word = (from: number): string => String.fromCharCode(...view.subarray(from, from + 4))
  return word(0) === 'RIFF' && word(8) === 'WEBP' ? view : fail(at, 'a WebP picture')
}

const sending = shape<Sending>({ name: filled(1000), bytes: bytes(limits.file), view: maybe(webpOf(limits.view)) })

export const newMessage = (id: Check<string>): Check<{ id: string; text: string; files: Sending[] }> => (value, at = 'value') => {
  const message = shape<{ id: string; text: string; files: Sending[] }>({ id, text: text(limits.message), files: listOf(sending, limits.files) })(value, at)
  message.text = message.text.trim()
  if (!message.text && !message.files.length) fail(`${at}.text`, 'filled in')
  if (message.files.reduce((sum, one) => sum + one.bytes.length, 0) > limits.allFiles) fail(`${at}.files`, 'smaller')
  return message
}

export const color = match(/^#[0-9a-f]{6}$/i, 'a color')
export const anAgentId = match(agentId, 'an agent id')
export const aChannelId = match(channelId, 'a channel id')
/** An agent or a channel. */
export const aChatId: Check<string> = (value, at) => (typeof value === 'string' && channelId.test(value) ? value : anAgentId(value, at))
export const newPhoto = shape<{ agent: string; picture: Uint8Array }>({ agent: anAgentId, picture: webpOf(limits.photo) })
export const slot = whole(0, limits.agents - 1)
export const taskList = listOf(tuple<[string, boolean]>(text(), flag))
export const agentIds = unique(listOf(anAgentId, limits.agents))

const cell = whole(0, 80 * 64 - 1)
const spot = shape<Spot>({ x: whole(-200, 200), z: whole(-200, 200), turn: whole(0, 3) })
const ref = text(40)
const known = <T extends string>(names: readonly T[]) => (name: string): name is T => names.some((one) => one === name)
const map = shape<MapSnapshot>({
  kind: oneOf(['open-world-map']), version: oneOf([2]), auto: flag, own: flag,
  fed: listOf(ref, 1000), away: listOf(ref, 1000),
  roads: listOf(tuple(cell, oneOf(streetNames)), 80 * 64), decor: listOf(tuple(cell, oneOf(decorNames)), 80 * 64),
  homes: listOf(tuple(whole(-200, 200), whole(-200, 200), whole(0, 3)), limits.agents),
  sites: shape({ mine: spot, library: spot }), spots: listOf(tuple(ref, spot), 100)
})
export const town = shape<Town>({ map, time: oneOf(times), color })
export const savedTown: Check<Town> = (value, at = 'value') => {
  const fields = fieldsOf(value, at)
  const saved = fieldsOf(fields['map'], `${at}.map`)
  const decor = listOf(tuple<[number, string]>(cell, text(40)), 80 * 64)(saved['decor'], `${at}.map.decor`)
  const roads = listOf(tuple<[number, string]>(cell, text(40)), 80 * 64)(saved['roads'], `${at}.map.roads`)
  const paved = roads.map(([place, name]) => [place, known(streetNames)(name) ? name : freeStreets[0]])
  return town({ ...fields, map: { ...saved, roads: paved, decor: decor.filter(([, name]) => known(decorNames)(name)) } }, at)
}

/** Names that AI services give to themselves, their models and their thinking levels. */
export const providerId = match(/^[a-z][a-z0-9-]{0,30}$/, 'the name of an AI provider')
const model = shape<Model>({ provider: providerId, id: match(/^[\w.:/@[\]-]{1,100}$/, 'the name of a model') })
const thinking = match(/^[a-z0-9_-]{1,20}$/i, 'a thinking level')
export const mind = shape<Mind>({ model: maybe(model), thinking: maybe(thinking) })
export const fullPath: Check<string> = (value, at = 'value') => {
  const path = filled(limits.path)(value, at)
  return isAbsolute(path) && !/\p{Cc}/u.test(path) ? path : fail(at, 'a full path')
}
const seen = listOf(shape<Seen>({ path: fullPath, write: flag }), limits.seen)
export const terminal = shape<Terminal>({
  mode: oneOf(terminalModes), steps: maybe(whole(stepLimits.least, stepLimits.most)),
  see: (value, at = 'value') => {
    const list = seen(value, at)
    return new Set(list.map(({ path }) => path)).size === list.length ? list : fail(at, 'without repeats')
  }
})
const group = shape<Group>({ name: line(limits.name), chats: unique(listOf(aChatId, groupLimits.chats)), shut: flag })
export const settings = shape<Settings>({ model, thinking, atOnce: whole(atOnceLimits.least, atOnceLimits.most), budget: orElse(amount(budgetLimits.least, budgetLimits.most), () => newSettings().budget), opens: orElse(oneOf(['last', ...times]), () => newSettings().opens), text: orElse(oneOf(textNames), () => newSettings().text), picture: orElse(oneOf(pictures), () => newSettings().picture), view: orElse(oneOf(views), () => newSettings().view), list: orElse(oneOf(listSizes), () => newSettings().list), groups: orElse(listOf(group, groupLimits.groups), () => newSettings().groups) })
export const apiKey = match(new RegExp(`^[\\x21-\\x7e]{8,${limits.key}}$`), 'an API key')

/**
 * How conversations are made. One that was made in an older way is not continued: up to version 1, Claude
 * wrote the email address of the user into it.
 */
export const talkVersion = 2
/**
 * Where an agent's conversation is: the service's own name for it, and which messages it has heard.
 * `cost` is what the service counted for it so far, and `fill` how full it is. `forgot` are memories the
 * user removed or changed since the agent last listened.
 */
export interface Talk { session: { provider: string; id: string } | null; heard: number; since: number; cost: number; fill: Fill | null; forgot: string[]; version: number }
export const newTalk = (): Talk => ({ session: null, heard: 0, since: 0, cost: 0, fill: null, forgot: [], version: talkVersion })
const anId = whole(0, Number.MAX_SAFE_INTEGER)
export const talkState = shape<Talk>({ session: maybe(shape({ provider: providerId, id: line(200) })), heard: anId, since: anId, cost: orElse(amount(0, Infinity), () => 0), fill: orElse(maybe(shape<Fill>({ used: anId, size: anId })), () => null), forgot: orElse(listOf(text()), () => []), version: orElse(whole(1, 1000), () => 1) })

/** Locked API keys, by AI service. */
export const keyFile = shape<{ keys: Record<string, string> }>({
  keys: (value, at = 'keys') => Object.fromEntries(Object.entries(fieldsOf(value, at)).map(([name, locked]) => [providerId(name, at), filled()(locked, at)]))
})

export const way = oneOf(ways)
export const linkFile = shape<{ ways: Record<string, Way | null> }>({
  ways: (value, at = 'ways') => Object.fromEntries(Object.entries(fieldsOf(value, at)).map(([name, one]) => [providerId(name, at), maybe(way)(one, at)]))
})

const savedKind: Check<AgentKind> = (value, at) => {
  const name = text(40)(value, at)
  return known(agentKinds)(name) ? name : freeKinds[0]
}
/** The parts of an agent that live in `agent.json`. Lengths are free here: a person may have edited the file. */
export const agentFields = {
  kind: savedKind, name: line(200), color, trait: text(), slot: whole(-1, 1e6), mind: orElse(mind, townMind), terminal: orElse(terminal, ownTerminal), browser: orElse(flag, () => false),
  switches: taskList, tasks: taskList,
  routines: listOf(tuple<[string, string]>(text(), text()))
}
export interface BurnFile { burn: number; owned: Good[]; pieces: Pieces; more: More }
const countsOf = <T extends string>(names: readonly T[]): Check<Partial<Record<T, number>>> => (value, at = 'value') =>
  Object.fromEntries(Object.entries(fieldsOf(value ?? {}, at)).filter(([name]) => known(names)(name)).map(([name, count]) => [name, whole(1, Number.MAX_SAFE_INTEGER)(count, `${at}.${name}`)])) as Partial<Record<T, number>>
export const burnFile = shape<BurnFile>({ burn: whole(0, Number.MAX_SAFE_INTEGER), owned: (value, at) => unique(listOf(text(40)))(value, at).filter(known(goodNames)), pieces: countsOf(sceneryNames), more: countsOf(suppliedNames) })
export const oneLink = shape<{ url: string }>({ url: (value, at = 'value') => webAddress(text(2000)(value, at)) ?? fail(at, 'the address of a web page') })
export const oneGood = shape<{ item: Good }>({ item: oneOf(goodNames) })
export const oneSupply = shape<{ item: FreeSupply }>({ item: oneOf(freeSupplies) })

/** Before Phase 6 an agent's skills were lines in `agent.json`. */
export const skillLines = orElse(listOf(tuple<[string, number]>(text(), whole(0, 100))), () => [])
/** Skills that are turned off. */
export const offList = orElse(listOf(text()), () => [])

const typed = { kind: oneOf(agentKinds), name: line(limits.name), color, trait: text(limits.line), instructions: filled(limits.instructions), mind, terminal, browser: flag }
export const newAgent = shape<NewAgent>({ ...typed, slot })
const shortTasks = listOf(tuple<[string, boolean]>(text(limits.message), flag), 1000)
export const agentChanges: Check<AgentChanges> = partial<Required<AgentChanges>>({
  ...typed, switches: shortTasks, tasks: shortTasks,
  routines: listOf(tuple<[string, string]>(text(limits.message), text(limits.message)), 1000)
})

const savedHero: Check<Hero> = (value) => heroKinds.find((kind) => kind === value) ?? 'player'
export const ownThings = shape<Omit<Mine, 'notes'>>({ tasks: shortTasks, hero: oneOf(heroKinds) })
/** What `me.json` holds. `skills` are lines from before Phase 6. */
export interface OwnLists { skills: string[]; skillsOff: string[]; tasks: [string, boolean][]; hero: Hero }
export const mineFile = shape<OwnLists>({ skills: orElse(listOf(text()), () => []), skillsOff: offList, tasks: taskList, hero: savedHero })

/** Ids of notes and skills are names of files. They only ever pick one that is there. */
const fileId = text(255)
export const anOwner: Check<Owner> = (value, at) => (value === 'me' ? value : anAgentId(value, at))
export const oneNote = shape<{ id: string }>({ id: fileId })
export const newNote = shape<{ text: string }>({ text: filled(limits.note) })
export const changedNote = shape<{ id: string; text: string }>({ id: fileId, text: filled(limits.note) })
export const oneMemory = shape<{ agent: string; id: string }>({ agent: anAgentId, id: fileId })
export const newMemory = shape<{ agent: string; text: string; essential: boolean }>({ agent: anAgentId, text: filled(limits.memory), essential: flag })
/** Memories from before Phase 6 could be as long as a note, and stay so. */
export const changedMemory = shape<{ agent: string } & Memory>({ agent: anAgentId, id: fileId, text: filled(limits.note), essential: flag })
export const oneSkill = shape<{ place: Owner; id: string }>({ place: anOwner, id: fileId })
export const skillText = { name: line(limits.skillName), about: line(limits.skillAbout), text: filled(limits.skill) } satisfies Shape<SkillText>
export const changedSkill = shape<SkillText & { place: Owner; id: string | null }>({ ...skillText, place: anOwner, id: maybe(fileId) })
export const skillSwitch = shape<{ owner: Owner; place: Owner; id: string; on: boolean }>({ owner: anOwner, place: anOwner, id: fileId, on: flag })
export const oneFile = shape<{ id: number }>({ id: anId })

const channelFields = { name: line(limits.name), about: text(limits.about), color, style: oneOf(styleNames), members: unique(listOf(anAgentId, limits.members)), lead: maybe(anAgentId) }
const leadIsMember = <T extends NewChannel>(check: Check<T>): Check<T> => (value, at = 'value') => {
  const good = check(value, at)
  return good.lead === null || good.members.includes(good.lead) ? good : fail(`${at}.lead`, 'a member')
}
export const newChannel = leadIsMember(shape<NewChannel>(channelFields))
export const changedChannel = leadIsMember(shape<NewChannel & { id: string }>({ id: aChannelId, ...channelFields }))

export const thread: Check<Thread> = (value, at = 'thread') => {
  const { kind, id } = shape<Thread>({ kind: oneOf(['agent', 'channel', 'pair']), id: text(40) })(value, at)
  if (kind === 'pair') return pairOf(...tuple<[string, string]>(anAgentId, anAgentId)(id.split('.'), `${at}.id`))
  return { kind, id: (kind === 'agent' ? anAgentId : aChannelId)(id, `${at}.id`) }
}

/** The save Phase 2 kept in browser storage. Its agents had other ids, and all chats were inside it. */
export interface OldTown {
  map: MapSnapshot
  time: Town['time']
  mine: { notes: string[]; skills: string[]; tasks: [string, boolean][]; color: string }
  residents: (Omit<NewAgent, 'mind' | 'terminal' | 'browser'> & { id: string })[]
  channels: { id: string; name: string; about: string; color: string; members: string[]; lead: string | null; talk: Line[] }[]
  profiles: [string, OldProfile][]
}
interface OldProfile { switches: [string, boolean][]; memory: string[]; skills: [string, number][]; tasks: [string, boolean][]; routines: [string, string][]; talk: Line[] }
const talk = listOf(shape<Line>({ who: text(), name: text(), text: text() }))
const { kind, name, trait, switches, tasks, routines } = agentFields
export const oldTown = shape<OldTown & { version: 1 }>({
  version: oneOf([1]), map, time: oneOf(times),
  mine: shape({ notes: listOf(text()), skills: listOf(text()), tasks: taskList, color }),
  residents: listOf(shape({ id: text(), kind, name, color, trait, slot, instructions: text() }), limits.agents),
  channels: listOf(shape({ id: aChannelId, name, about: text(), color, members: unique(listOf(text(), limits.members)), lead: maybe(text()), talk }), limits.channels),
  profiles: listOf(tuple<[string, OldProfile]>(text(), shape<OldProfile>({ switches, memory: listOf(text()), skills: skillLines, tasks, routines, talk: (value, at) => (value === undefined ? [] : talk(value, at)) })))
})
