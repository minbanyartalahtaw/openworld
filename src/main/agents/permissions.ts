import { isAbsolute, relative } from 'node:path'
import { inside, shortPath } from '../inside'
import { shared } from '../store/library'
import type { Act, Verdict } from './provider'

export { inside, shortPath }

/** The folders an agent may use: its own, the one all agents share, and those of its skills, only to read. */
export interface Reach { own: string; shared: string; skills: { id: string; folder: string }[] }
/** Where a file is. `path` is its name inside that folder, and `label` what the user calls it. */
export interface Spot { place: 'own' | 'shared' | 'skill'; root: string; file: string; path: string; label: string }

/** Finds the folder a path is in. Paths without a beginning start in the agent's own folder. */
export function spotOf({ own, shared: common, skills }: Reach, path: string): Spot | null {
  const at = (place: Spot['place'], root: string, before: string): Spot | null => {
    const file = inside(root, path, own)
    if (!file) return null
    const short = shortPath(root, file)
    return { place, root, file, path: short, label: before ? [before, short].filter(Boolean).join('/') : short }
  }
  return at('own', own, '') ?? at('shared', common, shared) ?? skills.map(({ id, folder }) => at('skill', folder, `skills/${id}`)).find((spot) => spot !== null) ?? null
}

/** A search pattern that could climb out of the folder. */
const climbs = (pattern: string): boolean =>
  isAbsolute(pattern) || /^[~/\\]|\.\.|[{,]\.[,}]|\0/.test(pattern) || /^[a-z]:/i.test(pattern)

/**
 * The only judge of what an agent may do: everything in its own folder and in the shared one, reading in the
 * folders of its skills, nothing anywhere else, and a question first when it would change a file of the user.
 */
export function judge(reach: Reach, act: Act, isYours: (spot: Spot) => boolean): Verdict {
  const spot = spotOf(reach, act.path)
  if (!spot) return { go: 'no', why: 'You can only use files in your own folder and in the shared folder. Tell the user that you cannot reach this one.' }
  if (act.pattern !== undefined && climbs(act.pattern)) return { go: 'no', why: 'Use a pattern that starts inside the folder, such as **/*.txt, and give the folder itself as the path.' }
  const changes = act.kind === 'write' || act.kind === 'edit'
  if (changes && spot.place === 'skill') return { go: 'no', why: 'The files of a skill can only be read. To improve a skill of your own, use save_skill.' }
  // A skill folder is not a file that can be named, and neither is the folder itself.
  if (changes && relative(spot.root, spot.file) === '') return { go: 'no', why: 'This is a folder, not a file.' }
  return { go: changes && isYours(spot) ? 'ask' : 'yes', file: spot.file }
}
