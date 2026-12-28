import { app } from 'electron'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const ensured = (dir: string): string => {
  mkdirSync(dir, { recursive: true })
  return dir
}

/** The data folder. `npm run dev` has its own inside it, so testing never changes the real town. */
export const dataRoot = (): string => ensured(app.isPackaged ? app.getPath('userData') : join(app.getPath('userData'), 'dev'))
export const logsDir = (): string => ensured(join(dataRoot(), 'logs'))
export const windowStateFile = (): string => join(dataRoot(), 'window-state.json')
