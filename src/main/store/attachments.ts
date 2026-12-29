import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, parse } from 'node:path'
import { type Sending, limits } from '../../shared/town'
import { inside } from '../inside'

export interface Kept { name: string; path: string; size: number; view: Uint8Array | null }

const folder = 'attachments'
const reserved = /^(?:con|prn|aux|nul|com\d|lpt\d)(?=\.|$)/i

export function safeName(name: string): string {
  const clean = name.replace(/[\p{Cc}\p{Cs}\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, '').replace(/[<>:"/\\|?*]/g, '-').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '')
  const { name: stem, ext } = parse(clean.replace(reserved, 'file-$&') || 'file')
  const end = ext.length > 20 ? '' : ext
  return [...stem].slice(0, limits.fileName - end.length).join('').trim() + end
}

function write(home: string, wanted: string, bytes: Uint8Array): string {
  const { name: stem, ext } = parse(wanted)
  for (let n = 1; ; n++) {
    const name = n > 1 ? `${stem}-${n}${ext}` : wanted
    try {
      writeFileSync(join(home, name), bytes, { flag: 'wx', mode: 0o644 })
      return name
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || n > 9999) throw error
    }
  }
}

export function keepFiles(root: string, files: Sending[]): Kept[] {
  if (!files.length) return []
  const home = join(root, folder)
  mkdirSync(home, { recursive: true })
  if (!inside(root, folder)) throw new Error('The folder for attachments leads somewhere else')
  const kept: Kept[] = []
  try {
    for (const { name, bytes, view } of files) {
      const own = write(home, safeName(name), bytes)
      kept.push({ name: own, path: `${folder}/${own}`, size: bytes.length, view })
    }
    return kept
  } catch (error) {
    dropFiles(root, kept)
    throw error
  }
}

export function dropFiles(root: string, kept: Kept[]): void {
  for (const { path } of kept) rmSync(join(root, path), { force: true })
}
