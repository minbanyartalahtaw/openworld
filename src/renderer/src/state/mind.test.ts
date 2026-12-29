import { afterEach, expect, test } from 'vitest'
import { type ProviderInfo, newSettings } from '../../../shared/agent-events'
import { brains, movedTo, pickedModel, townWith } from './mind'

const provider = (id: string, way: ProviderInfo['way'], levels: string[]): ProviderInfo => ({
  id, name: id, ways: [], way, key: 'none', ready: way !== null, account: '',
  models: way ? [{ id: 'first', name: 'First', about: '', thinking: levels.map((level) => ({ id: level, name: level })) }] : []
})
afterEach(() => { brains.providers = [] })

test('the first connected provider gives the town its model', () => {
  brains.providers = [provider('claude', null, []), provider('opencode', 'account', ['low', 'high', 'max'])]
  expect(movedTo(newSettings(), 'opencode')).toEqual({ ...newSettings(), model: { provider: 'opencode', id: 'first' }, thinking: 'high' })
  brains.providers = [provider('claude', 'account', ['medium']), provider('opencode', 'account', [])]
  expect(movedTo(newSettings(), 'opencode')).toBeNull()
})

test('a new model always gets a thinking level it has', () => {
  brains.providers = [provider('opencode', 'account', ['low', 'max'])]
  const model = { provider: 'opencode', id: 'first' }
  expect(pickedModel({ model: null, thinking: null }, model)).toEqual({ model, thinking: 'low' })
  expect(townWith({ ...newSettings(), thinking: 'max' }, model).thinking).toBe('max')
  brains.providers = [provider('opencode', 'account', [])]
  expect(townWith(newSettings(), model).thinking).toBe(newSettings().thinking)
})
