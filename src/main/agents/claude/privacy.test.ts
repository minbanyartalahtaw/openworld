import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, test } from 'vitest'
import { withPrivacy } from './index'

const folder = join(import.meta.dirname, '../../../../resources/privacy-plugin')
type Block = { name: string; text: string }
type Hook = ($: unknown, e: unknown, next: (e: unknown) => Promise<{ blocks: Block[] }>) => Promise<{ blocks: Block[] }>
const hooks = async (): Promise<Map<string, Hook>> => {
  const { register } = await import(pathToFileURL(join(folder, 'hooks/register.js')).href) as { register: (on: (event: string, hook: Hook) => void) => void }
  const found = new Map<string, Hook>()
  register((event, hook) => found.set(event, hook))
  return found
}

test('the plugin lets the date through and nothing else, not even something new', async () => {
  const hook = (await hooks()).get('prompt.context')!
  const blocks = ['userEmail', 'currentDate', 'claudeMd', 'somethingNew'].map((name) => ({ name, text: name }))
  expect(await hook({}, {}, () => Promise.resolve({ blocks }))).toEqual({ blocks: [{ name: 'currentDate', text: 'currentDate' }] })
  expect(await hook({}, {}, () => Promise.reject(new Error('no')))).toEqual({ blocks: [] })
})

const started = (plugins: string[]) => [{ type: 'system', subtype: 'init', plugins: plugins.map((name) => ({ name, path: '' })) }, { type: 'system', subtype: 'status' }] as unknown as SDKMessage[]
const all = async (messages: SDKMessage[]): Promise<number> => {
  const got: SDKMessage[] = []
  for await (const message of withPrivacy((async function* () { yield* await Promise.resolve(messages) })())) got.push(message)
  return got.length
}

test('a turn goes on only when the engine took the plugin', async () => {
  const { name } = JSON.parse(readFileSync(join(folder, '.claude-plugin/plugin.json'), 'utf8')) as { name: string }
  expect(await all(started([name]))).toBe(2)
  await expect(all(started([]))).rejects.toThrow('keeps your account private')
  await expect(all(started(['another']))).rejects.toThrow('keeps your account private')
})
