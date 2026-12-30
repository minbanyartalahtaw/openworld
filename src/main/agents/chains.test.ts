import { firstStyle } from '../../shared/shop'
import { newSettings } from '../../shared/agent-events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { IpcEvent, IpcEvents } from '../../shared/ipc'
import { type Thread, askFirst, pairOf } from '../../shared/town'
import { type Store, openStore } from '../store'
import { FakeProvider } from './fake'
import { ProviderTrouble, type Step, type Turn } from './provider'
import { Providers } from './providers'
import { Runner } from './runner'

let root: string
let store: Store
let runner: Runner
let fake: FakeProvider
let events: { [E in IpcEvent]: { event: E; payload: IpcEvents[E] } }[IpcEvent][]

/** What an agent does in one turn. The text is its answer. */
type Play = (turn: Turn, tell: (to: string, text?: string) => Promise<string>, n: number) => Promise<string> | string

/** Every agent plays its own part, by name. `n` counts its turns. */
const start = (plays: Record<string, Play>, { atOnce = 3, budget = 1, usd = 0 } = {}) => {
  const turns = new Map<string, number>()
  fake = new FakeProvider(async function* (turn): AsyncGenerator<Step> {
    const name = whose(turn)
    const n = (turns.get(name) ?? 0) + 1
    turns.set(name, n)
    if (turn.keep) {
      fake.sessions.add(name)
      yield { type: 'session', id: name }
    }
    const tell = async (to: string, text = `Please help, ${to}`) => (await turn.tools.find((one) => one.name === 'message_agent')!.call({ to, text })).text
    const text = await plays[name](turn, tell, n)
    if (usd) yield { type: 'cost', usd, total: turn.spent + usd, read: 100, cached: 0, written: 10 }
    if (text) yield { type: 'text', text }
  })
  events = []
  store.settings.save({ ...newSettings(), model: { provider: 'fake', id: 'small' }, thinking: 'low', atOnce, budget })
  runner = new Runner(store, new Providers([fake], store.keys, store.links), (event, payload) => { events.push({ event, payload } as (typeof events)[number]) }, 'Open World')
}
const whose = (turn: Turn) => /^You are (\w+)/.exec(turn.system)?.[1] ?? 'summary'
const turnsOf = (name: string) => fake.turns.filter((turn) => whose(turn) === name)
const of = <E extends IpcEvent>(name: E) => events.flatMap((one) => (one.event === name ? [one.payload as IpcEvents[E]] : []))

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'openworld-chain-'))
  store = openStore(root)
  store.links.set('fake', 'account')
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  store.close()
  rmSync(root, { recursive: true })
})

const agent = (name: string) => store.agents.create({ kind: 'logo', name, color: '#f0503f', beside: null, trait: 'Your agent', slot: store.agents.list().length, instructions: `I am ${name}.`, mind: { model: null, thinking: null }, terminal: { mode: 'off', see: [], steps: null }, browser: false }).id
const names = () => new Map(store.agents.people().map((one) => [one.id, one.name]))
const said = (thread: Thread) => store.readMessages(thread, null).messages.map((m) => [names().get(m.who) ?? m.who, m.text])
const chat = (id: string) => said({ kind: 'agent', id })
const kinds = (id: string) => store.records.activity(id).map((one) => one.kind).reverse()
/** Waits until nobody works and nobody waits. */
const quiet = () => vi.waitFor(() => {
  expect(runner.live().agents.filter(([, live]) => live.status !== 'error')).toEqual([])
  expect(runner.live().chains).toEqual([])
  expect([...clockwork()]).toEqual([])
})
const clockwork = () => (runner as unknown as { chains: Set<unknown> }).chains
const door = () => {
  let open = () => {}
  const opened = new Promise<void>((resolve) => { open = resolve })
  return { open: () => open(), opened }
}
const stopped = (turn: Turn) => new Promise<never>((_, reject) => turn.signal.addEventListener('abort', () => reject(new Error('stopped')), { once: true }))

/** Ann asks everybody in `to`, then puts their answers together. */
const boss = (...to: string[]): Play => async (turn, tell) => {
  if (turn.prompt.includes('<reply')) return `Together: ${[...turn.prompt.matchAll(/<reply from="(\w+)"[^>]*>\n([^]*?)\n<\/reply>/g)].map(([, who, text]) => `${who} ${text}`).join(', ')}`
  for (const one of to) await tell(one)
  return `I asked ${to.join(' and ')}.`
}

test('an agent asks another one, ends its turn, and is woken by the answer', async () => {
  const bo = door()
  start({ Ann: boss('Bo'), Bo: async () => { await bo.opened; return 'Red' } }, { usd: 0.01 })
  const [a, b] = [agent('Ann'), agent('Bo')]
  runner.send(a, 'Which colour does Bo like?')
  await vi.waitFor(() => expect(turnsOf('Bo')).toHaveLength(1))
  await vi.waitFor(() => expect(chat(a)).toHaveLength(2))
  // Ann waits, but she does not work.
  expect(runner.live().agents.map(([id]) => id)).toEqual([b])
  expect(runner.live().chains).toMatchObject([{ root: { kind: 'agent', id: a }, waiting: [{ who: a, on: [b] }] }])
  bo.open()
  await quiet()
  expect(chat(a)).toEqual([['player', 'Which colour does Bo like?'], ['Ann', 'I asked Bo.'], ['Ann', 'Together: Bo Red']])
  expect(said(pairOf(b, a))).toEqual([['Ann', 'Please help, Bo'], ['Bo', 'Red']])
  expect(chat(b)).toEqual([])
  expect(of('agent:walk')).toEqual([{ from: a, to: b, purpose: 'deliver' }, { from: b, to: a, purpose: 'return' }])
  expect([kinds(a), kinds(b)]).toEqual([['asked', 'got_reply'], ['was_asked', 'answered']])
  // Bo sees the question and nothing of the chat. Only Ann's own chat is one conversation that goes on.
  const [asked] = turnsOf('Bo')
  expect(asked.prompt).toContain('Please help, Bo')
  expect(asked.prompt).not.toContain('Which colour')
  expect([asked.keep, asked.session]).toEqual([false, null])
  expect(turnsOf('Ann').map((turn) => [turn.keep, turn.session])).toEqual([[true, null], [true, 'Ann']])
  expect(turnsOf('Ann')[1].spent).toBeCloseTo(0.01)
  expect(store.agents.brief(b).talk.session).toBeNull()
  expect(store.records.report().today).toMatchObject({ answers: 3, tokens: 330 })
  expect(store.readMessages({ kind: 'agent', id: a }, null).messages[2].use).toMatchObject({ model: 'small', tokens: 110, usd: 0.01 })
  // The log says who and when, never what.
  const db = (store.records as unknown as { db: { prepare: (sql: string) => { all: () => object[] } } }).db
  expect(JSON.stringify(db.prepare('SELECT * FROM events').all())).not.toMatch(/Red|help/)
})

test('it also works when only one agent may work at a time', async () => {
  start({ Ann: boss('Bo', 'Cy'), Bo: async (turn, tell) => (turn.prompt.includes('<reply') ? 'Bo and Cy' : (await tell('Cy'), '')), Cy: () => 'Cy' }, { atOnce: 1 })
  const [a, b, c] = ['Ann', 'Bo', 'Cy'].map(agent)
  runner.send(a, 'Go')
  await quiet()
  expect(chat(a).at(-1)).toEqual(['Ann', 'Together: Cy Cy, Bo Bo and Cy'])
  // A turn that only sends says nothing of its own.
  expect(said(pairOf(b, c)).map(([who]) => who)).toEqual(['Bo', 'Cy'])
  expect(said(pairOf(a, b)).map(([who]) => who)).toEqual(['Ann', 'Bo'])
})

test('an agent that asked several is woken once, with all answers', async () => {
  const cy = door()
  start({ Ann: boss('Bo', 'Cy'), Bo: () => 'Red', Cy: async () => { await cy.opened; return 'Blue' } })
  const [a] = ['Ann', 'Bo', 'Cy'].map(agent)
  runner.send(a, 'Go')
  await vi.waitFor(() => expect(of('agent:walk').filter((walk) => walk.purpose === 'return')).toHaveLength(1))
  expect(turnsOf('Ann')).toHaveLength(1)
  cy.open()
  await quiet()
  expect(turnsOf('Ann')).toHaveLength(2)
  expect(chat(a).at(-1)).toEqual(['Ann', 'Together: Bo Red, Cy Blue'])
})

test('work never goes straight back, to oneself, or to somebody who is not there', async () => {
  const heard: string[] = []
  start({
    Ann: async (turn, tell) => {
      if (turn.prompt.includes('<reply')) return 'Done'
      heard.push(await tell('Ann'), await tell('Nobody'), await tell('bo'))
      return ''
    },
    Bo: async (_, tell) => { heard.push(await tell('Ann')); return 'Mine' }
  })
  const [a, b] = ['Ann', 'Bo', 'Cy'].map(agent)
  runner.send(a, 'Go')
  await quiet()
  // Bo is not even told that he could write to Ann.
  expect(turnsOf('Bo')[0].system).not.toContain('- Ann')
  expect(heard).toEqual([
    'Not sent: you cannot write to yourself.', 'Not sent: there is no agent called "Nobody". You can write to: Bo, Cy.',
    'Sent to Bo. Their answer will come to you as a new message.', 'Not sent: Ann asked you for this. Your answer goes to them by itself, so just write it.'
  ])
  expect(chat(a)).toEqual([['player', 'Go'], ['note', 'Bo wanted to hand the work straight back to Ann. That message was not sent.'], ['Ann', 'Done']])
  expect(kinds(b)).toContain('stopped')
})

test('the fifth time work is passed on is refused, and you are told once', async () => {
  const line = ['Ann', 'Bo', 'Cy', 'Di', 'Ed', 'Flo']
  let last = ''
  const pass = (next: string): Play => async (turn, tell) => {
    if (turn.prompt.includes('<reply')) return 'Got it'
    last = await tell(next)
    return last.startsWith('Sent') ? '' : 'Too far'
  }
  start(Object.fromEntries(line.map((name, i) => [name, pass(line[i + 1] ?? 'Ann')])))
  const [a, , , , e, f] = line.map(agent)
  runner.send(a, 'Pass it on')
  await quiet()
  expect(last).toMatch(/passed on too many times/)
  expect(turnsOf('Flo')).toHaveLength(0)
  expect(chat(a)).toEqual([['player', 'Pass it on'], ['note', 'Stopped passing this on: agents may hand the same work on 4 times. Ed could not ask Flo.'], ['Ann', 'Got it']])
  expect(store.records.activity(e).find((one) => one.kind === 'stopped')).toMatchObject({ why: 'hops', other: { id: f, name: 'Flo' } })
})

test('the same two agents write to each other only twice for one message of yours', async () => {
  const heard: string[] = []
  start({ Ann: async (_, tell, n) => { heard.push((await tell('Bo')).slice(0, 8)); return n < 3 ? '' : 'Enough' }, Bo: () => 'Hm' })
  const [a] = ['Ann', 'Bo'].map(agent)
  runner.send(a, 'Ask again and again')
  await quiet()
  expect(heard).toEqual(['Sent to ', 'Sent to ', 'Not sent'])
  expect(turnsOf('Bo')).toHaveLength(2)
  // A new message of yours starts to count again.
  runner.send(a, 'Once more')
  await quiet()
  expect(turnsOf('Bo')).toHaveLength(4)
})

test('a chain that costs too much stops with a note', async () => {
  start({ Ann: boss('Bo'), Bo: async (turn, tell) => (turn.prompt.includes('<reply') ? 'Never' : (await tell('Cy'), '')), Cy: () => 'Cy' }, { budget: 0.5, usd: 0.3, atOnce: 1 })
  const [a] = ['Ann', 'Bo', 'Cy'].map(agent)
  runner.send(a, 'Go')
  await quiet()
  expect(fake.turns.map(whose)).toEqual(['Ann', 'Bo'])
  expect(fake.turns.map((turn) => turn.budget)).toEqual([0.5, expect.closeTo(0.2)])
  expect(chat(a).at(-1)).toEqual(['note', 'Stopped: this reached your limit of $0.50 for one message. You can change the limit in App Settings.'])
})

test('a single answer that reaches the limit keeps its text', async () => {
  start({ Ann: () => '' })
  fake = new FakeProvider(async function* () {
    await Promise.resolve()
    yield { type: 'text', text: 'Half' }
    throw new ProviderTrouble('budget', 'x')
  })
  runner = new Runner(store, new Providers([fake], store.keys, store.links), () => {}, 'Open World')
  const a = agent('Ann')
  runner.send(a, 'Go')
  await quiet()
  expect(chat(a).map(([who]) => who)).toEqual(['player', 'Ann', 'note'])
  expect(runner.live().agents).toEqual([])
})

test('after ten minutes the agent finishes with the answers it has', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  const step = async (ms: number) => { await vi.advanceTimersByTimeAsync(ms) }
  start({ Ann: boss('Bo', 'Cy'), Bo: () => 'Red', Cy: (turn) => stopped(turn) })
  const [a] = ['Ann', 'Bo', 'Cy'].map(agent)
  runner.send(a, 'Go')
  await step(100)
  await step(9 * 60_000)
  expect(turnsOf('Ann')).toHaveLength(1)
  await step(61_000)
  await step(100)
  expect(turnsOf('Ann')[1].prompt).toContain('Cy did not answer in time.')
  expect(chat(a).slice(2)).toEqual([['note', 'The 10 minutes for this are over. Ann finishes with what is there.'], ['Ann', 'Together: Bo Red']])
  expect(runner.live()).toEqual({ agents: [], chains: [] })
})

test('the clock stands still while you are asked something', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  start({ Ann: boss('Bo'), Bo: async (turn) => (await turn.ask({ kind: 'write', path: 'x.txt' }) ? 'Allowed' : 'Denied') })
  const [a, b] = ['Ann', 'Bo'].map(agent)
  runner.send(a, 'Go')
  await vi.advanceTimersByTimeAsync(100)
  await vi.advanceTimersByTimeAsync(60 * 60_000)
  const [[id, live]] = runner.live().agents
  expect([id, live.status, live.task]).toEqual([b, 'needs_user', { where: pairOf(a, b), root: { kind: 'agent', id: a }, from: a }])
  runner.answer(live.asks[0].request, true)
  await vi.advanceTimersByTimeAsync(100)
  expect(chat(a).at(-1)).toEqual(['Ann', 'Together: Bo Allowed'])
})

test('Stop ends everything that was started in this chat', async () => {
  start({ Ann: boss('Bo'), Bo: (turn) => stopped(turn) })
  const [a, b] = ['Ann', 'Bo'].map(agent)
  runner.send(a, 'Go')
  await vi.waitFor(() => expect(turnsOf('Bo')).toHaveLength(1))
  await vi.waitFor(() => expect(runner.live().agents.map(([id]) => id)).toEqual([b]))
  runner.stop(a)
  await quiet()
  expect(chat(a)).toEqual([['player', 'Go'], ['Ann', 'I asked Bo.'], ['note', 'You stopped this.']])
  expect(turnsOf('Ann')).toHaveLength(1)
  expect(of('chain:event').at(-1)).toMatchObject({ over: true, waiting: [] })
})

test('when the asked agent fails, is stopped or leaves, the other one hears it', async () => {
  let mode = 'fail'
  start({ Ann: boss('Bo'), Bo: (turn) => { if (mode === 'fail') throw new ProviderTrouble('offline', 'No internet connection.'); return stopped(turn) } })
  const [a, b] = ['Ann', 'Bo'].map(agent)
  runner.send(a, 'One')
  await quiet()
  expect(chat(a).at(-1)).toEqual(['Ann', 'Together: Bo No internet connection.'])
  expect(said(pairOf(a, b)).at(-1)).toEqual(['note', 'Bo could not answer. No internet connection.'])
  mode = 'wait'
  runner.send(a, 'Two')
  await vi.waitFor(() => expect(turnsOf('Bo')).toHaveLength(2))
  runner.stop(b)
  await quiet()
  expect(chat(a).at(-1)).toEqual(['Ann', 'Together: Bo The user stopped Bo.'])
  runner.send(a, 'Three')
  await vi.waitFor(() => expect(turnsOf('Bo')).toHaveLength(3))
  await runner.halt([b])
  store.deleteAgents([b])
  await quiet()
  expect(chat(a).at(-1)).toEqual(['Ann', 'Together: Bo Bo has left the town.'])
})

test('answers are not lost when the agent that asked breaks off', async () => {
  let broken = true
  start({ Ann: (turn, tell, n) => { if (n === 2 && broken) { broken = false; throw new ProviderTrouble('busy', 'Busy.') } return boss('Bo')(turn, tell, n) }, Bo: () => 'Red' })
  const [a] = ['Ann', 'Bo'].map(agent)
  runner.send(a, 'Go')
  await vi.waitFor(() => expect(runner.live().agents[0]?.[1].error?.text).toBe('Busy.'))
  runner.retry(a)
  await quiet()
  expect(chat(a).at(-1)).toEqual(['Ann', 'Together: Bo Red'])
  expect(turnsOf('Bo')).toHaveLength(1)
})

test('with the switch on, an agent asks you before it writes to another one', async () => {
  const heard: string[] = []
  start({ Ann: async (turn, tell) => { if (turn.prompt.includes('<reply')) return 'Done'; heard.push(await tell('Bo', 'Secret plan')); return 'Ok' }, Bo: () => 'Hi' })
  const [a] = ['Ann', 'Bo'].map(agent)
  store.agents.update(a, { switches: [[askFirst, true]] })
  for (const yes of [false, true]) {
    runner.send(a, 'Go')
    const ask = await vi.waitFor(() => {
      const [one] = runner.live().agents[0]?.[1].asks ?? []
      expect(one).toMatchObject({ name: 'message', label: 'Bo', text: 'Secret plan' })
      return one
    })
    runner.answer(ask.request, yes)
    await quiet()
  }
  expect(heard.map((text) => text.slice(0, 26))).toEqual(['Not sent: the user said no', 'Sent to Bo. Their answer w'])
  expect(turnsOf('Bo')).toHaveLength(1)
})

test('what you write while an agent waits is answered at once', async () => {
  const bo = door()
  start({ Ann: (turn, tell, n) => (turn.prompt.endsWith('Hello?') ? 'I am here' : boss('Bo')(turn, tell, n)), Bo: async () => { await bo.opened; return 'Red' } })
  const [a] = ['Ann', 'Bo'].map(agent)
  runner.send(a, 'Go')
  await vi.waitFor(() => expect(turnsOf('Bo')).toHaveLength(1))
  runner.send(a, 'Hello?')
  await vi.waitFor(() => expect(chat(a).at(-1)).toEqual(['Ann', 'I am here']))
  bo.open()
  await quiet()
  expect(chat(a).at(-1)).toEqual(['Ann', 'Together: Bo Red'])
})

test('closing the app says that the others had not answered', async () => {
  start({ Ann: boss('Bo'), Bo: (turn) => stopped(turn) })
  const [a] = ['Ann', 'Bo'].map(agent)
  runner.send(a, 'Go')
  await vi.waitFor(() => expect(chat(a)).toHaveLength(2))
  await vi.waitFor(() => expect(turnsOf('Bo')).toHaveLength(1))
  runner.close()
  store.close()
  await new Promise((resolve) => setTimeout(resolve, 20))
  store = openStore(root)
  expect(chat(a).at(-1)).toEqual(['note', 'The app was closed before everybody had answered.'])
})

test('how full a conversation is gets saved, and only the chat with you is one', async () => {
  start({})
  fake = new FakeProvider(async function* (turn) {
    await Promise.resolve()
    yield { type: 'session', id: 's' }
    yield { type: 'compacted' }
    yield { type: 'text', text: 'Hi' }
    yield { type: 'cost', usd: 0.02, total: turn.spent + 0.02, read: 1, cached: 0, written: 1 }
    yield { type: 'fill', fill: { used: 38_000, size: 100_000 } }
  })
  runner = new Runner(store, new Providers([fake], store.keys, store.links), () => {}, 'Open World')
  const a = agent('Ann')
  runner.send(a, 'Go')
  await quiet()
  expect(store.agents.brief(a).talk).toMatchObject({ cost: 0.02, fill: { used: 38_000, size: 100_000 } })
  expect(chat(a).map(([who]) => who)).toEqual(['player', 'note', 'Ann'])
})

// ---- Channels ----

const channel = (members: string[], lead: string | null = members[0]) => store.channels.create({ name: 'Garden', about: 'Flowers', color: '#f0503f', style: firstStyle, members, lead }).id

test('in a channel only the lead answers, and members work when they are asked', async () => {
  start({ Ann: boss('Bo'), Bo: () => 'Red', Cy: () => 'Never', Di: () => 'Never' })
  const [a, b, c] = ['Ann', 'Bo', 'Cy', 'Di'].map(agent)
  const id = channel([b, a, c], a)
  runner.sendToChannel(id, 'Which roses?')
  await quiet()
  expect(said({ kind: 'channel', id })).toEqual([['player', 'Which roses?'], ['Ann', 'Please help, Bo'], ['Ann', 'I asked Bo.'], ['Bo', 'Red'], ['Ann', 'Together: Bo Red']])
  expect(fake.turns.map(whose)).toEqual(['Ann', 'Bo', 'Ann'])
  expect(of('agent:walk')).toEqual([{ from: b, to: id, purpose: 'meeting' }])
  // The members of the channel, and nobody else.
  expect(fake.turns[0].system).toContain('- Bo: I am Bo.')
  expect(fake.turns[0].system).not.toContain('Di')
  expect(fake.turns[0].prompt).toMatch(/You lead the channel "Garden"[^]*Which roses\?$/)
  expect(fake.turns[1].prompt).toMatch(/led by Ann[^]*User: Which roses\?[^]*<request from="Ann">/)
  // Its own work is told again, because no conversation remembers it.
  expect(fake.turns[2].prompt).toMatch(/Which roses\?[^]*You asked Bo: Please help, Bo[^]*You wrote: I asked Bo\.[^]*<reply from="Bo">/)
  expect(fake.turns.every((turn) => !turn.keep)).toBe(true)
  expect([a, b].map((one) => chat(one))).toEqual([[], []])
})

test('without a chosen lead the first member leads, and outsiders cannot be asked', async () => {
  let heard = ''
  start({ Bo: async (_, tell) => { heard = await tell('Ann'); return 'Alone then' } })
  const [, b, c] = ['Ann', 'Bo', 'Cy'].map(agent)
  const id = channel([b, c], null)
  expect(store.channels.list()[0].lead).toBe(b)
  runner.sendToChannel(id, 'Hello')
  await quiet()
  expect(heard).toBe('Not sent: there is no agent called "Ann" in this channel. You can write to: Cy.')
  expect(() => runner.sendToChannel(channel([]), 'Hello')).toThrow('no members')
})

test('a lead that fails can try again, with the same question', async () => {
  start({ Ann: (turn, _, n) => { if (n === 1) throw new ProviderTrouble('offline', 'No internet.'); return turn.prompt.includes('Which roses?') ? 'Red ones' : 'What?' } })
  const [a] = ['Ann', 'Bo'].map(agent)
  const id = channel([a])
  runner.sendToChannel(id, 'Which roses?')
  await vi.waitFor(() => expect(runner.live().agents[0]?.[1]).toMatchObject({ error: { text: 'No internet.' }, task: { where: { kind: 'channel', id } } }))
  runner.retry(id)
  await quiet()
  expect(said({ kind: 'channel', id }).at(-1)).toEqual(['Ann', 'Red ones'])
})

test('a long channel is summed up at 40 messages, and prompts stay short', async () => {
  const { summary, small } = { summary: 'They planted roses.', small: 'small' }
  start({ Ann: () => 'Ok', summary: () => summary.padEnd(3000, '.') }, { usd: 0.001 })
  const [a, b] = ['Ann', 'Bo'].map(agent)
  const id = channel([a, b])
  const thread = { kind: 'channel', id } as const
  const fill = (from: number, to: number) => { for (let i = from; i <= to; i++) store.addMessage(thread, i % 2 ? { who: 'player', name: 'You', text: `Line ${i}.` } : { who: b, name: 'Bo', text: `Line ${i}.` }) }
  fill(1, 30)
  runner.sendToChannel(id, 'Early')
  await quiet()
  expect(fake.turns.map(whose)).toEqual(['Ann'])
  expect(fake.turns[0].prompt).toContain('User: Line 1.')
  fill(31, 60)
  runner.sendToChannel(id, 'Now')
  await quiet()
  await vi.waitFor(() => expect(store.records.summary(id)?.text).toHaveLength(1500))
  // The first answer did not wait for the summary.
  expect(fake.turns.map(whose)).toEqual(['Ann', 'Ann', 'summary'])
  const [, , call] = fake.turns
  expect([call.model, call.tools, call.files, call.keep, call.steps]).toEqual([small, [], false, false, 1])
  expect(fake.turns[1].prompt.match(/Line \d+\./g)!.length).toBeLessThanOrEqual(40)
  runner.sendToChannel(id, 'And now?')
  await quiet()
  const { prompt } = fake.turns[3]
  expect(prompt).toContain('They planted roses.')
  expect(prompt.match(/Line \d+\./g)).toHaveLength(18) // With “Now” and its answer that makes the newest 20.
  expect(prompt).toContain('Line 60.')
  expect(prompt).not.toContain('Line 42.')
  expect(fake.turns).toHaveLength(4)
})

test('a summary that fails changes nothing', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  start({ Ann: () => 'Ok', summary: () => { throw new Error('no') } })
  const id = channel([agent('Ann')])
  for (let i = 0; i < 60; i++) store.addMessage({ kind: 'channel', id }, { who: 'player', name: 'You', text: `Line ${i}.` })
  runner.sendToChannel(id, 'Go')
  await vi.waitFor(() => expect(fake.turns).toHaveLength(2))
  runner.sendToChannel(id, 'Again')
  await quiet()
  expect(said({ kind: 'channel', id }).at(-1)).toEqual(['Ann', 'Ok'])
  expect(store.records.summary(id)).toBeNull()
})

test('ten conversations in a town of a hundred all finish', async () => {
  const play = Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`N${i}`, i < 10 ? boss(`N${i + 10}`, `N${i + 20}`) : () => `from ${i}`]))
  start(play)
  const all = Object.keys(play).map(agent)
  for (const id of all.slice(0, 10)) runner.send(id, 'Go')
  await quiet()
  for (const [i, id] of all.slice(0, 10).entries()) expect(chat(id).at(-1)![1]).toMatch(new RegExp(`from ${i + 10}.*from ${i + 20}|from ${i + 20}.*from ${i + 10}`))
  expect(fake.turns).toHaveLength(40)
})
