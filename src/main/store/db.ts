import { existsSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { type Report, setAside } from './files'
import first from './migrations/001-first.sql?raw'
import answers from './migrations/002-answers.sql?raw'
import together from './migrations/003-together.sql?raw'
import library from './migrations/004-library.sql?raw'
import terminal from './migrations/005-terminal.sql?raw'
import attachments from './migrations/006-attachments.sql?raw'
import channelStyle from './migrations/007-channel-style.sql?raw'
import photos from './migrations/008-photos.sql?raw'

/** In order. Never change one that was released; add the next one instead. */
export const migrations = [{ name: '001-first', sql: first }, { name: '002-answers', sql: answers }, { name: '003-together', sql: together }, { name: '004-library', sql: library }, { name: '005-terminal', sql: terminal }, { name: '006-attachments', sql: attachments }, { name: '007-channel-style', sql: channelStyle }, { name: '008-photos', sql: photos }]

/** Runs `work` completely or not at all. */
export function transaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK')
    throw error
  }
}

export function migrate(db: DatabaseSync, steps = migrations): void {
  db.exec('CREATE TABLE IF NOT EXISTS migrations (id INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at INTEGER NOT NULL) STRICT')
  const done = db.prepare('SELECT count(*) AS n FROM migrations').get()?.['n'] as number
  if (done > steps.length) throw new Error('This data was made by a newer version of the app. Please update the app.')
  steps.slice(done).forEach(({ name, sql }, i) => transaction(db, () => {
    db.exec(sql)
    db.prepare('INSERT INTO migrations (id, name, applied_at) VALUES (?, ?, ?)').run(done + i + 1, name, Date.now())
  }))
}

/** SQLite's own numbers for "this file is damaged" and "this is not a database". */
const damaged = (error: unknown): boolean => error instanceof Error && 'errcode' in error && [11, 26].includes((error.errcode as number) & 0xff)

function open(file: string): DatabaseSync {
  const db = new DatabaseSync(file, { timeout: 2000 })
  try {
    db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL')
    const health = db.prepare('PRAGMA quick_check(1)').get()?.['quick_check']
    if (health !== 'ok') throw Object.assign(new Error(String(health)), { errcode: 11 })
    migrate(db)
    return db
  } catch (error) {
    db.close()
    throw error
  }
}

/** Opens the database and brings it up to date. A damaged one is set aside, and a new one started. */
export function openDatabase(file: string, report: Report): DatabaseSync {
  try {
    return open(file)
  } catch (error) {
    if (!damaged(error)) throw error
    console.error('Damaged database', file, error)
    const kept = setAside(file)
    // Leftovers of the damaged database must not be read into the new one.
    for (const extra of ['-wal', '-shm']) if (existsSync(file + extra)) setAside(file + extra)
    report(`Your chats and channels could not be read. The damaged file was kept as ${kept}`)
    return open(file)
  }
}
