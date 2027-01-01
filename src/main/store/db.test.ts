import { DatabaseSync } from 'node:sqlite'
import { expect, test } from 'vitest'
import { migrate, migrations, transaction } from './db'

const tables = (db: DatabaseSync) => db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((row) => row['name'])

test('an empty database gets every table, and migrating again changes nothing', () => {
  const db = new DatabaseSync(':memory:')
  migrate(db)
  const made = tables(db)
  expect(made).toEqual(['agent_files', 'attachments', 'channel_members', 'channel_summaries', 'channels', 'deleted_agents', 'events', 'library_files', 'messages', 'migrations', 'photos', 'usage'])
  migrate(db)
  expect(tables(db)).toEqual(made)
  expect(db.prepare('SELECT name FROM migrations').all().map((row) => row['name'])).toEqual(migrations.map((m) => m.name))
})

test('a failed migration leaves nothing behind, and earlier ones stay', () => {
  const db = new DatabaseSync(':memory:')
  migrate(db)
  const steps = [...migrations, { name: '002-bad', sql: 'CREATE TABLE half (a); CREATE TABLE half (a);' }]
  const before = tables(db)
  expect(() => migrate(db, steps)).toThrow()
  expect(tables(db)).toEqual(before)
  migrate(db, [...migrations, { name: '002-good', sql: 'CREATE TABLE half (a);' }])
  expect(tables(db)).toContain('half')
  expect(() => migrate(db)).toThrow('newer version')
})

test('a transaction undoes everything when one step fails', () => {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE t (a)')
  expect(() => transaction(db, () => {
    db.exec('INSERT INTO t VALUES (1)')
    throw new Error('stop')
  })).toThrow('stop')
  expect(db.prepare('SELECT count(*) AS n FROM t').get()).toEqual({ n: 0 })
})
