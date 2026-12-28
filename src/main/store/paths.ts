import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

/** Every place the app stores something. `root` is the data folder (or a temporary one in tests). */
export const storePaths = (root: string) => {
  const [agents, trash, me] = ['agents', 'trash', 'me'].map((name) => join(root, name))
  const notes = join(me, 'notes')
  for (const folder of [agents, trash, notes]) mkdirSync(folder, { recursive: true })
  return { agents, trash, notes, me: join(me, 'me.json'), town: join(root, 'town.json'), settings: join(root, 'settings.json'), keys: join(root, 'keys.json'), database: join(root, 'openworld.sqlite') }
}
export type StorePaths = ReturnType<typeof storePaths>
