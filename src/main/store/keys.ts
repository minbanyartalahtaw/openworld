import { rmSync } from 'node:fs'
import { type Check, keyFile } from './checks'
import { type Report, readOrSetAside, writeJson } from './files'
import type { StorePaths } from './paths'

/** Locks and unlocks a secret. Electron's `safeStorage` in the app, something simple in tests. */
export interface Lock {
  /** False when this computer has no safe place for the lock itself. */
  safe: () => Promise<boolean>
  close: (secret: string) => Promise<string>
  open: (locked: string) => Promise<string>
}

/** API keys, by AI service. On disk they are always locked; without a safe lock they stay in memory only. */
export class Keys {
  private locked: Record<string, string>
  private open = new Map<string, string>()

  constructor(private paths: StorePaths, private lock: Lock, report: Report) {
    this.locked = readOrSetAside(paths.keys, keyFile as Check<{ keys: Record<string, string> }>, 'Your saved API keys', report)?.keys ?? {}
  }

  async get(provider: string): Promise<string | null> {
    const known = this.open.get(provider)
    if (known) return known
    const locked = this.locked[provider]
    if (!locked) return null
    try {
      const key = await this.lock.open(locked)
      this.open.set(provider, key)
      return key
    } catch {
      // Made on another computer, or the system's key store was reset. Say nothing about the content.
      console.error('A saved API key could not be unlocked:', provider)
      return null
    }
  }

  async state(provider: string): Promise<'none' | 'saved' | 'session'> {
    if (await this.get(provider) === null) return 'none'
    return this.locked[provider] ? 'saved' : 'session'
  }

  async set(provider: string, key: string | null): Promise<void> {
    const closed = key !== null && await this.lock.safe() ? await this.lock.close(key) : null
    const others = Object.fromEntries(Object.entries(this.locked).filter(([name]) => name !== provider))
    this.locked = closed ? { ...others, [provider]: closed } : others
    if (key === null) this.open.delete(provider)
    else this.open.set(provider, key)
    if (Object.keys(this.locked).length) writeJson(this.paths.keys, { version: 1, keys: this.locked })
    else rmSync(this.paths.keys, { force: true })
  }
}
