import { burnRules, firstStyle } from '../../shared/shop'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { type AgentEvent, newSettings } from '../../shared/agent-events'
import type { IpcEvents } from '../../shared/ipc'
import { type Store, openStore } from '../store'
import { FakeProvider } from './fake'
import { type Act, type Background, ProviderTrouble, type Step, type Turn } from './provider'
import { Providers } from './providers'
import { type Emit, Runner } from './runner'

let root: string
let store: Store
let runner: Runner
let fake: FakeProvider
let events: [string, AgentEvent][]
const emit: Emit = (name, payload) => {
  if (name === 'agent:event') events.push([(payload as IpcEvents['agent:event']).id, (payload as IpcEvents['agent:event']).event])
}

/** Starts the app's agents with a service that does what `play` says. */
const start = (play: (turn: Turn, n: number) => AsyncIterable<Step>) => {
  fake = new FakeProvider(play)
  events = []
  store.settings.save({ ...newSettings(), model: { provider: 'fake', id: 'small' }, thinking: 'low', atOnce: 3, budget: 1 })
  runner = new Runner(store, new Providers([fake], store.keys, store.links), emit, 'Open World')
}
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'openworld-run-'))
  store = openStore(root)
  store.links.set('fake', 'account')
})
afterEach(() => {
  store.close()
  rmSync(root, { recursive: true })
  vi.restoreAllMocks()
})

let count = 0
const agent = (name = `Agent ${++count}`) => store.agents.create({ kind: 'logo', name, color: '#f0503f', trait: 'Your agent', slot: store.agents.list().length, instructions: `I am ${name}.`, mind: { model: null, thinking: null }, terminal: { mode: 'off', see: [], steps: null }, browser: false }).id
const chat = (id: string) => store.readMessages({ kind: 'agent', id }, null).messages.map((m) => [m.who === id ? 'agent' : m.who, m.text, m.stopped])
const statuses = (id: string) => events.flatMap(([who, e]) => (who === id && e.type === 'status' ? [e.status] : []))
const idle = async () => {
  await new Promise((resolve) => setTimeout(resolve, 5)) // Long enough for everybody to start.
  await vi.waitFor(() => expect(runner.live().agents.filter(([, l]) => l.status !== 'error')).toEqual([]))
}
const seen = (id: string, type: AgentEvent['type']) => events.some(([who, e]) => who === id && e.type === type)
/** Ends when the turn is stopped, as a real service does. */
const forever = (signal: AbortSignal) => new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(new Error('stopped')), { once: true }))

async function* echo(turn: Turn, n: number): AsyncGenerator<Step> {
  const id = turn.session ?? `s${n}`
  fake.sessions.add(id)
  yield { type: 'session', id }
  await Promise.resolve()
  yield { type: 'text', text: 'You said: ' }
  yield { type: 'text', text: turn.prompt }
}

test('an answer is streamed, saved, and made with the agent’s own folder and instructions', async () => {
  start(echo)
  const id = agent('Ann')
  runner.send(id, 'Hello')
  await idle()
  expect(chat(id)).toEqual([['player', 'Hello', false], ['agent', 'You said: Hello', false]])
  expect(statuses(id)).toEqual(['thinking', 'done'])
  expect(events.flatMap(([, e]) => (e.type === 'text_delta' ? e.text : [])).join('')).toBe('You said: Hello')
  const [turn] = fake.turns
  expect([turn.folder, turn.model, turn.thinking, turn.session]).toEqual([join(root, 'agents', id, 'workspace'), 'small', 'low', null])
  expect(turn.system).toContain('I am Ann.')
})

test('the conversation goes on, also after a restart, and changed instructions count at once', async () => {
  start(echo)
  const id = agent('Ann')
  runner.send(id, 'One')
  await idle()
  store.close()
  store = openStore(root)
  const kept = fake.sessions
  start(echo)
  fake.sessions = kept
  store.agents.update(id, { instructions: 'I am new.' })
  runner.send(id, 'Two')
  await idle()
  expect([fake.turns[0].session, fake.turns[0].prompt]).toEqual(['s1', 'Two'])
  expect(fake.turns[0].system).toContain('I am new.')
})

test('a switched model answers the next message of the same conversation, and the agent is told its name', async () => {
  start(echo)
  fake.state.models.push({ id: 'big', name: 'Big 2', about: '', thinking: [] })
  const id = agent()
  runner.send(id, 'One')
  await idle()
  store.agents.update(id, { mind: { model: { provider: 'fake', id: 'big' }, thinking: null } })
  runner.send(id, 'Two')
  await idle()
  expect(fake.turns.map((turn) => [turn.model, turn.session])).toEqual([['small', null], ['big', 's1']])
  expect(fake.turns[0].system).toContain('name Small.')
  expect(fake.turns[1].system).toContain('name Big 2.')
})

test('when the service lost the conversation, the agent gets the last messages instead', async () => {
  start(echo)
  const id = agent()
  runner.send(id, 'One')
  await idle()
  fake.sessions.clear()
  runner.send(id, 'Two')
  await idle()
  expect(fake.turns[1].session).toBeNull()
  expect(fake.turns[1].prompt).toContain('User: One\n\nYou: You said: One')
})

test('an agent can forget the conversation, and the chat stays', async () => {
  start(echo)
  const id = agent()
  runner.send(id, 'One')
  await idle()
  await runner.fresh(id)
  expect(fake.sessions.size).toBe(0)
  runner.send(id, 'Two')
  await idle()
  expect([fake.turns[1].session, fake.turns[1].prompt]).toEqual([null, 'Two'])
  expect(chat(id).map(([who]) => who)).toEqual(['player', 'agent', 'note', 'player', 'agent'])
})

test('with five agents three work, two wait, and all finish', async () => {
  const doors: (() => void)[] = []
  let [now, most] = [0, 0]
  start(async function* (turn) {
    most = Math.max(most, ++now)
    await new Promise<void>((resolve) => doors.push(resolve))
    now--
    yield { type: 'text', text: turn.prompt }
  })
  const ids = Array.from({ length: 5 }, () => agent())
  for (const id of ids) runner.send(id, 'Go')
  await vi.waitFor(() => expect(doors).toHaveLength(3))
  expect(runner.live().agents.map(([, l]) => l.status).sort()).toEqual(['queued', 'queued', 'thinking', 'thinking', 'thinking'])
  doors[0]()
  await vi.waitFor(() => expect(doors).toHaveLength(4))
  for (const open of doors) open()
  await vi.waitFor(() => expect(doors).toHaveLength(5))
  doors[4]()
  await idle()
  expect(most).toBe(3)
  for (const id of ids) expect(chat(id)).toHaveLength(2)
})

test('Stop keeps what was written so far, and the next message works', async () => {
  start(async function* (turn, n) {
    yield { type: 'session', id: 's' }
    fake.sessions.add('s')
    yield { type: 'text', text: `Part ${n}` }
    if (n === 1) await forever(turn.signal)
  })
  const id = agent()
  runner.send(id, 'Long story')
  await vi.waitFor(() => expect(seen(id, 'text_delta')).toBe(true))
  runner.stop(id)
  // Written while the old answer is still ending.
  runner.send(id, 'Shorter')
  await vi.waitFor(() => expect(chat(id)).toHaveLength(4))
  await idle()
  expect(chat(id)).toEqual([['player', 'Long story', false], ['player', 'Shorter', false], ['agent', 'Part 1', true], ['agent', 'Part 2', false]])
  expect(fake.turns[1].session).toBe('s')
  // The service forgets an answer that was cut off, so we tell it.
  expect(fake.turns[1].prompt).toMatch(/<answer>\nPart 1\n<\/answer>[^]*Shorter$/)
})

test('an agent that is still waiting can be stopped too', async () => {
  start(async function* (turn) { await forever(turn.signal); yield { type: 'text', text: '' } })
  store.settings.save({ ...store.settings.load(), atOnce: 1 })
  runner.resize(1)
  const [a, b] = [agent(), agent()]
  runner.send(a, 'Go')
  runner.send(b, 'Go')
  await vi.waitFor(() => expect(statuses(b)).toEqual(['queued']))
  runner.stop(b)
  await vi.waitFor(() => expect(statuses(b)).toEqual(['queued', 'idle']))
  expect(fake.turns).toHaveLength(1)
  await runner.halt([a, b])
  expect(runner.live().agents).toEqual([])
})

test('messages written while an agent works are answered next, together', async () => {
  let open = () => {}
  start(async function* (turn, n) {
    if (n === 1) await new Promise<void>((resolve) => { open = resolve })
    yield* echo(turn, n)
  })
  const id = agent()
  runner.send(id, 'One')
  await vi.waitFor(() => expect(fake.turns).toHaveLength(1))
  runner.send(id, 'Two')
  runner.send(id, 'Three')
  open()
  await vi.waitFor(() => expect(chat(id)).toHaveLength(5))
  expect(fake.turns.map((t) => t.prompt)).toEqual(['One', 'Two\n\nThree'])
})

/** Does what a real service does for one file: check, ask when needed, then write. */
const write = async (turn: Turn, path: string, text: string) => {
  const act: Act = { kind: 'write', path }
  const verdict = turn.check(act)
  if (verdict.go === 'no') return 'refused'
  if (verdict.go === 'ask' && !await turn.ask(act)) return 'denied'
  turn.started(act)
  writeFileSync(verdict.file, text)
  turn.done(act, true)
  return 'written'
}

test('an agent changes its own files freely, but asks before it changes yours', async () => {
  start(async function* (turn) {
    const results = []
    for (const path of ['own.txt', 'own.txt', 'yours.txt', '../../outside.txt']) results.push(await write(turn, path, 'by agent'))
    yield { type: 'text', text: results.join(' ') }
  })
  const id = agent()
  const file = join(store.agents.workspace(id), 'yours.txt')
  writeFileSync(file, 'by you')
  const answerWith = async (allow: boolean, n: number) => {
    const request = await vi.waitFor(() => {
      const asks = events.flatMap(([, e]) => (e.type === 'permission_request' ? [e] : []))
      expect(asks).toHaveLength(n)
      return asks[n - 1]
    })
    expect([request.name, request.label]).toEqual(['write', 'yours.txt'])
    expect(runner.live().agents[0][1].status).toBe('needs_user')
    runner.answer(request.request, allow)
  }
  runner.send(id, 'Go')
  await answerWith(false, 1)
  await vi.waitFor(() => expect(chat(id)).toHaveLength(2))
  expect(chat(id)[1][1]).toBe('written written denied refused')
  expect(readFileSync(file, 'utf8')).toBe('by you')
  runner.send(id, 'Again')
  await answerWith(true, 2)
  await vi.waitFor(() => expect(chat(id)).toHaveLength(4))
  expect(readFileSync(file, 'utf8')).toBe('by agent')
  expect(existsSync(join(root, 'agents', 'outside.txt'))).toBe(false)
  // “Allow once” was for one time: the file is still yours.
  expect(store.works.isYours(id, store.agents.workspace(id), 'yours.txt')).toBe(true)
  expect(store.works.isYours(id, store.agents.workspace(id), 'own.txt')).toBe(false)
})

test('while an agent waits for your answer, another one can work', async () => {
  start(async function* (turn, n) {
    if (n === 1) await write(turn, 'yours.txt', 'x')
    yield { type: 'text', text: 'ok' }
  })
  runner.resize(1)
  const [a, b] = [agent(), agent()]
  writeFileSync(join(store.agents.workspace(a), 'yours.txt'), 'by you')
  runner.send(a, 'Go')
  await vi.waitFor(() => expect(statuses(a).at(-1)).toBe('needs_user'))
  runner.send(b, 'Go')
  await vi.waitFor(() => expect(chat(b)).toHaveLength(2))
  runner.stop(a)
  await idle()
  expect(chat(a)[1]).toEqual(['agent', '', true])
})

test('a failure is told in plain words, keeps the question, and can be tried again', async () => {
  start(async function* (turn, n) {
    if (n === 1) throw new ProviderTrouble('offline', 'No internet connection.')
    yield* echo(turn, n)
  })
  const id = agent()
  runner.send(id, 'Hello')
  await vi.waitFor(() => expect(runner.live().agents[0]?.[1].error).toEqual({ trouble: 'offline', text: 'No internet connection.' }))
  expect(chat(id)).toHaveLength(1)
  runner.retry(id)
  await vi.waitFor(() => expect(chat(id)).toHaveLength(2))
  expect(fake.turns[1].prompt).toBe('Hello')
  expect(runner.live().agents).toEqual([])
})

test('an answer that breaks off is kept, and trying again goes on from there', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  start(async function* (_, n) {
    fake.sessions.add('s')
    await Promise.resolve()
    yield { type: 'session', id: 's' }
    yield { type: 'text', text: `Part ${n}` }
    if (n === 1) throw new Error('secret detail')
  })
  const id = agent()
  runner.send(id, 'Hello')
  await vi.waitFor(() => expect(seen(id, 'error')).toBe(true))
  expect(chat(id)[1]).toEqual(['agent', 'Part 1', true])
  expect(JSON.stringify(events)).not.toContain('secret detail')
  runner.retry(id)
  await vi.waitFor(() => expect(chat(id)).toHaveLength(3))
  expect(fake.turns[1].session).toBe('s')
  expect(fake.turns[1].prompt).toMatch(/<answer>\nPart 1\n<\/answer>\n\nPlease go on\.$/)
})

test('closing the app saves the text so far, and nothing is written afterwards', async () => {
  start(async function* (turn) {
    yield { type: 'text', text: 'Half an ans' }
    await forever(turn.signal)
  })
  const id = agent()
  runner.send(id, 'Hello')
  await vi.waitFor(() => expect(seen(id, 'text_delta')).toBe(true))
  runner.close()
  store.close()
  await new Promise((resolve) => setTimeout(resolve, 20))
  store = openStore(root)
  expect(chat(id)).toEqual([['player', 'Hello', false], ['agent', 'Half an ans', true]])
})

test('each agent can have its own service, model and thinking level', async () => {
  start(echo)
  const other = new FakeProvider(echo, 'other')
  other.state = { ready: true, account: '', models: [{ id: 'big', name: 'Big', about: '', thinking: [] }] }
  store.links.set('other', 'account')
  runner = new Runner(store, new Providers([fake, other], store.keys, store.links), () => {}, 'Open World')
  const [a, b, c] = [agent(), agent(), agent()]
  store.agents.update(b, { mind: { model: { provider: 'other', id: 'big' }, thinking: 'max' } })
  store.agents.update(c, { mind: { model: { provider: 'gone', id: 'x' }, thinking: null } })
  for (const id of [a, b, c]) runner.send(id, 'Hi')
  await idle()
  expect(fake.turns.map((t) => t.model)).toEqual(['small'])
  expect(other.turns.map((t) => [t.model, t.thinking])).toEqual([['big', null]])
  expect(runner.live().agents.map(([id, l]) => [id, l.error?.trouble])).toEqual([[c, 'model']])
})

test('without a connection nothing is sent, and trying again works after connecting', async () => {
  start(echo)
  store.links.set('fake', null)
  const id = agent()
  runner.send(id, 'Hello')
  await vi.waitFor(() => expect(runner.live().agents[0]?.[1].error?.trouble).toBe('signin'))
  expect(fake.turns).toEqual([])
  store.links.set('fake', 'account')
  runner.retry(id)
  await vi.waitFor(() => expect(chat(id)).toHaveLength(2))
  expect(fake.turns[0].prompt).toBe('Hello')
})

const coder = (mode: 'own' | 'full', steps: number | null = null) => store.agents.create({ kind: 'logo', name: `Coder ${++count}`, color: '#f0503f', trait: '', slot: store.agents.list().length, instructions: 'I code.', mind: { model: null, thinking: null }, terminal: { mode, see: [], steps }, browser: false })
const command = (turn: Turn, line: string, background = false): Act => ({ kind: 'run', id: 'c1', command: line, cwd: turn.folder, background })
const lines = (id: string) => store.readMessages({ kind: 'agent', id }, null).messages.flatMap(({ ran }) => (ran ? [ran] : []))

test('a command and its output are kept in the chat, and only its bare facts in the log', async () => {
  start(async function* (turn) {
    expect(turn.check(command(turn, 'echo hi')).go).toBe('yes')
    turn.started(command(turn, 'echo hi'))
    turn.done(command(turn, 'echo hi'), true, { text: 'top secret output', code: 0, background: null })
    yield { type: 'text', text: 'Ran it.' }
    await Promise.resolve()
  })
  const { id } = coder('full')
  runner.send(id, 'Run it')
  await idle()
  expect(fake.turns[0]?.terminal).toMatchObject({ mode: 'full' })
  expect(fake.turns[0]?.steps).toBe(100)
  expect(lines(id)).toMatchObject([{ command: 'echo hi', output: 'top secret output', code: 0 }])
  expect(events.map(([, e]) => e.type)).toEqual(expect.arrayContaining(['command_started', 'command_done']))
  expect(store.records.activity(id).some(({ kind }) => kind === 'ran')).toBe(true)
  store.close()
  const db = new DatabaseSync(join(root, readdirSync(root).find((name) => /\.(?:db|sqlite)$/.test(name))!))
  const logged = JSON.stringify(db.prepare('SELECT * FROM events').all())
  db.close()
  store = openStore(root)
  expect(logged).toContain('command_ran')
  expect(logged).not.toMatch(/top secret|echo hi/)
})

test('a risky command waits for the user, with the whole command and the reason', async () => {
  const said: boolean[] = []
  start(async function* (turn) {
    const act = command(turn, 'git push origin main')
    expect(turn.check(act).go).toBe('ask')
    said.push(await turn.ask(act))
    yield { type: 'text', text: 'ok' }
  })
  const { id } = coder('full')
  for (const allow of [false, true]) {
    events = []
    runner.send(id, 'Push')
    await vi.waitFor(() => expect(seen(id, 'permission_request')).toBe(true))
    const wish = events.flatMap(([, e]) => (e.type === 'permission_request' ? [e] : []))[0]
    expect(wish).toMatchObject({ name: 'run', text: 'git push origin main' })
    expect(wish.why).toBeTruthy()
    runner.answer(wish.request, allow)
    await idle()
  }
  expect(said).toEqual([false, true])
})

test('without a terminal no box is given, and the step limit follows the settings', async () => {
  start(async function* (turn) {
    expect(turn.check(command(turn, 'ls')).go).toBe('no')
    yield { type: 'text', text: 'No.' }
    await Promise.resolve()
  })
  const id = agent()
  runner.send(id, 'Run ls')
  runner.send(coder('full', 25).id, 'Run ls')
  await idle()
  const [off, own] = [...fake.turns].sort((a, b) => a.steps - b.steps).reverse()
  expect([off?.terminal ?? null, off?.steps, own?.steps]).toEqual([null, 40, 25])
})

test('a command in the background goes on after the answer, and Stop, one stop, and deleting end it', async () => {
  const stopped = vi.fn()
  start(async function* (turn) {
    const stop = () => {
      stopped()
      turn.background?.([])
      return Promise.resolve()
    }
    const list: Background[] = [{ id: 'c1', command: 'npm run dev', stop }]
    turn.started(command(turn, 'npm run dev', true))
    turn.done(command(turn, 'npm run dev', true), true, { text: '', code: null, background: 'c1' })
    turn.background?.(list)
    yield { type: 'text', text: 'It runs.' }
    await Promise.resolve()
  })
  const { id } = coder('full')
  const running = () => runner.live().agents.find(([who]) => who === id)?.[1].running ?? []
  runner.send(id, 'Start it')
  await vi.waitFor(() => expect([running().length, chat(id).some(([, text]) => text === 'It runs.')]).toEqual([1, true]))
  expect(await runner.stopCommand(id, 'nothing')).toBe(false)
  expect(await runner.stopCommand(id, 'c1')).toBe(true)
  await vi.waitFor(() => expect(running()).toEqual([]))
  expect(stopped).toHaveBeenCalledOnce()
})

test('only a finished answer brings Burn', async () => {
  start(async function* (turn, n) {
    yield { type: 'text', text: 'Half' }
    if (n === 2) await forever(turn.signal)
    if (n === 3) throw new ProviderTrouble('offline', 'No internet.')
  })
  const id = agent('Ann')
  runner.send(id, 'One')
  await idle()
  expect(store.burn.load().burn).toBe(burnRules.gift + burnRules.answer)
  runner.send(id, 'Two')
  await vi.waitFor(() => expect(fake.turns).toHaveLength(2))
  runner.stop(id)
  await idle()
  runner.send(id, 'Three')
  await idle()
  expect(fake.turns).toHaveLength(3)
  expect(store.burn.load().burn).toBe(burnRules.gift + burnRules.answer)
})

test('a photo without text reaches the agent once, and its lead in a channel', async () => {
  start(echo)
  const id = agent('Ann')
  const photo = () => [{ name: 'fox.png', bytes: new Uint8Array([1]), view: new Uint8Array([5]) }]
  runner.send(id, '', photo())
  await idle()
  runner.send(id, 'And now?')
  await idle()
  const channel = store.channels.create({ name: 'Team', about: '', color: '#f0503f', style: firstStyle, members: [id], lead: id }).id
  runner.sendToChannel(channel, 'Look', photo())
  await idle()
  expect(fake.turns.map(({ pictures = [] }) => pictures.map(({ path }) => path))).toEqual([['attachments/fox.png'], [], [join(root, 'shared', 'attachments', 'fox.png')]])
  expect(fake.turns[0].prompt).toContain('attachments/fox.png')
  expect(fake.turns[2].prompt).toContain(join(root, 'shared', 'attachments', 'fox.png'))
})
