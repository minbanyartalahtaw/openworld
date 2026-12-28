import { app, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import type { IpcChannel, IpcRequest, IpcResponse, Platform } from '../shared/ipc'
import { isSamePage } from './app-url'
import { dataRoot } from './paths'
import type { Providers } from './agents/providers'
import type { Runner } from './agents/runner'
import type { Store } from './store'
import { aChatId, agentChanges, agentIds, anAgentId, aChannelId, apiKey, changedChannel, type Check, filled, flag, listOf, match, maybe, newAgent, newChannel, providerId, settings, shape, shelves, slot, text, thread, town, whole } from './store/checks'
import { appUrl, finishClosing } from './window'
import { limits } from '../shared/town'

function fromOurPage({ senderFrame }: IpcMainInvokeEvent): boolean {
  return senderFrame !== null && senderFrame.parent === null && isSamePage(senderFrame.url, appUrl)
}

/**
 * Registers one channel. `parse` turns the untrusted payload into the declared request type and
 * throws when it is wrong; `answer` only ever sees checked data.
 */
function handle<C extends IpcChannel>(
  channel: C,
  parse: (payload: unknown) => IpcRequest<C>,
  answer: (request: IpcRequest<C>) => IpcResponse<C> | Promise<IpcResponse<C>>
): void {
  ipcMain.handle(channel, (event, payload: unknown) => {
    if (!fromOurPage(event)) throw new Error(`Blocked ${channel}: unknown sender`)
    return answer(parse(payload))
  })
}

function noPayload(payload: unknown): void {
  if (payload !== undefined) throw new Error('This channel takes no payload')
}

function platform(): Platform {
  const name = process.platform
  return name === 'linux' || name === 'win32' || name === 'darwin' ? name : 'other'
}

const owner: Check<string> = (value, at) => (value === 'me' ? value : anAgentId(value, at))
const oneAgent = shape<{ id: string }>({ id: anAgentId })
const oneChannel = shape<{ id: string }>({ id: aChannelId })
const oneChat = shape<{ id: string }>({ id: aChatId })
const oneNote = shape<{ owner: string; id: string }>({ owner, id: text(255) })

export function registerIpc(store: Store, runner: Runner, providers: Providers): void {
  handle('app:info', noPayload, () => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: platform(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    dataRoot: dataRoot()
  }))
  handle('app:problems', noPayload, () => store.problems())
  handle('app:readyToClose', noPayload, finishClosing)

  handle('town:load', noPayload, () => store.town.load())
  handle('town:save', town, (next) => store.town.save(next))
  handle('town:setAside', noPayload, () => store.town.setAside())
  // The import checks the payload itself, because a damaged old town is an answer and not an error.
  handle('town:import', (payload) => payload, (old) => store.importOld(old))

  handle('agents:list', noPayload, () => store.agents.list())
  handle('agents:create', newAgent, (agent) => store.agents.create(agent))
  handle('agents:update', shape({ id: anAgentId, changes: agentChanges }), ({ id, changes }) => store.agents.update(id, changes))
  handle('agents:delete', shape({ ids: agentIds }), async ({ ids }) => {
    await runner.halt(ids)
    runner.drop(ids)
    return store.deleteAgents(ids)
  })
  handle('agents:restore', shape({ agents: listOf(shape({ id: anAgentId, slot }), limits.agents) }), ({ agents }) => store.restoreAgents(agents))
  handle('agents:openFolder', oneAgent, async ({ id }) => {
    const problem = await shell.openPath(store.agents.folder(id))
    if (problem) throw new Error(problem)
  })

  handle('me:load', noPayload, () => store.me.load())
  handle('me:save', shelves, (mine) => store.me.save(mine))
  handle('notes:add', shape({ owner, text: filled(limits.note) }), (note) => store.notes(note.owner).add(note.text))
  handle('notes:remove', oneNote, (note) => store.notes(note.owner).remove(note.id))
  handle('notes:restore', oneNote, (note) => store.notes(note.owner).restore(note.id))

  handle('channels:list', noPayload, () => store.channels.list())
  handle('channels:create', newChannel, (channel) => store.channels.create(channel))
  handle('channels:update', changedChannel, (channel) => store.channels.update(channel))
  handle('channels:delete', oneChannel, ({ id }) => {
    runner.haltChannel(id)
    store.channels.delete(id)
  })
  handle('channels:restore', oneChannel, ({ id }) => store.channels.restore(id))

  handle('messages:list', shape({ thread, before: maybe(whole(1, Number.MAX_SAFE_INTEGER)) }), (page) => store.readMessages(page.thread, page.before))
  handle('channel:send', shape({ id: aChannelId, text: filled(limits.message) }), ({ id, text }) => runner.sendToChannel(id, text))

  handle('chat:send', shape({ id: anAgentId, text: filled(limits.message) }), ({ id, text }) => runner.send(id, text))
  handle('chat:retry', oneChat, ({ id }) => runner.retry(id))
  handle('chat:stop', oneChat, ({ id }) => runner.stop(id))
  handle('chat:permissionAnswer', shape({ request: match(/^[0-9a-f-]{36}$/, 'a question'), allow: flag }), ({ request, allow }) => runner.answer(request, allow))
  handle('chat:fresh', oneAgent, ({ id }) => runner.fresh(id))
  handle('chat:live', noPayload, () => runner.live())
  handle('chat:fill', oneAgent, ({ id }) => store.agents.brief(id).talk.fill)

  handle('activity:list', oneAgent, ({ id }) => store.records.activity(id))
  handle('usage:load', noPayload, () => store.records.report())

  handle('settings:load', noPayload, () => store.settings.load())
  handle('settings:save', settings, (next) => {
    store.settings.save(next)
    runner.resize(next.atOnce)
  })
  handle('providers:list', noPayload, () => providers.list())
  handle('providers:key', shape({ provider: providerId, key: maybe(apiKey) }), ({ provider, key }) => providers.setKey(provider, key))
}
