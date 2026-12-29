import { execFile } from 'node:child_process'
import { existsSync, realpathSync, statSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, rmSync, rmdirSync, unlinkSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import type { Seen, TerminalMode } from '../../shared/town'
import type { TerminalReady } from '../../shared/agent-events'
import { browserPlaces, openings, type Guard } from './secrets'

export interface Access { mode: TerminalMode; why: string; seen: Seen[]; guard: Guard; temp: string }
export interface Box { mode: 'own' | 'full'; read: string[]; write: string[]; temp: string; path: string; mark: string; veil: string[] }

const run = (file: string, args: string[], env: NodeJS.ProcessEnv, timeout: number): Promise<string | null> =>
  new Promise((resolve) => {
    const child = execFile(file, args, { env, timeout, windowsHide: true, killSignal: 'SIGKILL' }, (error, out) => resolve(error ? null : out))
    child.stdin?.end()
  })

export const findIn = (path: string, name: string): string | null =>
  path.split(delimiter).filter(Boolean).map((folder) => join(folder, name)).find((file) => existsSync(file)) ?? null

/** The shell that commands run in on Windows. */
export const gitBash = (env: NodeJS.ProcessEnv): string | null =>
  [env['CLAUDE_CODE_GIT_BASH_PATH'], 'C:\\Program Files\\Git\\bin\\bash.exe', 'C:\\Program Files (x86)\\Git\\bin\\bash.exe', findIn(env['PATH'] ?? '', 'bash.exe')]
    .find((file) => file && existsSync(file) && !/system32/i.test(file)) ?? null

const missing = 'Own folders needs two small system programs that keep an agent inside its folders: bubblewrap and socat. On Ubuntu, install them with "sudo apt install bubblewrap socat".'

export class Terminals {
  readonly home = homedir()
  private found: Promise<string> | null = null
  private state: TerminalReady | null = null
  private base: string | null = null

  constructor(private readonly app: string, private readonly env: NodeJS.ProcessEnv = process.env) {}

  path(): Promise<string> {
    return this.found ??= this.login()
  }

  private async login(): Promise<string> {
    const here = this.env['PATH'] ?? ''
    if (process.platform === 'win32') return here
    const shell = this.env['SHELL'] ?? '/bin/bash'
    const said = /\/(?:bash|zsh)$/.test(shell) ? await run(shell, ['-ilc', 'printf "\\n<<%s>>\\n" "$PATH"'], this.env, 5000) : null
    const theirs = /<<([^\n]*)>>/.exec(said ?? '')?.[1] ?? ''
    return [...new Set([...here.split(delimiter), ...theirs.split(delimiter)])].filter((folder) => folder.startsWith('/')).join(delimiter)
  }

  async ready(again = false): Promise<TerminalReady> {
    if (!again && this.state) return this.state
    return this.state = await this.probe()
  }

  private async probe(): Promise<TerminalReady> {
    if (process.platform === 'win32') {
      const full = gitBash(this.env) !== null
      return { own: false, full, why: full ? 'Own folders does not work on Windows yet.' : 'The terminal needs Git for Windows. Install it from git-scm.com, then open this page again.' }
    }
    if (process.platform === 'darwin') return { own: existsSync('/usr/bin/sandbox-exec'), full: true, why: '' }
    const path = await this.path()
    const bwrap = findIn(path, 'bwrap')
    if (!bwrap || !findIn(path, 'socat')) return { own: false, full: true, why: missing }
    const works = await run(bwrap, ['--ro-bind', '/', '/', '--unshare-user', '--unshare-pid', '--unshare-net', '--proc', '/proc', '--dev', '/dev', '/bin/true'], this.env, 5000)
    return works === null ? { own: false, full: true, why: 'Own folders does not work here: this system does not let the app build a closed space for an agent.' } : { own: true, full: true, why: '' }
  }

  temp(agent: string): string {
    this.base ??= mkdtempSync(join(tmpdir(), 'ow-'))
    const folder = join(this.base, agent)
    mkdirSync(folder, { recursive: true, mode: 0o700 })
    return folder
  }

  guard(mine: string[]): Guard {
    return { home: this.home, app: this.app, mine }
  }

  async box(mode: 'own' | 'full', mark: string, seen: Seen[], guard: Guard, temp: string, own: string[], extra: string[]): Promise<Box> {
    const path = await this.path()
    if (mode === 'full') return { mode, read: [], write: [], temp, path, mark, veil: await this.veil(guard) }
    const opened = seen.map((one) => ({ write: one.write, paths: openings(guard, one.path) }))
    return {
      mode, temp, path, mark, veil: [],
      write: [...own, temp, ...opened.filter(({ write }) => write).flatMap(({ paths }) => paths)],
      read: [...new Set([...own, temp, ...extra, ...opened.flatMap(({ paths }) => paths), ...system, ...toolsIn(path, this.home)])]
    }
  }

  /** What goes before a command so the folders of the user's browsers are empty for it and all it starts. */
  async veil(guard: Guard): Promise<string[]> {
    if (process.platform !== 'linux') return []
    const places = [...new Set(browserPlaces(guard).filter((path) => existsSync(path) && statSync(path).isDirectory()).map((path) => realpathSync(path)))]
    const bwrap = places.length ? findIn(await this.path(), 'bwrap') : null
    if (!bwrap) return []
    const before = [bwrap, '--dev-bind', '/', '/', ...places.flatMap((path) => ['--tmpfs', path]), '--die-with-parent', '--']
    return await run(bwrap, [...before.slice(1), '/bin/true'], this.env, 5000) === null ? [] : before
  }

  close(): void {
    if (this.base) rmSync(this.base, { recursive: true, force: true, maxRetries: 2 })
  }
}

const system = (process.platform === 'darwin'
  ? ['/usr', '/bin', '/sbin', '/System', '/Library', '/Applications/Xcode.app', '/opt', '/etc', '/private/etc', '/private/var/select', '/var/select', '/dev', '/tmp/claude']
  : ['/usr', '/bin', '/sbin', '/lib', '/lib32', '/lib64', '/etc', '/opt', '/nix', '/sys', '/proc', '/dev']).filter((folder) => existsSync(folder))

export function toolsIn(path: string, home: string): string[] {
  const kits = path.split(delimiter).filter((folder) => folder.startsWith(`${home}/`)).map(dirname).filter((folder) => existsSync(join(folder, 'lib', 'node_modules')))
  const known = ['.cargo/bin', '.rustup/toolchains', '.rustup/settings.toml', '.bun/bin', '.deno/bin'].map((name) => join(home, name)).filter((folder) => existsSync(folder))
  return [...new Set([...kits, ...known])]
}

const leftovers = ['.bash_profile', '.bashrc', '.claude', '.gitconfig', '.gitmodules', '.idea', '.mcp.json', '.profile', '.ripgreprc', '.vscode', '.zprofile', '.zshrc']

const inside = (folder: string): string[] => {
  try {
    return readdirSync(folder)
  } catch {
    return []
  }
}

export function tidy(folder: string): void {
  const sweep = (path: string): void => {
    try {
      const it = lstatSync(path)
      if (it.isDirectory()) rmdirSync(path)
      else if (it.isFile() && it.size === 0 && (it.mode & 0o222) === 0) unlinkSync(path)
    } catch {
      return
    }
  }
  const claude = join(folder, '.claude')
  for (const name of inside(claude)) sweep(join(claude, name))
  for (const name of leftovers) sweep(join(folder, name))
}
