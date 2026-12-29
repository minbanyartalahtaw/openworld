import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

/** Every place the app stores something. `root` is the data folder (or a temporary one in tests). */
export const storePaths = (root: string) => {
  const [agents, trash, me, shared] = ['agents', 'trash', 'me', 'shared'].map((name) => join(root, name))
  const [notes, skills] = ['notes', 'skills'].map((name) => join(me, name))
  for (const folder of [agents, trash, notes, skills, shared]) mkdirSync(folder, { recursive: true })
  return { agents, trash, notes, skills, shared, me: join(me, 'me.json'), town: join(root, 'town.json'), settings: join(root, 'settings.json'), keys: join(root, 'keys.json'), burn: join(root, 'burn.json'), links: join(root, 'connections.json'), database: join(root, 'openworld.sqlite') }
}
export type StorePaths = ReturnType<typeof storePaths>
