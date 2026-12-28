import { app } from 'electron'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const ensured = (dir: string): string => {
  mkdirSync(dir, { recursive: true })
  return dir
}

export const dataRoot = (): string => ensured(app.getPath('userData'))
export const logsDir = (): string => ensured(join(dataRoot(), 'logs'))
export const windowStateFile = (): string => join(dataRoot(), 'window-state.json')
