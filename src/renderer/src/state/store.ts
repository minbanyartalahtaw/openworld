import type { Agent, Channel, Mine, Town } from '../../../shared/town'

/** Everything main has saved, as it is at the start. */
export interface Saved { town: Town | null; me: Mine; agents: Agent[]; channels: Channel[] }

/** Main's side of the app. All saving goes through it. */
export const api = () => window.openworld

/** Where Phase 2 kept the whole town, in browser storage. */
const shelf = 'open-world-town'

const parsed = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** Moves a Phase 2 town into files, once. Browser storage is cleared only after main has read the files back. */
const moveOldTown = async (): Promise<string[]> => {
  const old = localStorage.getItem(shelf)
  if (old === null) return []
  const result = await api().town.import(parsed(old))
  if (result === 'done') localStorage.removeItem(shelf)
  return result === 'damaged' ? ['The town from the earlier version of the app could not be read. It was left where it is, and you start with an empty town.'] : []
}

export const loadTown = async (): Promise<{ saved: Saved; problems: string[] }> => {
  const problems = await moveOldTown()
  const [town, me, agents, channels] = await Promise.all([api().town.load(), api().me.load(), api().agents.list(), api().channels.list()])
  return { saved: { town, me, agents, channels }, problems }
}
