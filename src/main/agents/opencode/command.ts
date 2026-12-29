import { spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { createWriteStream, existsSync, rmSync } from 'node:fs'
import type { Server } from 'node:http'
import { join } from 'node:path'
import { cleaned } from '../environment'
import type { Background, RunAct, Turn } from '../provider'
import { type Box, findIn, gitBash } from '../terminal'
import { openProxy } from './proxy'
import type { Offered } from './server'

export const noCommand = 'The user said no to this command. Do not try it again or do the same in another way; say that it was not done and ask what they want instead.'
export const onlyLinux = 'With an OpenCode model, Own folders works only on Linux for now. Tell the user to choose Full computer under Terminal in your settings, or a model of another AI provider.'
const [usual, longest, room] = [120_000, 600_000, 30_000]
const port = 3128
const local = `http://127.0.0.1:${port}`

const about = `Runs a command with bash in your folder and gives back what it prints and its exit code. Each call is a new shell. It may take ${usual / 1000} seconds, or as long as "timeout" says, at most ${longest / 1000}. For servers, watchers and other long jobs use run_in_background: then the answer comes at once, with the id for stop_command and the file its output goes to. To read, search, write or change files, use your file tools instead.`
const schema = {
  type: 'object',
  properties: {
    command: { type: 'string', description: 'The command.' },
    timeout: { type: 'number', description: 'How long it may take, in seconds.' },
    run_in_background: { type: 'boolean', description: 'Starts it and goes on without waiting for its end.' }
  },
  required: ['command']
}

export function closed(box: Box, shell: string, folder: string, line: string, socket: string, bwrap: string): string[] {
  const places = new Map(box.read.filter((path) => path !== '/proc' && path !== '/dev').map((path) => [path, '--ro-bind']))
  for (const path of box.write) places.set(path, '--bind')
  const binds = [...places].filter(([path]) => existsSync(path)).sort(([a], [b]) => a.length - b.length).flatMap(([path, how]) => [how, path, path])
  const begin = `socat TCP4-LISTEN:${port},bind=127.0.0.1,fork,reuseaddr UNIX-CONNECT:"$1" </dev/null >/dev/null 2>&1 & for i in {1..50}; do (exec 3<>/dev/tcp/127.0.0.1/${port}) 2>/dev/null && break; sleep 0.02; done; exec "$2" -c "$3"`
  return [
    bwrap, '--unshare-user', '--unshare-pid', '--unshare-ipc', '--unshare-net', '--die-with-parent', '--new-session',
    '--tmpfs', '/tmp', ...binds, '--proc', '/proc', '--dev', '/dev', '--remount-ro', '/', '--chdir', folder, '--', shell, '-c', begin, 'bash', socket, shell, line
  ]
}

const throughProxy = {
  ...Object.fromEntries(['http_proxy', 'https_proxy', 'all_proxy'].flatMap((name) => [[name, local], [name.toUpperCase(), local]])),
  no_proxy: 'localhost,127.0.0.1,::1', NO_PROXY: 'localhost,127.0.0.1,::1', NODE_USE_ENV_PROXY: '1'
}

export class Tape {
  private head = ''
  private tail = ''
  private lost = 0

  add(text: string): void {
    const free = room / 2 - this.head.length
    this.head += text.slice(0, Math.max(0, free))
    const all = this.tail + text.slice(Math.max(0, free))
    this.tail = all.slice(-room / 2)
    this.lost += all.length - this.tail.length
  }

  text(): string {
    return `${this.head}${this.lost ? `\n… ${this.lost} characters left out …\n` : ''}${this.tail}`
  }
}

type Host = Pick<Turn, 'folder' | 'check' | 'ask' | 'started' | 'done' | 'background' | 'signal'>

export class Commands {
  private running = new Set<ChildProcess>()
  private live = new Map<string, Background>()
  private proxy: Promise<{ server: Server; path: string }> | null = null
  private n = 0
  private over = false

  constructor(private readonly host: Host, private readonly box: Box) {}

  tool(): Offered {
    return { name: 'run_command', about, schema, call: (input) => this.run(input) }
  }

  rest(): void {
    this.over = true
    this.shut()
  }

  stop(): void {
    this.over = true
    for (const child of this.running) this.end(child)
    this.shut()
  }

  private shut(): void {
    if (!this.over || this.running.size) return
    void this.proxy?.then(({ server, path }) => {
      server.close()
      server.closeAllConnections()
      rmSync(path, { force: true })
    }).catch(() => {})
    this.proxy = null
  }

  private async run(input: Record<string, unknown>): Promise<{ ok: boolean; text: string }> {
    const { host } = this
    if (this.box.mode === 'own' && process.platform !== 'linux') return { ok: false, text: onlyLinux }
    const command = input['command']
    if (typeof command !== 'string' || !command.trim() || command.includes('\0')) return { ok: false, text: 'Give the command as a text.' }
    const act: RunAct = { kind: 'run', id: `c${++this.n}-${randomBytes(4).toString('hex')}`, command, cwd: host.folder, background: input['run_in_background'] === true }
    const first = host.check(act)
    if (first.go === 'no') return { ok: false, text: first.why }
    if (first.go === 'ask' && !await host.ask(act)) return { ok: false, text: noCommand }
    const now = host.check(act)
    if (now.go === 'no') return { ok: false, text: now.why }
    if (host.signal.aborted || this.over) return { ok: false, text: 'This was stopped.' }
    const wanted = Number(input['timeout'])
    const most = wanted > 0 ? Math.min(longest, wanted * 1000) : usual
    host.started(act)
    try {
      return await this.start(act, most)
    } catch (error) {
      console.error('A command could not start', error instanceof Error ? error.name : '')
      const text = 'The command could not be started here.'
      host.done(act, false, { text, code: null, background: null })
      return { ok: false, text }
    }
  }

  private async line(act: RunAct): Promise<{ file: string; args: string[]; env: NodeJS.ProcessEnv }> {
    const { box, host } = this
    const env = cleaned(process.env, box)
    const shell = process.platform === 'win32' ? gitBash(process.env) : '/bin/bash'
    if (!shell) throw new Error('No shell')
    if (box.mode === 'full') {
      const [file = shell, ...args] = [...box.veil, shell, '-c', act.command]
      return { file, args, env }
    }
    const bwrap = process.platform === 'linux' ? findIn(box.path, 'bwrap') : null
    if (!bwrap) throw new Error('No closed space')
    const { path } = await (this.proxy ??= this.open())
    const [file = bwrap, ...args] = closed(box, shell, host.folder, act.command, path, bwrap)
    return { file, args, env: { ...env, ...throughProxy } }
  }

  private async open(): Promise<{ server: Server; path: string }> {
    const path = join(this.box.temp, `net-${randomBytes(6).toString('hex')}`)
    return { server: await openProxy(path), path }
  }

  private async start(act: RunAct, most: number): Promise<{ ok: boolean; text: string }> {
    const { host, box } = this
    const { file, args, env } = await this.line(act)
    if (host.signal.aborted || this.over) throw new Error('Stopped')
    const child = spawn(file, args, { cwd: host.folder, env, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32', windowsHide: true })
    this.running.add(child)
    const ended = new Promise<number | null>((resolve) => {
      let code: number | null = null
      child.once('exit', (got) => {
        code = got
        setTimeout(() => { child.stdout.destroy(); child.stderr.destroy() }, 500).unref()
      })
      child.once('close', () => resolve(code))
      child.once('error', () => resolve(null))
    })
    void ended.then(() => {
      this.running.delete(child)
      this.shut()
    })
    await new Promise<void>((resolve, reject) => child.once('spawn', resolve).once('error', reject))
    if (act.background) return this.keep(act, child, ended, join(box.temp, `${act.id}.log`))
    const tape = new Tape()
    for (const stream of [child.stdout, child.stderr]) stream.setEncoding('utf8').on('data', (text: string) => tape.add(text))
    let late = false
    const timer = setTimeout(() => {
      late = true
      this.end(child)
    }, most)
    const code = await ended
    clearTimeout(timer)
    const text = tape.text()
    host.done(act, code === 0, { text, code: late ? null : code, background: null })
    const note = late ? `Stopped after ${most / 1000} seconds, because it took too long.` : code === 0 ? '' : code === null ? 'It was stopped.' : `Exit code ${code}`
    return { ok: code === 0 && !late, text: [text, note].filter(Boolean).join('\n') || 'It ran and printed nothing.' }
  }

  private keep(act: RunAct, child: ChildProcess, ended: Promise<unknown>, log: string): { ok: boolean; text: string } {
    const file = createWriteStream(log, { mode: 0o600 })
    file.on('error', () => {})
    let left = 50 * 1024 * 1024
    for (const stream of [child.stdout, child.stderr]) stream?.on('data', (part: Buffer) => {
      left -= part.length
      if (left > 0) file.write(part)
    })
    this.live.set(act.id, { id: act.id, command: act.command, stop: async () => {
      this.end(child)
      await ended
    } })
    const tell = (): void => this.host.background?.([...this.live.values()])
    tell()
    void ended.then(() => {
      file.end()
      this.live.delete(act.id)
      tell()
    })
    const text = `It runs in the background now. Its id is ${act.id}, and its output goes to ${log}`
    this.host.done(act, true, { text, code: null, background: act.id })
    return { ok: true, text }
  }

  private end(child: ChildProcess): void {
    const { pid } = child
    if (!pid || child.exitCode !== null || child.signalCode !== null) return
    if (process.platform === 'win32') {
      spawn('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' }).on('error', () => {})
      return
    }
    const send = (name: 'SIGTERM' | 'SIGKILL'): void => {
      try {
        process.kill(-pid, name)
      } catch {
        return
      }
    }
    send('SIGTERM')
    setTimeout(() => { if (child.exitCode === null && child.signalCode === null) send('SIGKILL') }, 1500)
  }
}
