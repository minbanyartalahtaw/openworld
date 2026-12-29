import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { inside, real, shortPath } from '../inside'
import { shared } from '../store/library'
import { risky } from './commands'
import type { Act, FileAct, RunAct, Verdict } from './provider'
import { holdsBrowser, holdsSecret, isBrowser, isSecret } from './secrets'
import type { Access } from './terminal'

export { inside, shortPath }

/** The folders an agent may use: its own, the one all agents share, and those of its skills, only to read. */
export interface Reach { own: string; shared: string; skills: { id: string; folder: string }[]; terminal?: Access }
/** Where a file is. `path` is its name inside that folder, and `label` what the user calls it. */
export interface Spot { place: 'own' | 'shared' | 'skill' | 'temp' | 'seen' | 'computer'; root: string; file: string; path: string; label: string }

/** Finds the folder a path is in. Paths without a beginning start in the agent's own folder. */
export function spotOf({ own, shared: common, skills, terminal }: Reach, path: string): Spot | null {
  const at = (place: Spot['place'], root: string, before: string): Spot | null => {
    const file = inside(root, path, own)
    if (!file) return null
    const short = shortPath(root, file)
    return { place, root, file, path: short, label: before ? [before, short].filter(Boolean).join('/') : short }
  }
  return at('own', own, '') ?? at('shared', common, shared) ?? skills.map(({ id, folder }) => at('skill', folder, `skills/${id}`)).find((spot) => spot !== null) ?? farther(own, terminal, path)
}

function farther(own: string, terminal: Access | undefined, path: string): Spot | null {
  if (!terminal || terminal.mode === 'off' || path.includes('\0')) return null
  const { guard, temp } = terminal
  const full = /^~(?=[/\\]|$)/.test(path) ? join(guard.home, path.slice(1)) : resolve(own, path)
  const output = inside(temp, full)
  if (output) return { place: 'temp', root: temp, file: output, path: shortPath(temp, output), label: 'the output of a command' }
  const near = (file: string): string => file.startsWith(guard.home) ? `~${file.slice(guard.home.length)}` : file
  if (terminal.mode === 'full') {
    const file = real(full)
    return file ? { place: 'computer', root: dirname(file), file, path: file, label: near(file) } : null
  }
  for (const { path: root } of terminal.seen) {
    const file = inside(root, full)
    if (file && !isSecret(guard, file)) return { place: 'seen', root, file, path: file, label: near(file) }
  }
  return null
}

/** Said for the browsers of the user and their sign-ins, in every mode. There is no yes for it. */
export const notTheirs = 'This would use the browser of the user or its saved sign-ins. That is never allowed, and you cannot ask for it. Do not try another way. If you have your own browser, use its tools, and when a site needs an account, use ask_sign_in so the user signs in there themselves. If you have none, tell the user they can turn on Browser in your settings.'

/** A search pattern that could climb out of the folder. */
const climbs = (pattern: string): boolean =>
  isAbsolute(pattern) || /^[~/\\]|\.\.|[{,]\.[,}]|\0/.test(pattern) || /^[a-z]:/i.test(pattern)

/**
 * The only judge of what an agent may do: everything in its own folder and in the shared one, reading in the
 * folders of its skills, nothing anywhere else, and a question first when it would change a file of the user.
 */
export function judge(reach: Reach, act: Act, isYours: (spot: Spot) => boolean): Verdict {
  return act.kind === 'run' ? judgeCommand(reach, act) : judgeFile(reach, act, isYours)
}

function judgeCommand({ own, shared: common, terminal }: Reach, act: RunAct): Verdict {
  if (!terminal || terminal.mode === 'off' || terminal.why) return { go: 'no', why: terminal?.why || 'You cannot use the terminal: the user turned it off for you. Say so.' }
  const { mode, guard, temp, seen } = terminal
  const risk = risky(act.command, { cwd: act.cwd, guard, scratch: mode === 'full' ? [tmpdir()] : [], own: [own, common, temp, ...(mode === 'own' ? seen.filter(({ write }) => write).map(({ path }) => path) : [])] })
  if (!risk) return { go: 'yes', file: '' }
  if (risk.never) return { go: 'no', why: notTheirs }
  if (risk.secret && mode === 'own') return { go: 'no', why: 'This touches a private place, such as saved keys or the folder of another agent. You cannot use it. Tell the user.' }
  return { go: 'ask', file: '', why: risk.why }
}

function judgeFile(reach: Reach, act: FileAct, isYours: (spot: Spot) => boolean): Verdict {
  const spot = spotOf(reach, act.path)
  if (!spot) return { go: 'no', why: 'You can only use files in your own folder and in the shared folder. Tell the user that you cannot reach this one.' }
  if (act.pattern !== undefined && climbs(act.pattern)) return { go: 'no', why: 'Use a pattern that starts inside the folder, such as **/*.txt, and give the folder itself as the path.' }
  const changes = act.kind === 'write' || act.kind === 'edit'
  if (changes && spot.place === 'skill') return { go: 'no', why: 'The files of a skill can only be read. To improve a skill of your own, use save_skill.' }
  if (spot.place === 'computer' || spot.place === 'seen') {
    const guard = reach.terminal?.guard
    const searches = act.kind === 'search' || act.kind === 'list'
    if (guard && spot.place === 'computer' && (isBrowser(guard, spot.file) || (act.kind === 'search' && holdsBrowser(guard, spot.file)))) return { go: 'no', why: notTheirs }
    const secret = !guard || isSecret(guard, spot.file) || (searches && holdsSecret(guard, spot.file))
    if (spot.place === 'computer') return secret ? { go: 'ask', file: spot.file, why: 'It is a private place, such as saved keys or app settings, or a folder that holds one.' } : changes ? { go: 'ask', file: spot.file, why: 'This file is outside its own folders.' } : { go: 'yes', file: spot.file }
    if (secret) return { go: 'no', why: 'There are private places in this folder. Look in one of the folders inside it instead.' }
    const mayChange = reach.terminal?.seen.some(({ path, write }) => write && inside(path, spot.file) !== null)
    return changes && !mayChange ? { go: 'no', why: 'You may look at this folder but not change anything in it. Tell the user.' } : { go: 'yes', file: spot.file }
  }
  // A skill folder is not a file that can be named, and neither is the folder itself.
  if (changes && relative(spot.root, spot.file) === '') return { go: 'no', why: 'This is a folder, not a file.' }
  return { go: changes && isYours(spot) ? 'ask' : 'yes', file: spot.file }
}
