import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { SpeechPack } from '../../shared/speech'
import { sound } from '../store/checks'
import { mayListen } from './allowed'
import { Speech } from './index'
import type { Answer, Helper, Question } from './listener'
import { type Get, type Pack, englishPack } from './pack'
import { Words } from './words'

const bytes = Buffer.from('a small speech pack')
const pack: Pack = { name: 'pack.gz', url: 'https://example.com/pack.gz', size: bytes.length, sum: createHash('sha256').update(bytes).digest('hex') }
const serves = (body: Uint8Array, status = 200): Get => () => Promise.resolve(new Response(new Uint8Array(body), { status }))

let folder = ''
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'openworld-'))
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  rmSync(folder, { recursive: true, force: true })
})

const makeHelper = (reply: (question: Question) => Partial<Answer>) => {
  const ears = new Map<string, (value: unknown) => void>()
  const terminate = vi.fn(() => Promise.resolve(0))
  const helper = {
    on: (name: string, hear: (value: unknown) => void) => { ears.set(name, hear) },
    postMessage: ({ id, question }: { id: number; question: Question }) => queueMicrotask(() => ears.get('message')?.({ id, ...reply(question) })),
    terminate
  } as unknown as Helper
  return { helper, terminate, ears }
}
const words = (question: Question): Partial<Answer> => ({ heard: question.type === 'open' ? { fixed: '', loose: '' } : question.type === 'push' ? { fixed: 'Hello', loose: ' wor' } : { fixed: 'Hello world.', loose: '' } })
const make = (get: Get, { allow = () => Promise.resolve(true), reply = words } = {}) => {
  const heard: SpeechPack[] = []
  const made = makeHelper(reply)
  const speech = new Speech({ folder, shipped: 'resources/speech', pack, get, allow, helper: () => made.helper, tell: (now) => heard.push(now) })
  return { speech, heard, ...made }
}

test('downloads the pack once and is ready the next time', async () => {
  const { speech, heard } = make(serves(bytes))
  expect(speech.load().step).toBe('none')
  expect(await speech.start()).toBe('missing')
  await speech.download()
  expect(heard.at(-1)).toEqual({ step: 'ready', part: 100, problem: '' })
  expect(readFileSync(join(folder, pack.name))).toEqual(bytes)
  expect(make(serves(bytes)).speech.load().step).toBe('ready')
})

test.each([
  ['another file', serves(Buffer.from('a wrong speech pack'))],
  ['a file that is too large', serves(Buffer.concat([bytes, bytes]))],
  ['half a file', serves(bytes.subarray(0, 5))],
  ['an error page', serves(bytes, 500)],
  ['no internet', () => Promise.reject(new Error('offline'))]
] satisfies [string, Get][])('keeps nothing of %s', async (_name, get) => {
  const { speech } = make(get)
  await speech.download()
  expect(speech.load()).toMatchObject({ step: 'none', problem: expect.stringContaining('could not be downloaded') as string })
  expect(readdirSync(folder)).toEqual([])
})

test('a damaged pack is not used', async () => {
  writeFileSync(join(folder, pack.name), 'something else')
  const { speech } = make(serves(bytes))
  expect(await speech.start()).toBe('missing')
  expect(speech.listening).toBe(false)
  expect(speech.load().problem).toContain('damaged')
  expect(existsSync(join(folder, pack.name))).toBe(false)
})

test('listens only between start and stop', async () => {
  const { speech, terminate } = make(serves(bytes))
  await speech.download()
  await expect(speech.push(new Float32Array(1600))).rejects.toThrow('Nobody is listening')
  expect(await speech.start()).toBe('ready')
  expect(speech.listening).toBe(true)
  expect(await speech.push(new Float32Array(1600))).toEqual({ fixed: 'Hello', loose: ' wor' })
  expect(await speech.stop()).toBe('Hello world.')
  expect(speech.listening).toBe(false)
  expect(terminate).toHaveBeenCalledOnce()
})

test('stays closed when the computer does not allow the microphone', async () => {
  const { speech } = make(serves(bytes), { allow: () => Promise.resolve(false) })
  await speech.download()
  expect(await speech.start()).toBe('blocked')
  expect(speech.listening).toBe(false)
})

test('stops by itself when the page sends nothing any more', async () => {
  const { speech, terminate } = make(serves(bytes))
  await speech.download()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  await speech.start()
  vi.advanceTimersByTime(19_000)
  expect(speech.listening).toBe(true)
  vi.advanceTimersByTime(2000)
  expect(speech.listening).toBe(false)
  expect(terminate).toHaveBeenCalledOnce()
})

test('an engine that breaks answers everything that waits', async () => {
  const { speech, ears } = make(serves(bytes), { reply: ({ type }) => (type === 'open' ? { problem: 'broken model' } : {}) })
  await speech.download()
  await speech.start()
  await expect(speech.push(new Float32Array(1600))).rejects.toThrow('broken model')
  ears.get('error')?.(new Error('gone'))
  await expect(speech.stop()).rejects.toThrow('broken model')
  expect(speech.listening).toBe(false)
})

test('puts live words together', () => {
  const heard = new Words()
  expect(heard.take([{ type: 'partial', open: [{ text: 'Ask' }], tail: [{ text: 'no' }] }])).toEqual({ fixed: '', loose: 'Ask no' })
  expect(heard.take([{ type: 'partial', open: [{ text: 'Ask' }], tail: [{ text: 'not' }] }])).toEqual({ fixed: '', loose: 'Ask not' })
  expect(heard.take([{ type: 'commit', words: [{ text: 'Ask' }, { text: 'not' }, { text: '.', join: true }] }])).toEqual({ fixed: 'Ask not.', loose: '' })
  expect(heard.take([{ type: 'eou' }, { type: 'partial', open: [], tail: [{ text: 'What' }] }])).toEqual({ fixed: 'Ask not.', loose: ' What' })
})

test('only the page of the app gets the microphone, and only while the user speaks', () => {
  const app = 'file:///opt/app/index.html'
  const fine = { permission: 'media', page: app, main: true, kinds: ['audio'] }
  expect(mayListen(true, app, fine)).toBe(true)
  expect(mayListen(false, app, fine)).toBe(false)
  for (const change of [{ permission: 'geolocation' }, { page: 'https://example.com/' }, { page: '' }, { main: false }, { kinds: ['video'] }, { kinds: ['audio', 'video'] }, { kinds: [] }]) expect(mayListen(true, app, { ...fine, ...change })).toBe(false)
})

test('takes only real sound', () => {
  const check = sound(4)
  expect(check(new Float32Array([0, 0.5]))).toHaveLength(2)
  for (const bad of [[0, 1], new Float32Array(5), new Float32Array(0), new Float32Array([Number.NaN]), new Float32Array([Infinity]), new Uint8Array(2), null]) expect(() => check(bad)).toThrow()
})

test('the pack comes from one fixed version', () => {
  expect(englishPack.url).toMatch(/^https:\/\/huggingface\.co\/TelegramMessenger\/TinyASR\/resolve\/[0-9a-f]{40}\//)
  const known = { 'tinyasr.wasm': '02f5b68c069a71596817992adfdfeb1657e979b39fdb9463c48ecbef7acf1e1d', 'silero-vad.onnx.gz': '4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13' }
  for (const [name, sum] of Object.entries(known)) expect(createHash('sha256').update(readFileSync(`resources/speech/${name}`)).digest('hex')).toBe(sum)
})
