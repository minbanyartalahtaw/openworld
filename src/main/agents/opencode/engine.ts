import { type ChildProcess, spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { closeSync, ftruncateSync, mkdirSync, openSync, unlinkSync, writeSync } from 'node:fs'
import { get, type IncomingMessage } from 'node:http'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { setTimeout as pause } from 'node:timers/promises'
import { markName } from '../processes'
import type { Box } from '../terminal'
import { type Offer, go, idOf, zen } from './models'

export interface Happening { type: string; data: Record<string, unknown> }
export interface Start { home: string; cache: string; folder: string; key: string | null; config?: object; box?: Box | null }

export class Refused extends Error {
  constructor(readonly status: number, readonly tag: string) { super(`The engine said ${status}`) }
}

export function program(): string {
  const [system, file] = process.platform === 'win32' ? ['windows', 'opencode.exe'] : [process.platform, 'opencode']
  const found = createRequire(import.meta.url).resolve(`@opencode/cli-${system}-${process.arch}/bin/${file}`)
  return found.replace(/app\.asar(?=[\\/])/, 'app.asar.unpacked')
}

const passed = /^(?:https?_proxy|all_proxy|ssl_cert_file|ssl_cert_dir|node_extra_ca_certs|lang|lc_all|systemroot|systemdrive|windir|comspec|pathext|temp|tmp|tmpdir|processor_architecture)$/i

const without = [
  'tools', 'tool.shell', 'home-memory', 'provider.discovery', 'tool.subagent', 'tool.skill', 'tool.question', 'tool.websearch', 'tool.cd', 'tool.machine', 'tool.handoff', 'tool.artifact',
  'tool.automation', 'tool.todo', 'goal', 'plan', 'browser', 'tools.mcp-events', 'tools.mcp-resources'
].map((name) => `-opencode.${name}`)

const hidden = 'OPENWORLD_OPENCODE_KEY'

function configFor(key: string | null, more: object): object {
  const apiKey = process.platform === 'win32' ? `{env:${hidden}}` : '{file:/dev/fd/3}'
  return {
    update: 'disable', share: 'disabled', snapshots: false, formatter: false, lsp: false, automations: false, plugins: without,
    policies: [{ action: 'provider.use', resource: '*', effect: 'deny' }, ...[zen, go].map((resource) => ({ action: 'provider.use', resource, effect: 'allow' }))],
    ...(key && { providers: { [zen]: { settings: { apiKey } }, [go]: { settings: { apiKey } } } }),
    ...more
  }
}

export class Engine {
  private constructor(private readonly child: ChildProcess, private readonly url: string, private readonly password: string, private readonly folder: string, private key: number | null) {}

  static async start({ home, cache, folder, key, config = {}, box = null }: Start): Promise<Engine> {
    const password = randomBytes(24).toString('hex')
    for (const path of [home, cache]) mkdirSync(path, { recursive: true, mode: 0o700 })
    const windows = process.platform === 'win32'
    const env: NodeJS.ProcessEnv = {
      ...Object.fromEntries(Object.entries(process.env).filter(([name]) => passed.test(name))),
      PATH: box?.path ?? process.env['PATH'], NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost',
      HOME: home, USERPROFILE: home, APPDATA: join(home, 'config'), LOCALAPPDATA: join(home, 'data'),
      XDG_DATA_HOME: join(home, 'data'), XDG_CONFIG_HOME: join(home, 'config'), XDG_STATE_HOME: join(home, 'state'), XDG_CACHE_HOME: cache,
      OPENCODE_PASSWORD: password, OPENCODE_CONFIG_CONTENT: JSON.stringify(configFor(key, config)), OPENCODE_CONFIG_PROJECT_DISABLE: '1',
      OPENCODE_DISABLE_CLAUDE_CODE: '1', OPENCODE_DISABLE_FILEWATCHER: '1', OPENCODE_DISABLE_AUTOUPDATE: '1',
      ...(box && { TMPDIR: box.temp, [markName]: box.mark }), ...(windows && key && { [hidden]: key })
    }
    let held: number | null = null
    if (key && !windows) {
      const path = join(home, `.${randomBytes(6).toString('hex')}`)
      held = openSync(path, 'wx+', 0o600)
      unlinkSync(path)
      writeSync(held, key)
    }
    const [file = '', ...args] = [...box?.veil ?? [], program(), 'serve', '--stdio', '--port', '0']
    const child = spawn(file, args, { cwd: folder, env, stdio: ['pipe', 'pipe', 'ignore', ...(held === null ? [] : [held])], windowsHide: true })
    child.stdin?.on('error', () => {})
    const said = new Promise<string>((resolve, reject) => {
      child.once('error', reject)
      child.once('exit', () => reject(new Error('The engine ended')))
      createInterface({ input: child.stdout! }).on('line', (line) => {
        try {
          const { url } = JSON.parse(line) as { url?: string }
          if (url?.startsWith('http://127.0.0.1:')) resolve(url)
        } catch {
          return
        }
      })
    })
    const late = setTimeout(() => child.kill('SIGKILL'), 20_000)
    try {
      return new Engine(child, await said, password, folder, held)
    } catch (error) {
      if (held !== null) closeSync(held)
      child.kill('SIGKILL')
      throw error
    } finally {
      clearTimeout(late)
    }
  }

  private get pass(): string {
    return `Basic ${Buffer.from(`opencode:${this.password}`).toString('base64')}`
  }

  get here(): string {
    return `location[directory]=${encodeURIComponent(this.folder)}`
  }

  async call(method: string, path: string, body?: object, wait = 30_000): Promise<unknown> {
    const answer = await fetch(`${this.url}/api/${path}`, {
      method, headers: { authorization: this.pass, ...(body && { 'content-type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }), signal: AbortSignal.timeout(wait)
    })
    const text = await answer.text()
    const said: unknown = text ? JSON.parse(text) : null
    if (!answer.ok) throw new Refused(answer.status, (said as { _tag?: string } | null)?._tag ?? '')
    return said
  }

  async events(): Promise<AsyncGenerator<Happening>> {
    const stream = await new Promise<IncomingMessage>((resolve, reject) => {
      get(`${this.url}/api/event`, { headers: { authorization: this.pass } }, (answer) => (answer.statusCode === 200 ? resolve(answer) : reject(new Refused(answer.statusCode ?? 0, '')))).on('error', reject)
    })
    return (async function* () {
      try {
        for await (const line of createInterface({ input: stream })) if (line.startsWith('data:')) yield JSON.parse(line.slice(5)) as Happening
      } finally {
        stream.destroy()
      }
    })()
  }

  async offers(): Promise<Offer[]> {
    return (await this.call('GET', `model?${this.here}`) as { data: Offer[] }).data
  }

  async whole(model?: string): Promise<Offer[]> {
    let before = 0
    for (let round = 0; round < 40; round++) {
      const all = await this.offers()
      if (model ? all.some((one) => idOf(one) === model) : all.length && all.length === before) return all
      before = all.length
      await pause(250)
    }
    return []
  }

  dropKey(): void {
    if (this.key === null) return
    ftruncateSync(this.key, 0)
    closeSync(this.key)
    this.key = null
  }

  async close(): Promise<void> {
    this.dropKey()
    const { child } = this
    if (child.exitCode !== null || child.signalCode !== null) return
    const gone = new Promise<void>((resolve) => child.once('exit', () => resolve()))
    child.stdin?.end()
    child.kill('SIGTERM')
    const late = setTimeout(() => child.kill('SIGKILL'), 2000)
    await gone
    clearTimeout(late)
  }
}
