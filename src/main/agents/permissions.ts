import { lstatSync, realpathSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import type { Act, Verdict } from './provider'

const exists = (path: string): boolean => {
  try {
    lstatSync(path)
    return true
  } catch {
    return false
  }
}

/** The real place of a path, also when its last parts do not exist yet. Null when it leads nowhere. */
function real(path: string): string | null {
  const missing: string[] = []
  let here = path
  while (!exists(here)) {
    const up = dirname(here)
    if (up === here) return null
    missing.unshift(basename(here))
    here = up
  }
  try {
    return join(realpathSync(here), ...missing)
  } catch {
    return null // A link to something that is not there, or that we may not look at.
  }
}

/** The path inside `root`, with links followed, or null when it is anywhere else. */
export function inside(root: string, path: string): string | null {
  // `~` means the home folder to some tools, and a colon reaches hidden streams on Windows.
  if (path.includes('\0') || path.startsWith('~')) return null
  const [home, file] = [real(root), real(resolve(root, path))]
  if (!home || !file) return null
  const way = relative(home, file)
  if (way === '..' || way.startsWith(`..${sep}`) || isAbsolute(way)) return null
  if (process.platform === 'win32' && way.includes(':')) return null
  return file
}

/** A search pattern that could climb out of the folder. */
const climbs = (pattern: string): boolean =>
  isAbsolute(pattern) || /^[~/\\]|\.\.|[{,]\.[,}]|\0/.test(pattern) || /^[a-z]:/i.test(pattern)

/**
 * The only judge of what an agent may do: everything in its own folder, nothing outside it, and a
 * question first when it would change a file that is not its own.
 */
export function judge(root: string, act: Act, isYours: (path: string) => boolean): Verdict {
  const file = inside(root, act.path)
  if (!file) return { go: 'no', why: 'You can only use files in your own folder. Tell the user that you cannot reach this one.' }
  if (act.pattern !== undefined && climbs(act.pattern)) return { go: 'no', why: 'Use a pattern that starts in your own folder, such as **/*.txt.' }
  const changes = act.kind === 'write' || act.kind === 'edit'
  return { go: changes && isYours(shortPath(root, file)) ? 'ask' : 'yes', file }
}

/** How a file is called inside the folder, with `/` on every system. */
export const shortPath = (root: string, file: string): string => relative(real(root) ?? root, file).split(sep).join('/')
