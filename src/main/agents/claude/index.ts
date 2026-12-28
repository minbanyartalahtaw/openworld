import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { HookCallback, HookJSONOutput, ModelInfo, Options, SDKMessage, SDKResultMessage } from '@anthropic-ai/claude-agent-sdk'
import { z } from 'zod'
import type { Choice, WayInfo } from '../../../shared/agent-events'
import type { Act, AgentProvider, ProviderState, Step, Tool, Turn } from '../provider'
import { ProviderTrouble } from '../provider'
import { troubleOf } from './trouble'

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

function environment(key: string | null): Record<string, string | undefined> {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('CLAUDE') || signIn.test(name)))
  if (key) {
    for (const other of ['ANTHROPIC_AUTH_TOKEN', 'CLAUDE_CODE_OAUTH_TOKEN']) delete env[other]
    env['ANTHROPIC_API_KEY'] = key
  }
  return {
    ...env,
    CLAUDE_AGENT_SDK_CLIENT_APP: 'openworld',
    // The app itself only ever talks to the model: no update checks, statistics or error reports.
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
    CLAUDE_CODE_MAX_RETRIES: '4'
  }
}

/** A conversation is summed up at about this many tokens. The engine starts `reserve` tokens before its window is full. */
const roomFor = 100_000
const reserve = 33_000

/** Every option that keeps the user's own Claude Code set-up out: settings, hooks, skills, tools and CLAUDE.md. */
const apart = (key: string | null, cwd: string): Options => ({
  cwd,
  env: environment(key),
  pathToClaudeCodeExecutable: program(),
  settingSources: [],
  strictMcpConfig: true,
  skills: [],
  plugins: [{ type: 'local', path: privacyPlugin() }],
  settings: { disableBundledSkills: true, autoMemoryEnabled: false, disableClaudeAiConnectors: true, disableWorkflows: true, autoCompactEnabled: true, autoCompactWindow: roomFor + reserve },
  settingsDelivery: 'initialize',
  permissionMode: 'default'
})

/** The full name comes first in the description when the name alone is short, such as “Haiku”. */
export function title({ displayName, description }: Pick<ModelInfo, 'displayName' | 'description'>): { name: string; about: string } {
  const [first = '', ...rest] = description.split(' · ')
  return rest.length && first.startsWith(displayName) ? { name: first, about: rest.join('. ') } : { name: displayName, about: description }
}

const levels: Record<string, string> = { low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Extra high', max: 'Highest' }
const level = (id: string): Choice => ({ id, name: levels[id] ?? id })

const tools = { Read: 'read', Write: 'write', Edit: 'edit', Glob: 'list', Grep: 'search' } as const
const isTool = (name: string): name is keyof typeof tools => name in tools
const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined)

/** What a tool call wants, in our words. Null for a tool that agents do not have. */
export function actOf(tool: string, input: Record<string, unknown>): Act | null {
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
const pinned = (act: Act, input: Record<string, unknown>, file: string): Record<string, unknown> =>
  ({ ...input, [act.kind === 'list' || act.kind === 'search' ? 'path' : 'file_path']: file })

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

const noTool = 'You do not have this tool.'
const fields = (input: unknown): Record<string, unknown> => (typeof input === 'object' && input !== null ? input as Record<string, unknown> : {})

/** Puts our own check in front of every tool call. It fails closed: an error in here blocks the call. */
export function guards({ check, ask, started, done, tools: ours }: Pick<Turn, 'check' | 'ask' | 'started' | 'done' | 'tools'>): Pick<Options, 'hooks' | 'canUseTool'> {
  const decide = (permissionDecision: 'allow' | 'deny' | 'ask', permissionDecisionReason: string, updatedInput?: Record<string, unknown>): HookJSONOutput =>
    ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision, permissionDecisionReason, ...(updatedInput && { updatedInput }) } })
  const before: HookCallback = (event) => {
    if (event.hook_event_name !== 'PreToolUse') return Promise.resolve({})
    const input = fields(event.tool_input)
    // Our own tools check everything themselves.
    if (ours.some((tool) => ourName(tool) === event.tool_name)) return Promise.resolve(decide('allow', 'A tool of the app'))
    const act = actOf(event.tool_name, input)
    if (!act) return Promise.resolve(decide('deny', noTool))
    const verdict = check(act)
    if (verdict.go === 'no') return Promise.resolve(decide('deny', verdict.why))
    if (verdict.go === 'yes') started(act)
    return Promise.resolve(decide(verdict.go === 'yes' ? 'allow' : 'ask', 'Checked by the app', pinned(act, input, verdict.file)))
  }
  const after: HookCallback = (event) => {
    if (event.hook_event_name === 'PostToolUse' || event.hook_event_name === 'PostToolUseFailure') {
      const act = actOf(event.tool_name, fields(event.tool_input))
      if (act) done(act, event.hook_event_name === 'PostToolUse')
    }
    return Promise.resolve({})
  }
  return {
    hooks: { PreToolUse: [{ hooks: [before], onFailure: 'block' }], PostToolUse: [{ hooks: [after] }], PostToolUseFailure: [{ hooks: [after] }] },
    canUseTool: async (tool, input) => {
      const act = actOf(tool, input)
      if (!act) return { behavior: 'deny', message: noTool }
      const first = check(act)
      if (first.go === 'no') return { behavior: 'deny', message: first.why }
      if (first.go === 'ask' && !await ask(act)) return { behavior: 'deny', message: 'The user said no to this change. Do not try it again; ask what they want instead.' }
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
      } else if (message.type === 'result') {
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

export class ClaudeProvider implements AgentProvider {
  readonly id = 'claude'
  readonly name = 'Claude'
  readonly small = 'haiku'
  readonly ways: readonly WayInfo[] = [
    { id: 'account', name: 'Claude Code', about: 'Uses the account you are signed in to with Claude Code on this computer. Answers count toward your Claude plan.' },
    { id: 'key', name: 'Claude API', about: 'Uses an API key that you make at platform.claude.com. You pay Anthropic for what your agents use.' }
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

  async look(key: string | null): Promise<ProviderState> {
    const { query } = await sdk()
    let end = (): void => {}
    const held = new Promise<void>((resolve) => { end = resolve })
    // A conversation that never says anything: enough to ask what there is, and free.
    // eslint-disable-next-line require-yield
    const silence = (async function* () { await held })()
    const session = query({ prompt: silence, options: { ...apart(key, homedir()), tools: [], persistSession: false } })
    const late = setTimeout(() => session.close(), 15_000)
    try {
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
    } finally {
      clearTimeout(late)
      end()
      session.close()
    }
  }

  async *run(turn: Turn): AsyncGenerator<Step> {
    const { query } = await sdk()
    const stop = new AbortController()
    const abort = (): void => stop.abort()
    if (turn.signal.aborted) return
    turn.signal.addEventListener('abort', abort, { once: true })
    try {
      yield* steps(withPrivacy(query({
        prompt: turn.prompt,
        options: {
          ...apart(turn.key, turn.folder),
          ...guards(turn),
          abortController: stop,
          tools: turn.files ? Object.keys(tools) : [],
          mcpServers: await serve(turn.tools),
          persistSession: turn.keep,
          maxBudgetUsd: turn.budget,
          model: turn.model,
          ...(turn.thinking && { effort: turn.thinking as NonNullable<Options['effort']> }),
          ...(turn.session && { resume: turn.session }),
          maxTurns: turn.steps,
          // Not recorded, so changed instructions count from the next message on.
          systemPrompt: { type: 'custom', prompt: turn.system, snapshot: false },
          includePartialMessages: true,
          verbatimPrompts: true
        }
      })), turn.spent)
    } finally {
      turn.signal.removeEventListener('abort', abort)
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
