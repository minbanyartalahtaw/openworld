import { spawn } from 'node:child_process'
import { closeSync, existsSync, openSync, readdirSync } from 'node:fs'
import { chmod, copyFile, open, realpath, rename, rm } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { syncFolder } from '../store/files'
import type { Outcome } from './index'

type Command = [string, string[]]

const dismissed = 126
const forbidden = ['EACCES', 'EPERM', 'EROFS']
const rpmInstallers: Command[] = [
  ['/usr/bin/zypper', ['--non-interactive', '--no-refresh', 'install', '--allow-unsigned-rpm']],
  ['/usr/bin/dnf', ['install', '-y', '--setopt=localpkg_gpgcheck=False']],
  ['/usr/bin/yum', ['install', '-y', '--setopt=localpkg_gpgcheck=False']]
]

export function installCommand(type: 'deb' | 'rpm', file: string, has = existsSync): Command {
  const found: Command | undefined = type === 'deb'
    ? ['/usr/bin/apt-get', ['install', '-y', '--no-remove', '-o', 'DPkg::Lock::Timeout=60']]
    : rpmInstallers.find(([program]) => has(program))
  if (!found) throw new Error('This system has no known installer for .rpm files')
  const [program, args] = found
  return ['pkexec', ['--disable-internal-agent', program, ...args, file]]
}

export function runInstaller([program, args]: Command): Promise<Outcome> {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, { stdio: ['ignore', 'ignore', 'pipe'] })
    let said = ''
    child.stderr.setEncoding('utf8').on('data', (text: string) => { said = (said + text).slice(-2000) })
    child.on('error', reject)
    child.on('close', (code) => {
      if (code !== 0) console.error(`The installer ended with ${code}`, said)
      resolve(code === 0 ? 'done' : code === dismissed ? 'refused' : 'failed')
    })
  })
}

export const installPackage = async (type: 'deb' | 'rpm', file: string): Promise<Outcome> => runInstaller(installCommand(type, file))

export async function replaceFile(file: string, old: string): Promise<Outcome> {
  const target = await realpath(old)
  const next = join(dirname(target), `.${basename(target)}.update`)
  try {
    await copyFile(file, next)
    await chmod(next, 0o755)
    const handle = await open(next, 'r')
    await handle.sync().finally(() => handle.close())
    await rename(next, target)
    syncFolder(dirname(target))
    return 'done'
  } catch (error) {
    await rm(next, { force: true }).catch(() => {})
    if (!(error instanceof Error && 'code' in error && forbidden.includes(String(error.code)))) throw error
    console.error('The app may not change its own file', error)
    return 'locked'
  }
}

export function openAfter(pid: number, file: string, args: string[]): void {
  const env = { ...process.env }
  for (const name of ['APPDIR', 'APPIMAGE', 'ARGV0', 'OWD']) delete env[name]
  const wait = 'while kill -0 "$0" 2>/dev/null; do sleep 0.2; done; exec "$@"'
  const nothing = openSync('/dev/null', 'r+')
  const inherited = Math.max(...readdirSync('/proc/self/fd').map(Number))
  const stdio = Array<number>(inherited + 1).fill(nothing)
  const child = spawn('/bin/sh', ['-c', wait, String(pid), file, ...args], { cwd: dirname(file), detached: true, env, stdio })
  closeSync(nothing)
  child.on('error', (error) => console.error('The new version could not be opened', error))
  child.unref()
}
