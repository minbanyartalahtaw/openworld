import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { HookCallback, HookJSONOutput, ModelInfo, Options, Query, SDKControlGetUsageResponse, SDKMessage, SDKResultMessage, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import { z } from 'zod'
import type { Choice, PlanLimit, WayInfo } from '../../../shared/agent-events'
import { cleaned, secretName } from '../environment'
import type { Act, AgentProvider, Background, Output, ProviderState, RunAct, Step, Tool, Turn } from '../provider'
import { ProviderTrouble } from '../provider'
import type { Box } from '../terminal'
import { troubleOf } from './trouble'

type Content = SDKUserMessage['message']['content']
export const contentOf = ({ prompt, pictures = [] }: Pick<Turn, 'prompt' | 'pictures'>): Content => (!pictures.length ? prompt : [
  ...pictures.flatMap(({ path, data }) => [
    { type: 'text' as const, text: `The picture "${path}":` },
    { type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/webp' as const, data: Buffer.from(data).toString('base64') } }
  ]),
  { type: 'text', text: prompt }
])

/** Loaded on first use, so the app starts without it. */
const sdk = () => import('@anthropic-ai/claude-agent-sdk')

/** The Claude program that comes with the SDK. In the installed app it is next to the archive, not inside it. */
function program(): string {
  const file = process.platform === 'win32' ? 'claude.exe' : 'claude'
  const found = createRequire(import.meta.url).resolve(`@anthropic-ai/claude-agent-sdk-${process.platform}-${process.arch}/${file}`)
  return found.replace(/app\.asar(?=[\\/])/, 'app.asar.unpacked')
}

/** What the plugin calls itself. */
const privacy = 'openworld-privacy'
/**
 * A small plugin of our own for the engine. With a Claude sign-in, the engine tells the model the email address
 * of the account. No setting turns that off, so the plugin takes it out.
 */
function privacyPlugin(): string {
  const folder = join(import.meta.dirname, '../../resources/privacy-plugin').replace(/app\.asar(?=[\\/])/, 'app.asar.unpacked')
  if (!existsSync(join(folder, 'hooks', 'register.js'))) throw new ProviderTrouble('other', 'A part of the app is missing, so nothing was sent. Please install the app again.')
  return folder
}

/** Passes everything on, but stops at once when the engine did not take the plugin. */
export async function* withPrivacy(messages: AsyncIterable<SDKMessage>): AsyncGenerator<SDKMessage> {
  for await (const message of messages) {
    if (message.type === 'system' && message.subtype === 'init' && !message.plugins.some((plugin) => plugin.name === privacy)) {
      throw new ProviderTrouble('other', 'Claude started without the part that keeps your account private, so this was stopped.')
    }
    yield message
  }
}

/** The only settings of the user's own Claude that count here: where it is signed in, and through which service. */
const signIn = /^CLAUDE_(CONFIG_DIR|CODE_(USE_\w+|OAUTH_TOKEN|SKIP_\w+_AUTH|GIT_BASH_PATH|CLIENT_\w+))$/

const needed = /^(?:ANTHROPIC_|CLAUDE_)/
const cloud = /^(?:AWS_|GOOGLE_|GCLOUD_|AZURE_|ANTHROPIC_|CLAUDE_)/

interface Door { env: Record<string, string | undefined>; hidden: string | null; secrets: string[] }

function environment(key: string | null, box: Box | null = null): Door {
  let env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('CLAUDE') || signIn.test(name)))
  if (key) {
    for (const other of ['ANTHROPIC_AUTH_TOKEN', 'CLAUDE_CODE_OAUTH_TOKEN']) delete env[other]
    env['ANTHROPIC_API_KEY'] = key
  }
  if (box) env = { ...cleaned(env, box, Object.keys(env).some((name) => name.startsWith('CLAUDE_CODE_USE_')) ? cloud : needed), CLAUDE_CODE_TMPDIR: box.temp }
  const [name, pipe] = env['ANTHROPIC_API_KEY'] ? ['ANTHROPIC_API_KEY', 'CLAUDE_CODE_API_KEY_FILE_DESCRIPTOR'] : ['CLAUDE_CODE_OAUTH_TOKEN', 'CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR']
  let hidden: string | null = null
  if (process.platform !== 'win32' && env[name]) {
    hidden = env[name]
    delete env[name]
    env[pipe] = '3'
  }
  return {
    hidden, secrets: Object.keys(env).filter((one) => secretName.test(one) && !one.endsWith('FILE_DESCRIPTOR')),
    env: {
      ...env,
      CLAUDE_AGENT_SDK_CLIENT_APP: 'openworld',
      // The app itself only ever talks to the model: no update checks, statistics or error reports.
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
      CLAUDE_CODE_MAX_RETRIES: '4'
    }
  }
}

const throughPipe = (hidden: string | null, veil: string[] = []): NonNullable<Options['spawnClaudeCodeProcess']> => ({ command, args, cwd, env, signal }) => {
  const [file = command, ...rest] = [...veil, command, ...args]
  const child = spawn(file, rest, { cwd, env, signal, stdio: ['pipe', 'pipe', 'pipe', 'pipe'], windowsHide: true })
  const pipe = child.stdio[3]
  if (pipe && 'end' in pipe) {
    pipe.on('error', () => {})
    pipe.end(hidden ?? '')
  }
  child.stderr.resume()
  return child
}

const sandbox = (box: Box, secrets: string[]): NonNullable<Options['sandbox']> => ({
  enabled: true, failIfUnavailable: true, autoAllowBashIfSandboxed: true, allowUnsandboxedCommands: false,
  network: { allowedDomains: ['*'], allowAllUnixSockets: true },
  credentials: { files: [], envVars: secrets.map((name) => ({ name, mode: 'deny' })) },
  filesystem: { allowWrite: box.write, denyRead: ['/'], allowRead: box.read }
})

/** A conversation is summed up at about this many tokens. The engine starts `reserve` tokens before its window is full. */
const roomFor = 100_000
const reserve = 33_000

/** Every option that keeps the user's own Claude Code set-up out: settings, hooks, skills, tools and CLAUDE.md. */
const apart = (key: string | null, cwd: string, box: Box | null = null): Options => {
  const { env, hidden, secrets } = environment(key, box)
  return {
    cwd,
    env,
    ...((hidden || box?.veil.length) && { spawnClaudeCodeProcess: throughPipe(hidden, box?.veil) }),
    ...(box?.mode === 'own' && { sandbox: sandbox(box, secrets) }),
    pathToClaudeCodeExecutable: program(),
    settingSources: [],
    strictMcpConfig: true,
    skills: [],
    plugins: [{ type: 'local', path: privacyPlugin() }],
    settings: { disableBundledSkills: true, autoMemoryEnabled: false, disableClaudeAiConnectors: true, disableWorkflows: true, autoCompactEnabled: true, autoCompactWindow: roomFor + reserve, attribution: { commit: '', pr: '' } },
    settingsDelivery: 'initialize',
    permissionMode: 'default'
  }
}

/** The full name comes first in the description when the name alone is short, such as “Haiku”. */
export function title({ displayName, description }: Pick<ModelInfo, 'displayName' | 'description'>): { name: string; about: string } {
  const [first = '', ...rest] = description.split(' · ')
  return rest.length && first.startsWith(displayName) ? { name: first, about: rest.join('. ') } : { name: displayName, about: description }
}

const levels: Record<string, string> = { low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Extra high', max: 'Highest' }
const level = (id: string): Choice => ({ id, name: levels[id] ?? id })

const tools = { Read: 'read', Write: 'write', Edit: 'edit', Glob: 'list', Grep: 'search' } as const
const command = 'Bash'
const longest = 600_000
const isTool = (name: string): name is keyof typeof tools => name in tools
const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined)

/** What a tool call wants, in our words. Null for a tool that agents do not have. */
export function actOf(tool: string, input: Record<string, unknown>, id = '', cwd = ''): Act | null {
  if (tool === command) {
    const line = text(input['command'])
    return line?.trim() ? { kind: 'run', id, command: line, cwd, background: input['run_in_background'] === true } : null
  }
  if (!isTool(tool)) return null
  const kind = tools[tool]
  if (kind !== 'list' && kind !== 'search') {
    const path = text(input['file_path'])
    return path ? { kind, path } : null
  }
  const pattern = text(kind === 'list' ? input['pattern'] : input['glob'])
  return { kind, path: text(input['path']) || '.', ...(pattern !== undefined && { pattern }) }
}

/** The same call with the path that was really checked, so nothing can mean two things. */
const pinned = (act: Act, input: Record<string, unknown>, file: string): Record<string, unknown> => act.kind === 'run'
  ? {
      command: act.command, run_in_background: act.background,
      ...(typeof input['timeout'] === 'number' && { timeout: Math.min(longest, Math.max(1, input['timeout'])) }),
      ...(typeof input['description'] === 'string' && { description: input['description'] })
    }
  : ({ ...input, [act.kind === 'list' || act.kind === 'search' ? 'path' : 'file_path']: file })

/** Our own tools reach Claude through a server inside the app. Claude sees them under this name. */
const server = 'town'
const ourName = (tool: Tool): string => `mcp__${server}__${tool.name}`
async function serve(ours: Tool[]): Promise<NonNullable<Options['mcpServers']>> {
  if (!ours.length) return {}
  const { createSdkMcpServer, tool } = await sdk()
  return {
    [server]: createSdkMcpServer({
      name: server, alwaysLoad: true,
      tools: ours.map(({ name, about, fields: all, call }) => tool(name, about, Object.fromEntries(Object.entries(all).map(([field, what]) => [field, z.string().describe(what)])), async (input) => {
        const { ok, text } = await call(input)
        return { content: [{ type: 'text', text }], isError: !ok }
      }))
    })
  }
}

const noCommand = 'The user said no to this command. Do not try it again or do the same in another way; say that it was not done and ask what they want instead.'
const noTool = 'You do not have this tool.'
const fields = (input: unknown): Record<string, unknown> => (typeof input === 'object' && input !== null ? input as Record<string, unknown> : {})

function outputOf(event: { tool_response?: unknown; error?: unknown }): Output {
  if (typeof event.error === 'string') {
    const code = /^Exit code (\d+)\n?/.exec(event.error)
    return { text: code ? event.error.slice(code[0].length) : event.error, code: code ? Number(code[1]) : null, background: null }
  }
  const said = fields(event.tool_response)
  const background = text(said['backgroundTaskId']) ?? null
  return { text: [text(said['stdout']), text(said['stderr'])].filter(Boolean).join('\n'), code: background || said['interrupted'] === true ? null : 0, background }
}

/** Puts our own check in front of every tool call. It fails closed: an error in here blocks the call. */
export function guards({ check, ask, started, done, tools: ours }: Pick<Turn, 'check' | 'ask' | 'started' | 'done' | 'tools'>): Pick<Options, 'hooks' | 'canUseTool'> {
  const decide = (permissionDecision: 'allow' | 'deny' | 'ask', permissionDecisionReason: string, updatedInput?: Record<string, unknown>): HookJSONOutput =>
    ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision, permissionDecisionReason, ...(updatedInput && { updatedInput }) } })
  const seen = new Map<string, string>()
  const before: HookCallback = (event) => {
    if (event.hook_event_name !== 'PreToolUse') return Promise.resolve({})
    const input = fields(event.tool_input)
    // Our own tools check everything themselves.
    if (ours.some((tool) => ourName(tool) === event.tool_name)) return Promise.resolve(decide('allow', 'A tool of the app'))
    const act = actOf(event.tool_name, input, event.tool_use_id, event.cwd)
    if (!act) return Promise.resolve(decide('deny', noTool))
    if (act.kind === 'run') seen.set(act.id, act.cwd)
    const verdict = check(act)
    if (verdict.go === 'no') return Promise.resolve(decide('deny', verdict.why))
    if (verdict.go === 'yes') started(act)
    return Promise.resolve(decide(verdict.go === 'yes' ? 'allow' : 'ask', 'Checked by the app', pinned(act, input, verdict.file)))
  }
  const after: HookCallback = (event) => {
    if (event.hook_event_name === 'PostToolUse' || event.hook_event_name === 'PostToolUseFailure') {
      const act = actOf(event.tool_name, fields(event.tool_input), event.tool_use_id, event.cwd)
      if (act) done(act, event.hook_event_name === 'PostToolUse', ...(act.kind === 'run' ? [outputOf(event)] : []))
    }
    return Promise.resolve({})
  }
  return {
    hooks: { PreToolUse: [{ hooks: [before], onFailure: 'block' }], PostToolUse: [{ hooks: [after] }], PostToolUseFailure: [{ hooks: [after] }] },
    canUseTool: async (tool, input, about) => {
      const id = about?.toolUseID ?? ''
      const act = actOf(tool, input, id, seen.get(id) ?? '/')
      if (!act) return { behavior: 'deny', message: noTool }
      const first = check(act)
      if (first.go === 'no') return { behavior: 'deny', message: first.why }
      if (first.go === 'ask' && !await ask(act)) return { behavior: 'deny', message: act.kind === 'run' ? noCommand : 'The user said no to this change. Do not try it again; ask what they want instead.' }
      // The folder may have changed while the question was open.
      const now = check(act)
      if (now.go === 'no') return { behavior: 'deny', message: now.why }
      started(act)
      return { behavior: 'allow', updatedInput: pinned(act, input, now.file) }
    }
  }
}

/** What a turn used. For a conversation that goes on, Claude counts from its very beginning, so `spent` is taken off. */
function costOf({ usage, total_cost_usd: total }: SDKResultMessage, spent: number): Step {
  return {
    type: 'cost', total, usd: Math.max(0, total - spent), read: usage.input_tokens + (usage.cache_creation_input_tokens ?? 0),
    cached: usage.cache_read_input_tokens ?? 0, written: usage.output_tokens
  }
}

const isEmpty = (message: SDKResultMessage): boolean => message.num_turns === 0 && message.subtype === 'success' && !message.is_error

/** Turns Claude's messages into ours, and its failures into `ProviderTrouble`. */
export async function* steps(messages: AsyncIterable<SDKMessage>, spent = 0): AsyncGenerator<Step> {
  let held = 0
  let said = false
  let limit: number | undefined
  let wrong: ProviderTrouble | null = null
  try {
    for await (const message of messages) {
      if (message.type === 'system' && message.subtype === 'init') yield { type: 'session', id: message.session_id }
      else if (message.type === 'system' && message.subtype === 'api_retry' && message.error_status === null && message.attempt >= 3) throw troubleOf('offline', '')
      else if (message.type === 'system' && message.subtype === 'compact_boundary') {
        held = message.compact_metadata.post_tokens ?? 0
        yield { type: 'compacted' }
      } else if (message.type === 'rate_limit_event' && message.rate_limit_info.status === 'rejected') limit = message.rate_limit_info.resetsAt
      else if (message.type === 'stream_event' && message.parent_tool_use_id === null) {
        const { event } = message
        // Everything the model read for this step is what the conversation holds, and then its answer comes on top.
        if (event.type === 'message_start') {
          const { usage } = event.message
          held = usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0)
        } else if (event.type === 'message_delta') held += event.usage.output_tokens
        // Text before and after using a file is two paragraphs of one answer.
        if (event.type === 'content_block_start' && event.content_block.type === 'text' && said) yield { type: 'text', text: '\n\n' }
        if (event.type !== 'content_block_delta' || event.delta.type !== 'text_delta' || !event.delta.text) continue
        said = true
        yield { type: 'text', text: event.delta.text }
      } else if (message.type === 'assistant' && message.error) {
        wrong = troubleOf(message.error, message.message.content.map((part) => (part.type === 'text' ? part.text : '')).join(' '), limit)
      } else if (message.type === 'result' && isEmpty(message)) continue
      else if (message.type === 'result') {
        yield costOf(message, spent)
        if (held) yield { type: 'fill', fill: { used: held, size: roomFor } }
        if (message.subtype === 'error_max_budget_usd') throw new ProviderTrouble('budget', 'This reached the most that one message may cost.')
        if (message.subtype === 'error_max_turns') throw new ProviderTrouble('steps', 'This took more steps than one answer may have, so it stopped here. Write “go on” to continue.')
        if (message.subtype !== 'success' || message.is_error) throw wrong ?? troubleOf('unknown', message.subtype === 'success' ? message.result : message.errors.join(' '), limit)
        if (message.stop_reason === 'refusal' && !said) throw new ProviderTrouble('refused', 'Claude did not want to answer this. Try to ask it in another way.')
      }
    }
  } catch (error) {
    if (error instanceof ProviderTrouble) throw error
    throw wrong ?? troubleOf('unknown', error instanceof Error ? error.message : '', limit)
  }
}

type Limits = NonNullable<SDKControlGetUsageResponse['rate_limits']>

/** The limits of a Claude plan. Anything that has no number is left out. */
export function limitsOf(limits: Limits | null | undefined): PlanLimit[] {
  const out: PlanLimit[] = []
  const add = (name: string, short: string, limit: { utilization: number | null; resets_at: string | null } | null | undefined): void => {
    if (typeof limit?.utilization !== 'number' || out.some((one) => one.name === name)) return
    const resets = Date.parse(limit.resets_at ?? '')
    out.push({ provider: 'claude', name, short, left: Math.round(Math.min(100, Math.max(0, 100 - limit.utilization))), resets: Number.isNaN(resets) ? null : resets })
  }
  add('5 hours', '5h', limits?.five_hour)
  add('This week', 'Week', limits?.seven_day)
  add('Opus this week', 'Opus', limits?.seven_day_opus)
  add('Sonnet this week', 'Sonnet', limits?.seven_day_sonnet)
  for (const one of limits?.model_scoped ?? []) add(`${one.display_name} this week`, one.display_name.split(' ')[0] ?? '', one)
  return out
}

export class ClaudeProvider implements AgentProvider {
  readonly id = 'claude'
  readonly name = 'Claude'
  readonly small = 'haiku'
  readonly ways: readonly WayInfo[] = [
    { id: 'account', name: 'Claude Code', about: 'Your Claude plan', need: 'Claude Code, signed in on this computer', pay: 'Nothing extra, it uses your plan', models: 'Claude' },
    { id: 'key', name: 'Claude API', about: 'Pay for what you use', need: 'A key from platform.claude.com', pay: 'Anthropic, for what your agents use', models: 'Claude' }
  ]

  async accepts(key: string): Promise<boolean | null> {
    try {
      const { status } = await fetch(`${(process.env['ANTHROPIC_BASE_URL'] ?? 'https://api.anthropic.com').replace(/\/+$/, '')}/v1/models?limit=1`, {
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, signal: AbortSignal.timeout(10_000)
      })
      return status === 401 ? false : status < 400 ? true : null
    } catch {
      return null
    }
  }

  look(key: string | null): Promise<ProviderState> {
    return this.quietly(key, async (session) => {
      const [models, account] = await Promise.all([session.supportedModels(), session.accountInfo()])
      const other = account.apiProvider && account.apiProvider !== 'firstParty'
      const ready = Boolean(key ?? account.subscriptionType ?? account.apiKeySource ?? other) || (account.tokenSource ?? 'none') !== 'none'
      return {
        ready,
        account: !ready ? 'Claude Code is not signed in on this computer. Open a terminal, type claude, and sign in. Then try again here. You can also use the Claude API.'
          : key ? 'Uses your API key.'
            : account.subscriptionType ? `Uses the Claude sign-in on this computer (${account.subscriptionType}).` : 'Uses the Claude access that is set up on this computer.',
        // “Default” is Claude's own choice. The town has its own.
        models: models.filter((one) => one.value !== 'default').map((one) => ({
          id: one.value, ...title(one), thinking: (one.supportsEffort ? one.supportedEffortLevels ?? [] : []).map(level)
        }))
      }
    })
  }

  left(): Promise<PlanLimit[]> {
    return this.quietly(null, async (session) =>
      limitsOf((await session.usage_EXPERIMENTAL_MAY_CHANGE_DO_NOT_RELY_ON_THIS_API_YET({ skipBehaviors: true })).rate_limits))
  }

  private async quietly<T>(key: string | null, ask: (session: Query) => Promise<T>): Promise<T> {
    const { query } = await sdk()
    let end = (): void => {}
    const held = new Promise<void>((resolve) => { end = resolve })
    // A conversation that never says anything: enough to ask what there is, and free.
    // eslint-disable-next-line require-yield
    const silence = (async function* () { await held })()
    const session = query({ prompt: silence, options: { ...apart(key, homedir()), tools: [], persistSession: false } })
    const late = setTimeout(() => session.close(), 15_000)
    try {
      return await ask(session)
    } finally {
      clearTimeout(late)
      end()
      session.close()
    }
  }

  async *run(turn: Turn): AsyncGenerator<Step> {
    const { query } = await sdk()
    const box = turn.terminal ?? null
    const stop = new AbortController()
    const abort = (): void => stop.abort()
    if (turn.signal.aborted) return
    turn.signal.addEventListener('abort', abort, { once: true })
    const { hooks, canUseTool } = guards({
      check: turn.check, ask: turn.ask, started: turn.started, tools: turn.tools,
      done: (act, ok, output) => {
        if (act.kind === 'run' && output?.background) later(act, output.background)
        turn.done(act, ok, output)
      }
    })
    const names = new Map<string, string>()
    let live: string[] = []
    let resting = false
    let finish = (): void => {}
    const held = new Promise<void>((resolve) => { finish = resolve })
    const prompt = (async function* (): AsyncGenerator<SDKUserMessage> {
      yield { type: 'user', message: { role: 'user', content: contentOf(turn) }, parent_tool_use_id: null }
      await held
    })()
    const session = query({
      prompt,
      options: {
        ...apart(turn.key, turn.folder, box),
        hooks: { ...hooks, UserPromptSubmit: [{ hooks: [() => Promise.resolve(resting ? { continue: false, stopReason: 'The answer is over.', decision: 'block' as const, reason: 'The answer is over.' } : {})] }] },
        ...(canUseTool && { canUseTool }),
        abortController: stop,
        tools: turn.files ? [...Object.keys(tools), ...(box ? [command] : [])] : [],
        mcpServers: await serve(turn.tools),
        persistSession: turn.keep,
        maxBudgetUsd: turn.budget,
        model: turn.model,
        ...(turn.thinking && { effort: turn.thinking as NonNullable<Options['effort']> }),
        ...(turn.session && { resume: turn.session, ...(turn.fork && { forkSession: true }) }),
        maxTurns: turn.steps,
        // Not recorded, so changed instructions count from the next message on.
        systemPrompt: { type: 'custom', prompt: turn.system, snapshot: false },
        includePartialMessages: true,
        verbatimPrompts: true
      }
    })
    const tell = (): void => turn.background?.(live.map((id): Background => ({ id, command: names.get(id) ?? 'a command', stop: () => session.stopTask(id).catch(() => {}) })))
    const later = ({ command: line }: RunAct, id: string): void => {
      names.set(id, line)
      if (!live.includes(id)) live = [...live, id]
      tell()
    }
    const notice = (message: SDKMessage): void => {
      if (message.type !== 'system' || message.subtype !== 'background_tasks_changed') return
      live = message.tasks.map(({ task_id }) => task_id)
      tell()
    }
    const rest = async (messages: AsyncIterator<SDKMessage>): Promise<void> => {
      try {
        while (live.length) {
          const next = await messages.next()
          if (next.done) break
          notice(next.value)
        }
      } catch {
        live = []
      } finally {
        live = []
        finish()
        session.close()
        tell()
      }
    }
    const messages = session[Symbol.asyncIterator]()
    const answer = async function* (): AsyncGenerator<SDKMessage> {
      for (;;) {
        const { done, value } = await messages.next()
        if (done) return
        notice(value)
        const last = value.type === 'result' && !isEmpty(value)
        if (last) resting = true
        yield value
        if (last && live.length) return
        if (last) finish()
      }
    }
    let whole = false
    try {
      yield* steps(withPrivacy(answer()), turn.spent)
      whole = true
    } finally {
      turn.signal.removeEventListener('abort', abort)
      if (whole && live.length && !turn.signal.aborted) void rest(messages)
      else {
        finish()
        session.close()
        if (live.length) {
          live = []
          tell()
        }
      }
    }
  }

  async has(session: string, folder: string): Promise<boolean> {
    const { getSessionInfo } = await sdk()
    return await getSessionInfo(session, { dir: folder }).catch(() => undefined) !== undefined
  }

  async forget(session: string, folder: string): Promise<void> {
    const { deleteSession } = await sdk()
    await deleteSession(session, { dir: folder })
  }
}
