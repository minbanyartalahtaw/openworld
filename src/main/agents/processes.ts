import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, readdirSync, readlinkSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'

export const markName = 'OPENWORLD_RUN'
const isEngine = (path: string): boolean => /claude-agent-sdk|@opencode[\\/]cli-/.test(path)
interface Process { pid: number; parent: number; ours: boolean; engine: boolean }

function onLinux(mark: string): Process[] {
  return readdirSync('/proc').filter((name) => /^\d+$/.test(name)).flatMap((name) => {
    try {
      const stat = readFileSync(`/proc/${name}/stat`, 'utf8')
      const parent = Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1])
      let ours = false
      let engine = false
      try {
        engine = isEngine(readlinkSync(`/proc/${name}/exe`))
        ours = readFileSync(`/proc/${name}/environ`, 'utf8').split('\0').includes(`${markName}=${mark}`)
      } catch {
        return [{ pid: Number(name), parent, ours, engine }]
      }
      return [{ pid: Number(name), parent, ours, engine }]
    } catch {
      return []
    }
  })
}

function onMac(mark: string): Process[] {
  const text = execFileSync('/bin/ps', ['eww', '-axo', 'pid=,ppid=,command='], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 3000 })
  return text.split('\n').flatMap((line) => {
    const [, pid, parent, rest] = /^\s*(\d+)\s+(\d+)\s(.*)$/.exec(line) ?? []
    return pid ? [{ pid: Number(pid), parent: Number(parent), ours: (rest ?? '').includes(`${markName}=${mark}`), engine: isEngine((rest ?? '').split(' --')[0] ?? '') }] : []
  })
}

export function familyOf(mark: string, engines = true): number[] {
  if (process.platform === 'win32') return []
  let all: Process[]
  try {
    all = process.platform === 'linux' ? onLinux(mark) : onMac(mark)
  } catch {
    return []
  }
  const found = new Set(all.filter(({ ours }) => ours).map(({ pid }) => pid))
  for (let before = -1; before !== found.size;) {
    before = found.size
    for (const { pid, parent } of all) if (found.has(parent)) found.add(pid)
  }
  found.delete(process.pid)
  if (!engines) for (const { pid, engine } of all) if (engine) found.delete(pid)
  return [...found]
}

const signal = (pids: number[], name: 'SIGTERM' | 'SIGKILL'): void => {
  for (const pid of pids) {
    if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { windowsHide: true })
    else {
      try {
        process.kill(pid, name)
      } catch {
        continue
      }
    }
  }
}

const alive = (pid: number): boolean => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

export async function endFamily(mark: string): Promise<void> {
  const pids = familyOf(mark, false)
  signal(pids, 'SIGTERM')
  for (let round = 0; round < 15 && pids.some(alive); round++) await wait(100)
  signal([...new Set([...pids.filter(alive), ...familyOf(mark, false)])], 'SIGKILL')
}

export function endFamilyNow(mark: string): void {
  signal(familyOf(mark), 'SIGKILL')
}
