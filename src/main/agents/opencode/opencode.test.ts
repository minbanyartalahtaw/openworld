import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Act, Background, ProviderTrouble, Step, Verdict } from '../provider'
import { type Box, findIn } from '../terminal'
import { messageTool } from '../tools'
import { Commands, Tape, noCommand } from './command'
import { Guard, actOf, noTool } from './guard'
import { OpenCodeProvider, promptOf } from './index'
import { type Offer, choices } from './models'
import { outside } from './proxy'
import { TownServer, offered } from './server'
import { steps } from './steps'
import { troubleOf } from './trouble'

let root: string
let work: string
beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'ow-opencode-')))
  work = join(root, 'workspace')
  mkdirSync(work)
})
afterEach(() => { rmSync(root, { recursive: true, force: true }) })

const day = 24 * 60 * 60_000
const now = 1000 * day
const offer = (id: string, more: Partial<Offer> = {}): Offer => ({
  id, providerID: 'opencode', name: id, family: id, status: 'active', enabled: true, capabilities: { tools: true, input: ['text'], output: ['text'] },
  variants: [], time: { released: now - day }, cost: [{ input: 0, output: 0 }], limit: { context: 200_000 }, ...more
})
const paid = { cost: [{ input: 1.25, output: 10 }] }

test('without a key only the free models are offered', () => {
  const all = [offer('free'), offer('thinks', { variants: [{ id: 'max' }, { id: 'low' }, { id: 'odd' }] }), offer('paid', paid), offer('planned', { providerID: 'opencode-go' }), offer('mute', { capabilities: { tools: false, input: [], output: ['text'] } }), offer('old', { status: 'deprecated' })]
  expect(choices(all, false, false, now)).toEqual([
    { id: 'opencode/thinks', name: 'thinks', about: 'Free', thinking: [{ id: 'low', name: 'Low' }, { id: 'max', name: 'Highest' }] },
    { id: 'opencode/free', name: 'free', about: 'Free', thinking: [] }
  ])
})

test('with a key come the paid ones, and a plan replaces the same model paid one by one', () => {
  const all = [offer('a', paid), offer('b', paid), offer('b', { ...paid, providerID: 'opencode-go' })]
  expect(choices(all, true, false, now).map(({ id, about }) => [id, about])).toEqual([['opencode/a', '$1.25 in and $10 out for a million tokens'], ['opencode/b', '$1.25 in and $10 out for a million tokens']])
  expect(choices(all, true, true, now).map(({ id, about }) => [id, about])).toEqual([['opencode-go/b', 'In your OpenCode Go plan'], ['opencode/a', '$1.25 in and $10 out for a million tokens']])
})

test('of older models only the last of each kind stays', () => {
  const made = (id: string, days: number) => offer(id, { family: 'x', time: { released: now - days * day } })
  expect(choices([made('x1', 500), made('x2', 400)], false, false, now).map(({ id }) => id)).toEqual(['opencode/x2'])
  expect(choices([made('x1', 500), made('x2', 100), made('x3', 10)], false, false, now).map(({ id }) => id)).toEqual(['opencode/x3', 'opencode/x2'])
})

test('every failure has plain words', () => {
  const kind = (wrong: object, key = true) => troubleOf(wrong, key).trouble
  expect(kind({ type: 'provider.auth' })).toBe('signin')
  expect(kind({ type: 'provider.auth' }, false)).toBe('model')
  expect(kind({ type: 'provider.free-limit' })).toBe('limit')
  expect(kind({ type: 'provider.quota' })).toBe('billing')
  expect(kind({ type: 'provider.transport' })).toBe('offline')
  expect(kind({ type: 'unknown', message: 'getaddrinfo ENOTFOUND opencode.ai' })).toBe('offline')
  expect(kind({ type: 'unknown', status: 503 })).toBe('busy')
  expect(kind({ type: 'compaction.failed' })).toBe('other')
  expect(troubleOf({ type: 'unknown', message: 'weird internal thing' }, true).message).not.toContain('weird')
})

const tokens = { input: 100, output: 20, reasoning: 5, cache: { read: 50, write: 10 } }
const ended = (finish: string, cost = 0.01) => ({ type: 'session.step.ended', data: { sessionID: 's', finish, tokens, cost } })
const at = (type: string, data: object = {}) => ({ type: `session.${type}`, data: { sessionID: 's', ...data } })
const play = async (events: { type: string; data: object }[], budget = 1) => {
  const out: Step[] = []
  const halt = vi.fn(() => Promise.resolve())
  const guard = { named: vi.fn(), called: vi.fn(), ended: vi.fn(), asked: vi.fn(() => Promise.resolve()) }
  let trouble: ProviderTrouble | null = null
  const from = async function* () { for (const event of events) yield await Promise.resolve(event as { type: string; data: Record<string, unknown> }) }
  try {
    for await (const step of steps(from(), { session: 's', spent: 0.5, budget, paid: true, guard, halt })) out.push(step)
  } catch (error) {
    trouble = error as ProviderTrouble
  }
  return { out, text: out.map((step) => (step.type === 'text' ? step.text : '')).join(''), trouble: trouble?.trouble, halt, guard }
}

test('text, cost and how full the conversation is come out of one answer', async () => {
  const { out, text, trouble } = await play([
    at('text.started'), at('text.delta', { delta: 'Let me ' }), { type: 'session.text.delta', data: { sessionID: 'other', delta: 'not mine' } }, at('text.delta', { delta: 'look.' }), ended('tool-calls'),
    at('text.started'), at('text.delta', { delta: 'Done.' }), ended('stop'), at('usage.updated', { cost: 0.52 }), at('execution.succeeded'), at('text.delta', { delta: 'late' })
  ])
  expect([text, trouble]).toEqual(['Let me look.\n\nDone.', undefined])
  expect(out.at(-2)).toEqual({ type: 'cost', usd: 0.02, total: 0.52, read: 220, cached: 100, written: 50 })
  expect(out.at(-1)).toEqual({ type: 'fill', fill: { used: 185, size: 100_000 } })
})

test('one message stops at its limit, but a finished answer is kept', async () => {
  const stopped = await play([ended('tool-calls', 2)])
  expect([stopped.trouble, stopped.halt.mock.calls.length, stopped.out[0]]).toMatchObject(['budget', 1, { type: 'cost', usd: 2 }])
  expect((await play([ended('stop', 2), at('execution.succeeded')])).trouble).toBeUndefined()
})

test('it waits for a short trouble, and gives up on a limit at once', async () => {
  const again = (attempt: number, type: string) => at('retry.scheduled', { attempt, error: { type } })
  expect((await play([again(1, 'provider.transport'), again(2, 'provider.transport'), at('execution.succeeded')])).trouble).toBeUndefined()
  expect((await play([again(1, 'provider.transport'), again(3, 'provider.transport')])).trouble).toBe('offline')
  expect((await play([again(1, 'provider.free-limit')])).trouble).toBe('limit')
})

test('an old broken step does not end the answer, but a lost engine does', async () => {
  expect((await play([at('step.failed', { error: { type: 'aborted' } }), at('text.delta', { delta: 'Hi' }), at('execution.succeeded')]))).toMatchObject({ text: 'Hi', trouble: undefined })
  expect((await play([at('text.delta', { delta: 'Hi' })])).trouble).toBe('other')
  expect((await play([at('execution.failed', { error: { type: 'provider.quota' } })])).trouble).toBe('billing')
  expect((await play([ended('content-filter'), at('execution.succeeded')])).trouble).toBe('refused')
})

test('pictures go with the message only when the model can see them', () => {
  const pictures = [{ path: 'uploads/a.png', data: new Uint8Array([1, 2]) }]
  expect(promptOf('Look', [], true)).toEqual({ text: 'Look' })
  expect(promptOf('Look', pictures, true)).toEqual({ text: 'The pictures, in this order: "uploads/a.png"\n\nLook', files: [{ uri: 'data:image/webp;base64,AQI=', name: 'uploads/a.png' }] })
  expect(promptOf('Look', pictures, false)).toEqual({ text: expect.stringContaining('cannot see pictures') as string })
})

test('tool calls become acts, and unknown tools do not', () => {
  expect(actOf('read', { path: '/x' })).toEqual({ kind: 'read', path: '/x' })
  expect(actOf('glob', { pattern: '**/*' })).toEqual({ kind: 'list', path: '.', pattern: '**/*' })
  expect(actOf('grep', { pattern: '../', path: 'a', include: '*.md' })).toEqual({ kind: 'search', path: 'a', pattern: '*.md' })
  for (const [tool, input] of [['shell', { command: 'ls' }], ['read', {}], ['write', { path: 7 }], ['constructor', {}], ['town_x', {}]] as const) expect(actOf(tool, input), tool).toBeNull()
})

const guarded = (verdict: (act: Act) => Verdict, yes = false) => {
  const host = { folder: work, check: vi.fn(verdict), ask: vi.fn(() => Promise.resolve(yes)), started: vi.fn(), done: vi.fn() }
  const answer = vi.fn<(request: string, yes: boolean, why?: string) => Promise<void>>(() => Promise.resolve())
  const guard = new Guard(host, answer)
  const use = async (tool: string, input: object, action: string, resource: string, more: object = {}) => {
    guard.named({ id: 'c', name: tool })
    guard.called({ id: 'c', input })
    await guard.asked({ id: 'p', action, resources: [resource], source: { type: 'tool', id: 'c' }, ...more })
    guard.ended({ id: 'c' }, true)
    return answer.mock.lastCall!.slice(1)
  }
  return { host, guard, answer, use }
}

test('a file is only touched when the checked path is the one the engine means', async () => {
  const { use, host } = guarded(() => ({ go: 'yes', file: join(work, 'a.txt') }))
  expect(await use('read', { path: 'a.txt' }, 'read', 'a.txt')).toEqual([true, undefined])
  expect(host.done).toHaveBeenCalledWith({ kind: 'read', path: 'a.txt' }, true)
  expect(await use('read', { path: 'a.txt' }, 'read', 'b.txt')).toEqual([false, expect.stringContaining(join(work, 'a.txt'))])
  expect(host.started).toHaveBeenCalledTimes(1)
  expect(host.done).toHaveBeenCalledTimes(1)
})

test('a no, an unknown tool and a question of the engine without a call are refused', async () => {
  const no = guarded(() => ({ go: 'no', why: 'Not yours.' }))
  expect(await no.use('read', { path: '/etc/x' }, 'external_directory', '/etc/*')).toEqual([false, 'Not yours.'])
  expect(await no.use('shell', { command: 'ls' }, 'shell', 'ls')).toEqual([false, noTool])
  await no.guard.asked({ id: 'q', action: 'read', resources: ['x'] })
  expect(no.answer).toHaveBeenLastCalledWith('q', false, noTool)
  expect(no.host.started).not.toHaveBeenCalled()
})

test('a change waits for the user, and the path is checked again after it', async () => {
  const verdict = (): Verdict => ({ go: 'ask', file: join(work, 'a.txt') })
  expect(await guarded(verdict, true).use('write', { path: 'a.txt', content: 'x' }, 'edit', 'a.txt')).toEqual([true, undefined])
  expect(await guarded(verdict).use('write', { path: 'a.txt', content: 'x' }, 'edit', 'a.txt')).toEqual([false, expect.stringContaining('said no')])
  let n = 0
  const moved = guarded(() => ({ go: 'ask', file: join(work, n++ ? 'b.txt' : 'a.txt') }), true)
  expect(await moved.use('write', { path: 'a.txt', content: 'x' }, 'edit', 'a.txt')).toEqual([false, expect.stringContaining('moved')])
})

const shell = (mode: Box['mode'], verdict: Verdict = { go: 'yes', file: '' }, yes = false) => {
  const temp = join(root, 'tmp')
  mkdirSync(temp)
  const box: Box = { mode, read: ['/usr', '/bin', '/lib', '/lib64', '/etc'], write: [work, temp], temp, path: process.env['PATH'] ?? '', mark: 'test', veil: [] }
  let jobs: Background[] = []
  const stop = new AbortController()
  const host = { folder: work, signal: stop.signal, check: vi.fn(() => verdict), ask: vi.fn(() => Promise.resolve(yes)), started: vi.fn(), done: vi.fn(), background: (now: Background[]) => { jobs = now } }
  const commands = new Commands(host, box)
  return { host, commands, temp, jobs: () => jobs, run: (command: string, more: object = {}) => commands.tool().call({ command, ...more }) }
}

test.skipIf(process.platform === 'win32')('a command gives back what it prints and how it ended', async () => {
  const { run, host, commands } = shell('full')
  expect(await run('echo hi; pwd')).toEqual({ ok: true, text: `hi\n${work}\n` })
  expect(await run('echo no >&2; exit 3')).toEqual({ ok: false, text: 'no\n\nExit code 3' })
  expect(host.done).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'run' }), false, { text: 'no\n', code: 3, background: null })
  expect((await run('sleep 20', { timeout: 0.3 })).text).toContain('took too long')
  expect(await run('  ')).toMatchObject({ ok: false })
  commands.rest()
  expect(await run('echo hi')).toEqual({ ok: false, text: 'This was stopped.' })
})

test.skipIf(process.platform === 'win32')('a command the user does not want does not run', async () => {
  const { run, host } = shell('full', { go: 'ask', file: '' })
  expect(await run('touch made')).toEqual({ ok: false, text: noCommand })
  expect([existsSync(join(work, 'made')), host.started.mock.calls.length]).toEqual([false, 0])
})

test.skipIf(process.platform === 'win32')('a background command goes on after the answer and can be stopped', async () => {
  const { run, commands, jobs, temp } = shell('full')
  expect(await run('echo up; sleep 30', { run_in_background: true })).toMatchObject({ ok: true })
  commands.rest()
  expect(jobs()).toHaveLength(1)
  await vi.waitFor(() => { expect(readFileSync(join(temp, `${jobs()[0].id}.log`), 'utf8')).toBe('up\n') }, 3000)
  await jobs()[0].stop()
  await vi.waitFor(() => { expect(jobs()).toEqual([]) })
})

test.skipIf(process.platform !== 'linux' || !findIn(process.env['PATH'] ?? '', 'bwrap') || !findIn(process.env['PATH'] ?? '', 'socat'))('a closed space sees its own folders only, and nothing of this computer over the network', async () => {
  const { run, commands } = shell('own')
  writeFileSync(join(root, 'secret.txt'), 'secret')
  symlinkSync(join(root, 'secret.txt'), join(work, 'link'))
  const web = createServer((_, answer) => answer.end('local page'))
  await new Promise<void>((resolve) => web.listen(0, '127.0.0.1', resolve))
  const { port } = web.address() as AddressInfo
  try {
    expect(await run('echo mine > a.txt; cat a.txt')).toEqual({ ok: true, text: 'mine\n' })
    expect(readFileSync(join(work, 'a.txt'), 'utf8')).toBe('mine\n')
    const seen = await run(`cat "${join(root, 'secret.txt')}"; cat link; ls "$HOME"; touch /usr/x /x "${join(root, 'x')}"; echo end`)
    expect(seen.text).toContain('end')
    expect(seen.text).not.toMatch(/^secret$/m)
    expect(existsSync(join(root, 'x'))).toBe(false)
    const reach = await run(`curl -sS --noproxy '*' -m 2 http://127.0.0.1:${port}; curl -sS -m 3 --noproxy '' http://127.0.0.1:${port}; curl -sS -m 3 --noproxy '' -p http://localhost:${port}`)
    expect(reach.text).not.toContain('local page')
  } finally {
    commands.stop()
    web.close()
  }
}, 20_000)

test('long output keeps its start and its end', () => {
  const tape = new Tape()
  tape.add('start')
  for (let i = 0; i < 100; i++) tape.add('x'.repeat(1000))
  tape.add('the end')
  expect(tape.text()).toMatch(/^startx+\n… \d+ characters left out …\nx+the end$/)
  expect(tape.text().length).toBeLessThan(31_000)
})

test('addresses of this computer are not outside', async () => {
  for (const host of ['127.0.0.1', 'localhost', '[::1]', '0.0.0.0', '169.254.169.254', '::ffff:127.0.0.1']) expect(await outside(host), host).toBeNull()
  expect(await outside('1.1.1.1')).toBe('1.1.1.1')
})

test('the tools of the app need the password and come with their fields', async () => {
  const send = vi.fn(() => Promise.resolve({ ok: true, text: 'Sent.' }))
  const server = await TownServer.open([offered({ name: 'greet', about: 'Says hello.', fields: { to: 'Who.' }, call: send })])
  const post = (body: object, token = server.token) => fetch(server.url, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ jsonrpc: '2.0', ...body }) })
  const said = async (body: object) => (JSON.parse((await (await post(body)).text()).replace(/^data: /, '')) as { result: unknown }).result
  try {
    expect((await post({ id: 1, method: 'tools/list' }, 'wrong')).status).toBe(401)
    expect(await said({ id: 1, method: 'tools/list' })).toEqual({ tools: [{ name: 'greet', description: 'Says hello.', inputSchema: { type: 'object', properties: { to: { type: 'string', description: 'Who.' } }, required: ['to'] } }] })
    expect(await said({ id: 2, method: 'tools/call', params: { name: 'greet', arguments: { to: 'Bo' } } })).toEqual({ content: [{ type: 'text', text: 'Sent.' }], isError: false })
    expect(send).toHaveBeenCalledWith({ to: 'Bo' })
    expect(await said({ id: 3, method: 'tools/call', params: { name: 'other' } })).toMatchObject({ isError: true })
  } finally {
    server.close()
  }
  expect(Object.keys((offered(messageTool(vi.fn())).schema as { properties: object }).properties)).toEqual(['to', 'text'])
})

test('nothing starts for an agent that never talked, and free models are not asked without tools', async () => {
  const provider = new OpenCodeProvider(join(root, 'shared'))
  expect(await provider.has('s', work)).toBe(false)
  await provider.forget('s', work)
  expect(existsSync(join(root, 'opencode'))).toBe(false)
  const turn = { folder: work, system: '', prompt: 'x', model: 'opencode/a', thinking: null, session: null, keep: false, spent: 0, files: false, tools: [], budget: 1, steps: 1, key: null, signal: new AbortController().signal, check: vi.fn(), ask: vi.fn(), started: vi.fn(), done: vi.fn() }
  await expect(provider.run(turn).next()).rejects.toThrow('only answer agents')
  expect(existsSync(join(root, 'opencode'))).toBe(false)
})
