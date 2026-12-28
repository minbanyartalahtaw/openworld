import { closeSync, existsSync, fsyncSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import type { Check } from './checks'

/** Tells the user, in a plain sentence, about something that could not be read. */
export type Report = (problem: string) => void

/** `2026-12-28-153012417`: sorts by time and is safe in a file name on every system. */
export const stamp = (time: number): string => new Date(time).toISOString().replace('T', '-').replace(/[:.Z]/g, '')

/** Makes sure a renamed file is still renamed after a power cut. Windows cannot do this for folders. */
export function syncFolder(folder: string): void {
  if (process.platform === 'win32') return
  const handle = openSync(folder, 'r')
  try {
    fsyncSync(handle)
  } finally {
    closeSync(handle)
  }
}

/** Replaces a file in one step: whatever happens, the old or the new version is there, never half of one. */
export function writeSafe(file: string, content: string): void {
  const temp = `${file}.tmp`
  try {
    const handle = openSync(temp, 'w')
    try {
      writeFileSync(handle, content)
      fsyncSync(handle)
    } finally {
      closeSync(handle)
    }
    renameSync(temp, file)
  } catch (error) {
    rmSync(temp, { force: true })
    throw error
  }
  syncFolder(dirname(file))
}

export const writeJson = (file: string, data: object): void => writeSafe(file, `${JSON.stringify(data, null, 2)}\n`)

export const isMissing = (error: unknown): boolean => error instanceof Error && 'code' in error && error.code === 'ENOENT'

/** Renames a damaged file, so nothing overwrites it. Returns the new path. */
export function setAside(file: string): string {
  const base = `${file}.broken-${stamp(Date.now())}`
  let away = base
  for (let n = 2; existsSync(away); n++) away = `${base}-${n}`
  renameSync(file, away)
  return away
}

/** Reads and checks a JSON file. Null when there is none; throws when it is damaged. */
export function readJson<T>(file: string, check: Check<T>): T | null {
  let content: string
  try {
    content = readFileSync(file, 'utf8')
  } catch (error) {
    if (isMissing(error)) return null
    throw error
  }
  return check(JSON.parse(content), 'file')
}

/** Like `readJson`, but a damaged file is set aside and reported, and then counts as missing. */
export function readOrSetAside<T>(file: string, check: Check<T>, what: string, report: Report): T | null {
  try {
    return readJson(file, check)
  } catch (error) {
    console.error('Damaged file', file, error)
    report(`${what} could not be read. The damaged file was kept as ${setAside(file)}`)
    return null
  }
}
