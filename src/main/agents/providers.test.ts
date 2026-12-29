import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { type Store, openStore } from '../store'
import { FakeProvider } from './fake'
import { Providers } from './providers'

let root: string
let store: Store
let fake: FakeProvider
let providers: Providers

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'openworld-link-'))
  store = openStore(root)
  fake = new FakeProvider(async function* () { /* never asked */ })
  providers = new Providers([fake], store.keys, store.links)
})
afterEach(() => {
  store.close()
  rmSync(root, { recursive: true })
})
const reopen = () => {
  store.close()
  store = openStore(root)
  providers = new Providers([fake], store.keys, store.links)
}
const shown = async () => {
  const [{ way, ready, models, key }] = await providers.list()
  return [way, ready, models.length, key]
}

test('on a new computer nothing is looked up or used before the user connects it', async () => {
  expect(await shown()).toEqual([null, false, 0, 'none'])
  expect(await providers.nameOf({ provider: 'fake', id: 'small' })).toBe('small')
  await expect(providers.access('fake')).rejects.toThrow('No AI provider is connected')
  expect(fake.looks).toEqual([])
})

test('a connected account is used, and still is after a restart, until it is disconnected', async () => {
  expect((await providers.connect('fake', 'account', null)).ok).toBe(true)
  expect(await shown()).toEqual(['account', true, 1, 'none'])
  reopen()
  expect(await providers.access('fake')).toEqual({ key: null })
  providers.disconnect('fake')
  reopen()
  expect(await shown()).toEqual([null, false, 0, 'none'])
  await expect(providers.access('fake')).rejects.toThrow('No AI provider is connected')
})

test('an account that is not signed in does not count as connected', async () => {
  fake.state = { ready: false, account: 'Not signed in.', models: [] }
  expect(await providers.connect('fake', 'account', null)).toEqual({ ok: false, text: 'Not signed in.' })
  expect((await shown())[0]).toBe(null)
})

test('a refused key is not kept, and one that cannot be checked is', async () => {
  fake.accepted = false
  expect((await providers.connect('fake', 'key', 'sk-wrong-key')).ok).toBe(false)
  expect(await shown()).toEqual([null, false, 0, 'none'])
  fake.accepted = null
  expect((await providers.connect('fake', 'key', 'sk-right-key')).text).toContain('could not be checked')
  expect(await providers.access('fake')).toEqual({ key: 'sk-right-key' })
})

test('a disconnected key stays saved but is not used', async () => {
  await providers.connect('fake', 'key', 'sk-right-key')
  providers.disconnect('fake')
  expect(await shown()).toEqual([null, false, 0, 'session'])
  await expect(providers.access('fake')).rejects.toThrow('No AI provider is connected')
  await providers.connect('fake', 'account', null)
  expect(await providers.access('fake')).toEqual({ key: null })
})

test('a lost key never makes the app use the account instead', async () => {
  await providers.connect('fake', 'key', 'sk-right-key')
  reopen()
  fake.looks = []
  expect(await shown()).toEqual(['key', false, 0, 'none'])
  await expect(providers.access('fake')).rejects.toThrow('There is no API key')
  expect(fake.looks).toEqual([])
})

test('a key from before there was a connection counts as connected, and removing it ends that', async () => {
  await store.keys.set('fake', 'sk-old-key')
  expect(await shown()).toEqual(['key', true, 1, 'session'])
  await providers.removeKey('fake')
  expect(await shown()).toEqual([null, false, 0, 'none'])
})

test('a model of a provider that is not connected names it when another one is', async () => {
  const other = new FakeProvider(async function* () { /* never asked */ }, 'other')
  providers = new Providers([fake, other], store.keys, store.links)
  await providers.connect('other', 'account', null)
  await expect(providers.access('fake')).rejects.toThrow('Fake is not connected. Connect it in App Settings, or choose another model.')
  expect(await providers.access('other')).toEqual({ key: null })
})

test('what is left of a plan is only asked for a connected account, never for a key', async () => {
  expect(await providers.left()).toEqual([])
  await providers.connect('fake', 'key', 'sk-good-key')
  expect(await providers.left()).toEqual([])
  await providers.connect('fake', 'account', null)
  expect((await providers.left()).map((one) => one.left)).toEqual([80])
  providers.disconnect('fake')
  expect(await providers.left()).toEqual([])
})
