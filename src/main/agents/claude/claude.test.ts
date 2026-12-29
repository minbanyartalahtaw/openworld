import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import { expect, test, vi } from 'vitest'
import type { Act, ProviderTrouble, Step, Verdict } from '../provider'
import { actOf, contentOf, guards, limitsOf, steps, title } from './index'
import { troubleOf } from './trouble'
import { messageTool } from '../tools'

/** Only the fields the adapter reads. */
const from = async function* (...messages: object[]) { for (const message of messages) yield await Promise.resolve(message as SDKMessage) }
const init = { type: 'system', subtype: 'init', session_id: 's1' }
const start = { type: 'stream_event', parent_tool_use_id: null, event: { type: 'content_block_start', content_block: { type: 'text' } } }
const delta = (text: string) => ({ type: 'stream_event', parent_tool_use_id: null, event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })
const wrong = (error: string, text: string) => ({ type: 'assistant', error, message: { content: [{ type: 'text', text }] } })
const none = { total_cost_usd: 0, usage: { input_tokens: 0, output_tokens: 0 } }
const result = (more: object = {}) => ({ type: 'result', ...none, subtype: 'success', is_error: false, stop_reason: 'end_turn', result: '', ...more })

const run = async (...messages: object[]) => {
  const out: Step[] = []
  let trouble: ProviderTrouble | null = null
  try {
    for await (const step of steps(from(...messages))) out.push(step)
  } catch (error) {
    trouble = error as ProviderTrouble
  }
  return { text: out.map((s) => (s.type === 'text' ? s.text : '')).join(''), session: out.find((s) => s.type === 'session')?.id, trouble: trouble?.trouble, says: trouble?.message }
}

test('streamed text arrives in order, with a new paragraph after a tool', async () => {
  expect(await run(init, start, delta('Let me '), delta('look.'), start, delta('Done.'), result())).toEqual({ text: 'Let me look.\n\nDone.', session: 's1', trouble: undefined, says: undefined })
})

test('every failure has plain words', async () => {
  const failed = result({ is_error: true })
  expect(await run(init, wrong('authentication_failed', 'Not logged in · Please run /login'), failed)).toMatchObject({ trouble: 'signin', says: expect.stringContaining('/login') as string })
  expect(await run(init, wrong('authentication_failed', 'Invalid API key · Fix external API key'), failed)).toMatchObject({ trouble: 'signin', says: expect.stringContaining('API key') as string })
  expect(await run(init, wrong('unknown', 'API Error: Connection refused — a firewall or proxy may be blocking it (ECONNREFUSED)'), failed)).toMatchObject({ trouble: 'offline', says: expect.stringContaining('No internet connection') as string })
  expect(await run(init, wrong('rate_limit', 'x'), failed)).toMatchObject({ trouble: 'busy', says: 'Claude is busy. Try again in a minute.' })
  expect(await run(init, { type: 'rate_limit_event', rate_limit_info: { status: 'rejected', resetsAt: 1_800_000_000 } }, wrong('rate_limit', 'x'), failed)).toMatchObject({ trouble: 'limit' })
  expect(await run(init, wrong('model_not_found', 'x'), failed)).toMatchObject({ trouble: 'model' })
  expect(await run(init, start, delta('Half'), { type: 'result', ...none, subtype: 'error_max_turns', is_error: true, errors: [] })).toMatchObject({ trouble: 'steps', text: 'Half' })
  expect(await run(init, { type: 'result', ...none, subtype: 'error_during_execution', is_error: true, errors: ['weird internal thing'] })).toMatchObject({ trouble: 'other', says: expect.not.stringContaining('weird') as string })
  expect(await run(init, result({ stop_reason: 'refusal' }))).toMatchObject({ trouble: 'refused' })
})

test('without a connection it gives up after a few tries instead of minutes', async () => {
  const retry = (attempt: number) => ({ type: 'system', subtype: 'api_retry', attempt, error_status: null })
  expect(await run(init, retry(1), retry(2), retry(3), delta('never'))).toMatchObject({ trouble: 'offline', text: '' })
})

test('text about being logged out is understood without an error code', () => {
  expect(troubleOf('unknown', 'Not logged in · Please run /login').trouble).toBe('signin')
})

test('models have the same names however you are signed in', () => {
  expect(title({ displayName: 'Haiku 5.5', description: 'Fastest for quick answers' })).toEqual({ name: 'Haiku 5.5', about: 'Fastest for quick answers' })
  expect(title({ displayName: 'Haiku', description: 'Haiku 5.5 · Fastest for quick answers · $1/$5' })).toEqual({ name: 'Haiku 5.5', about: 'Fastest for quick answers. $1/$5' })
})

test('tool calls become acts, and unknown tools do not', () => {
  expect(actOf('Read', { file_path: '/x' })).toEqual({ kind: 'read', path: '/x' })
  expect(actOf('Glob', { pattern: '**/*' })).toEqual({ kind: 'list', path: '.', pattern: '**/*' })
  expect(actOf('Grep', { pattern: '../', path: 'a', glob: '*.md' })).toEqual({ kind: 'search', path: 'a', pattern: '*.md' })
  expect(actOf('Bash', { command: 'ls', run_in_background: true }, 'c1', '/x')).toEqual({ kind: 'run', id: 'c1', command: 'ls', cwd: '/x', background: true })
  for (const [tool, input] of [['Bash', {}], ['Bash', { command: 7 }], ['BashOutput', { bash_id: 'x' }], ['WebFetch', { url: 'x' }], ['Read', {}], ['Write', { file_path: 7 }], ['constructor', {}], ['mcp__x__y', {}]] as const) expect(actOf(tool, input), tool).toBeNull()
})

const guarded = (verdict: Verdict, yes = false) => {
  const host = { check: vi.fn<(act: Act) => Verdict>(() => verdict), ask: vi.fn(() => Promise.resolve(yes)), started: vi.fn(), done: vi.fn(), tools: [messageTool(vi.fn())] }
  const { hooks, canUseTool } = guards(host)
  const matcher = hooks!.PreToolUse![0]
  const before = async (tool_name: string, tool_input: unknown) => {
    const out = await matcher.hooks[0]({ hook_event_name: 'PreToolUse', tool_name, tool_input } as never, undefined, { signal: new AbortController().signal })
    return (out as { hookSpecificOutput: { permissionDecision: string; updatedInput?: object } }).hookSpecificOutput
  }
  const ask = (tool: string, input: Record<string, unknown>) => canUseTool!(tool, input, {} as never)
  return { host, matcher, before, ask }
}

test('every call is checked first, and runs on the checked path', async () => {
  const { before, matcher, host } = guarded({ go: 'yes', file: '/real/notes.txt' })
  expect(matcher.onFailure).toBe('block')
  expect(matcher.matcher).toBeUndefined()
  expect(await before('Read', { file_path: 'link', limit: 5 })).toMatchObject({ permissionDecision: 'allow', updatedInput: { file_path: '/real/notes.txt', limit: 5 } })
  expect(host.started).toHaveBeenCalledOnce()
  expect(await before('Bash', { command: 'ls', timeout: 9_999_999, dangerouslyDisableSandbox: true })).toMatchObject({ permissionDecision: 'allow', updatedInput: { command: 'ls', timeout: 600_000 } })
  expect((await before('Bash', { command: 'ls', dangerouslyDisableSandbox: true })).updatedInput).not.toHaveProperty('dangerouslyDisableSandbox', true)
  expect(await before('WebFetch', { url: 'x' })).toMatchObject({ permissionDecision: 'deny' })
  // Only our own tools, by their full name.
  expect(await before('mcp__town__message_agent', { to: 'Bo' })).toMatchObject({ permissionDecision: 'allow' })
  for (const other of ['message_agent', 'mcp__other__message_agent', 'mcp__town__x']) expect(await before(other, {})).toMatchObject({ permissionDecision: 'deny' })
})

test('a no stays a no in both places', async () => {
  const { before, ask, host } = guarded({ go: 'no', why: 'Outside' })
  expect(await before('Write', { file_path: '/etc/passwd' })).toMatchObject({ permissionDecision: 'deny' })
  expect(await ask('Write', { file_path: '/etc/passwd' })).toEqual({ behavior: 'deny', message: 'Outside' })
  expect(await ask('Bash', {})).toMatchObject({ behavior: 'deny' })
  expect([host.ask.mock.calls.length, host.started.mock.calls.length]).toEqual([0, 0])
})

test('a question goes to the user, and only a yes lets the call through', async () => {
  const no = guarded({ go: 'ask', file: '/real/a.txt' })
  expect(await no.before('Edit', { file_path: 'a.txt' })).toMatchObject({ permissionDecision: 'ask' })
  expect(no.host.started).not.toHaveBeenCalled()
  expect(await no.ask('Edit', { file_path: 'a.txt' })).toMatchObject({ behavior: 'deny' })
  const yes = guarded({ go: 'ask', file: '/real/a.txt' }, true)
  expect(await yes.ask('Edit', { file_path: 'a.txt', old_string: 'x' })).toEqual({ behavior: 'allow', updatedInput: { file_path: '/real/a.txt', old_string: 'x' } })
})

test('cost, how full it is, and summing up are told in our words', async () => {
  const model = (type: string, more: object) => ({ type: 'stream_event', parent_tool_use_id: null, event: { type, ...more } })
  const out: Step[] = []
  const messages = from(init, { type: 'system', subtype: 'compact_boundary', compact_metadata: { trigger: 'auto', pre_tokens: 100_000, post_tokens: 4000 } },
    model('message_start', { message: { usage: { input_tokens: 10, cache_creation_input_tokens: 200, cache_read_input_tokens: 3000 } } }), model('message_delta', { usage: { output_tokens: 40 } }),
    result({ total_cost_usd: 0.5, usage: { input_tokens: 10, cache_creation_input_tokens: 200, cache_read_input_tokens: 3000, output_tokens: 40 } }))
  for await (const step of steps(messages, 0.4)) out.push(step)
  expect(out.slice(1)).toEqual([
    { type: 'compacted' }, { type: 'cost', total: 0.5, usd: expect.closeTo(0.1) as number, read: 210, cached: 3000, written: 40 }, { type: 'fill', fill: { used: 3250, size: 100_000 } }
  ])
  expect(await run(init, start, delta('Half'), { type: 'result', ...none, subtype: 'error_max_budget_usd', is_error: true, errors: [] })).toMatchObject({ trouble: 'budget', text: 'Half' })
})

test('attached pictures go before the text, and a message without them stays plain text', () => {
  expect(contentOf({ prompt: 'Hello' })).toBe('Hello')
  expect(contentOf({ prompt: 'Look', pictures: [{ path: 'attachments/fox.png', data: new Uint8Array([1, 2, 3]) }] })).toEqual([
    { type: 'text', text: 'The picture "attachments/fox.png":' },
    { type: 'image', source: { type: 'base64', media_type: 'image/webp', data: 'AQID' } },
    { type: 'text', text: 'Look' }
  ])
})

test('the plan limits show what is left, and only where there is a number', () => {
  const at = '2026-12-30T22:30:00.000Z'
  expect(limitsOf({
    five_hour: { utilization: 9.6, resets_at: at }, seven_day: { utilization: 104, resets_at: null }, seven_day_opus: null, seven_day_sonnet: { utilization: null, resets_at: at },
    model_scoped: [{ display_name: 'Fable 5', utilization: 40, resets_at: at }, { display_name: 'Haiku', utilization: null, resets_at: null }]
  })).toEqual([
    { provider: 'claude', name: '5 hours', short: '5h', left: 90, resets: Date.parse(at) },
    { provider: 'claude', name: 'This week', short: 'Week', left: 0, resets: null },
    { provider: 'claude', name: 'Fable 5 this week', short: 'Fable', left: 60, resets: Date.parse(at) }
  ])
  expect(limitsOf(null)).toEqual([])
})
