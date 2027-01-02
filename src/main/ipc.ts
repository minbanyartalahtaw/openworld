import { app, BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron'
import { realpathSync } from 'node:fs'
import { basename, join } from 'node:path'
import type { IpcChannel, IpcRequest, IpcResponse, Platform } from '../shared/ipc'
import { isSamePage } from './app-url'
import { dataRoot } from './paths'
import type { Providers } from './agents/providers'
import type { Browsers } from './browser'
import type { Runner } from './agents/runner'
import type { Speech } from './speech'
import { secret } from './agents/private'
import { isSecret, openings } from './agents/secrets'
import { BadSkill } from './store/skills'
import type { Store } from './store'
import type { Updates } from './update'
import { appImage } from './update/github'
import { openAfter } from './update/install'
import { aChatId, agentChanges, agentIds, anAgentId, anOwner, aChannelId, apiKey, changedChannel, changedMemory, changedNote, changedSkill, filled, flag, listOf, match, maybe, oneOf, text, newAgent, newChannel, newMemory, newMessage, newNote, newPhoto, oneFile, oneGood, oneSupply, oneLink, oneMemory, oneNote, oneSkill, ownThings, providerId, settings, shape, skillSwitch, slot, sound, thread, town, whole, way } from './store/checks'
import { appUrl, finishClosing, scaleText } from './window'
import { textSizes } from '../shared/agent-events'
import { mostSound } from '../shared/speech'
import { limits, type Terminal } from '../shared/town'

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

const oneAgent = shape<{ id: string }>({ id: anAgentId })
const oneChannel = shape<{ id: string }>({ id: aChannelId })
const oneChat = shape<{ id: string }>({ id: aChatId })

/** Keys belong in the system's keychain, so not even the user puts one on a bookshelf, where agents read. */
const noSecrets = { problem: 'This looks like a password or a key. Agents would send it to the AI provider, so it is not saved.' }

/** Opens a file or folder with the program of this computer. */
async function openPath(path: string): Promise<void> {
  const problem = await shell.openPath(path)
  if (problem) throw new Error(problem)
}

export function registerIpc(store: Store, runner: Runner, providers: Providers, browsers: Browsers, updates: Updates, speech: Speech): void {
  handle('app:info', noPayload, () => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: platform(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    dataRoot: dataRoot()
  }))
  handle('app:openFolder', noPayload, () => openPath(dataRoot()))
  handle('app:openLink', oneLink, ({ url }) => shell.openExternal(url))
  handle('app:problems', noPayload, () => store.problems())
  handle('app:readyToClose', noPayload, finishClosing)

  handle('update:load', noPayload, () => updates.load())
  handle('update:check', noPayload, () => { void updates.check() })
  handle('update:start', noPayload, () => { void updates.start() })
  handle('update:restart', noPayload, () => {
    if (!updates.isReady()) throw new Error('No update is installed')
    const [image, args] = [appImage(), process.argv.slice(1)]
    if (image) app.once('quit', () => openAfter(process.pid, image, args))
    else app.relaunch({ execPath: process.execPath, args })
    app.quit()
  })

  handle('speech:load', noPayload, () => speech.load())
  handle('speech:download', noPayload, () => { void speech.download() })
  handle('speech:start', noPayload, () => speech.start())
  handle('speech:push', shape({ sound: sound(mostSound) }), ({ sound }) => speech.push(sound))
  handle('speech:stop', noPayload, () => speech.stop())

  handle('town:load', noPayload, () => store.town.load())
  handle('town:save', town, (next) => {
    store.burn.checkTown(next)
    store.town.save(next)
  })
  handle('town:setAside', noPayload, () => store.town.setAside())
  // The import checks the payload itself, because a damaged old town is an answer and not an error.
  handle('town:import', (payload) => payload, (old) => store.importOld(old))

  handle('agents:list', noPayload, () => store.agents.list())
  const hidden = (path: string): boolean => openings(runner.terminals.guard([]), path).length === 0
  const visible = (terminal?: Terminal): void => {
    if (terminal?.see.some(({ path }) => isSecret(runner.terminals.guard([]), path))) throw new Error('This folder is private')
  }
  handle('agents:create', newAgent, (agent) => {
    visible(agent.terminal)
    store.burn.check(agent.kind)
    return store.agents.create(agent)
  })
  handle('agents:update', shape({ id: anAgentId, changes: agentChanges }), ({ id, changes }) => {
    visible(changes.terminal)
    store.burn.check(changes.kind)
    store.agents.update(id, changes)
    if (changes.browser === false) browsers.leave(id)
  })
  handle('agents:delete', shape({ ids: agentIds }), async ({ ids }) => {
    await runner.halt(ids)
    runner.drop(ids)
    ids.forEach((id) => browsers.leave(id))
    return store.deleteAgents(ids)
  })
  handle('agents:restore', shape({ agents: listOf(shape({ id: anAgentId, slot }), limits.agents) }), ({ agents }) => store.restoreAgents(agents))
  handle('agents:openFolder', oneAgent, ({ id }) => openPath(store.agents.folder(id)))
  handle('agents:terminal', noPayload, () => runner.terminals.ready(true))
  handle('agents:pickFolder', noPayload, async () => {
    const window = BrowserWindow.getAllWindows()[0]
    const { filePaths: [picked] } = await dialog.showOpenDialog(window, { title: 'Choose a folder the agent can see', buttonLabel: 'Choose', properties: ['openDirectory'] })
    if (!picked) return null
    const path = realpathSync(picked)
    return hidden(path) ? { problem: 'This folder is private: it holds saved keys, or belongs to an app or an agent.' } : { path }
  })
  handle('agents:stopCommand', shape({ id: anAgentId, command: filled(200) }), async ({ id, command }) => { await runner.stopCommand(id, command) })

  const owner = shape({ agent: anAgentId })
  const allowed = (agent: string): void => { if (!store.agents.brief(agent).browser) throw new Error('This agent has no browser') }
  handle('browser:state', owner, ({ agent }) => browsers.state(agent))
  handle('browser:visit', shape({ agent: anAgentId, text: text(4000), fresh: flag }), ({ agent, text: said, fresh }) => {
    allowed(agent)
    return browsers.visit(agent, said, fresh)
  })
  handle('browser:move', shape({ agent: anAgentId, how: oneOf(['back', 'forward', 'reload', 'stop'] as const) }), ({ agent, how }) => browsers.move(agent, how))
  handle('browser:tab', shape({ agent: anAgentId, id: whole(1, 1e9), close: flag }), ({ agent, id, close }) => { if (close) browsers.shut(agent, id); else browsers.choose(agent, id) })
  handle('browser:hand', shape({ agent: anAgentId, to: oneOf(['agent', 'user'] as const) }), ({ agent, to }) => browsers.hand(agent, to))
  const side = whole(-20_000, 20_000)
  handle('browser:place', maybe(shape({ agent: anAgentId, x: side, y: side, width: whole(1, 20_000), height: whole(1, 20_000) })), (place) => browsers.put(place))
  handle('browser:picture', shape({ agent: anAgentId, id: whole(1, 1e9) }), ({ agent, id }) => browsers.picture(agent, id))
  handle('browser:download', shape({ agent: anAgentId, id: whole(1, 1e9), yes: flag }), ({ agent, id, yes }) => browsers.answer(agent, id, yes))
  handle('browser:clear', owner, ({ agent }) => browsers.clear(agent))

  handle('me:load', noPayload, () => store.me.load())
  handle('me:save', ownThings, ({ tasks, hero }) => {
    store.burn.check(hero)
    store.me.save(tasks, hero)
  })
  handle('notes:add', newNote, ({ text }) => store.me.notes.add(text))
  handle('notes:update', changedNote, ({ id, text }) => store.me.notes.update(id, text))
  handle('notes:remove', oneNote, ({ id }) => store.me.notes.remove(id))
  handle('notes:restore', oneNote, ({ id }) => store.me.notes.restore(id))

  const pictureUrl = (picture: Uint8Array): string => `data:image/webp;base64,${Buffer.from(picture).toString('base64')}`
  handle('photos:list', noPayload, () => store.photos.list().map(({ agent, picture }) => ({ agent, picture: pictureUrl(picture) })))
  handle('photos:save', newPhoto, ({ agent, picture }) => {
    if (!store.agents.has(agent)) throw new Error('No such agent')
    store.photos.save(agent, picture)
    return pictureUrl(picture)
  })
  handle('photos:remove', owner, ({ agent }) => store.photos.save(agent, null))

  const shelf = (agent: string) => store.agents.memory(agent)
  const textOf = (agent: string, id: string): string => {
    const memory = shelf(agent).get(id)
    if (!memory) throw new Error('No such memory')
    return memory.text
  }
  handle('memory:list', shape({ agent: anAgentId }), ({ agent }) => shelf(agent).list())
  handle('memory:save', newMemory, ({ agent, text, essential }) => (secret(text) ? noSecrets : shelf(agent).add(text, essential)))
  handle('memory:update', changedMemory, ({ agent, id, text, essential }) => {
    const old = textOf(agent, id)
    if (old !== text && secret(text)) return noSecrets
    const memory = shelf(agent).update(id, text, essential)
    if (old !== text) store.unlearn(agent, old)
    return memory
  })
  handle('memory:forget', oneMemory, ({ agent, id }) => {
    const text = textOf(agent, id)
    shelf(agent).forget(id)
    store.unlearn(agent, text)
  })
  handle('memory:restore', oneMemory, ({ agent, id }) => {
    const memory = shelf(agent).restore(id)
    store.unlearn(agent, memory.text, true)
    return memory
  })

  handle('skills:list', shape({ owner: anOwner }), ({ owner }) => store.listSkills(owner))
  handle('skills:read', oneSkill, ({ place, id }) => store.skills(place).read(id))
  handle('skills:save', changedSkill, ({ place, id, ...skill }) => ({ place, id: store.skills(place).save(id, skill) }))
  handle('skills:toggle', skillSwitch, ({ owner, place, id, on }) => store.toggleSkill(owner, place, id, on))
  handle('skills:remove', oneSkill, ({ place, id }) => store.skills(place).remove(id))
  handle('skills:restore', oneSkill, ({ place, id }) => store.skills(place).restore(id))
  handle('skills:copy', shape({ place: anOwner }), async ({ place }) => {
    store.skills(place) // Throws when there is no such agent.
    const window = BrowserWindow.getAllWindows()[0]
    const { filePaths: [source] } = await dialog.showOpenDialog(window, { title: 'Choose the folder of a skill', buttonLabel: 'Copy this skill', properties: ['openDirectory'] })
    if (!source) return null
    try {
      return { place, id: store.copySkill(place, source) }
    } catch (error) {
      if (error instanceof BadSkill) return { problem: error.message }
      throw error
    }
  })
  handle('skills:inspect', oneSkill, ({ place, id }) => store.skills(place).inspect(id))

  handle('library:list', noPayload, () => store.library.list())
  handle('library:read', oneFile, ({ id }) => store.library.read(id))
  handle('library:download', oneFile, async ({ id }) => {
    const window = BrowserWindow.getAllWindows()[0]
    const { filePath } = await dialog.showSaveDialog(window, { title: 'Save a copy', buttonLabel: 'Save', defaultPath: join(app.getPath('downloads'), basename(store.library.file(id))), properties: ['showOverwriteConfirmation'] })
    if (!filePath) return null
    store.library.copy(id, filePath)
    return basename(filePath)
  })
  handle('library:openShared', noPayload, () => openPath(store.shared))

  handle('channels:list', noPayload, () => store.channels.list())
  handle('channels:create', newChannel, (channel) => {
    store.burn.check(channel.style)
    return store.channels.create(channel)
  })
  handle('channels:update', changedChannel, (channel) => {
    store.burn.check(channel.style)
    return store.channels.update(channel)
  })
  handle('channels:delete', oneChannel, ({ id }) => {
    runner.haltChannel(id)
    store.channels.delete(id)
  })
  handle('channels:restore', oneChannel, ({ id }) => {
    const channel = store.channels.restore(id)
    store.burn.keep([channel.style])
    return channel
  })

  handle('messages:latest', noPayload, () => store.latestMessages())
  handle('messages:list', shape({ thread, before: maybe(whole(1, Number.MAX_SAFE_INTEGER)) }), (page) => store.readMessages(page.thread, page.before))
  handle('messages:picture', shape({ id: whole(1, Number.MAX_SAFE_INTEGER) }), ({ id }) => {
    const view = store.picture(id)
    return view && pictureUrl(view)
  })
  handle('channel:send', newMessage(aChannelId), ({ id, text, files }) => runner.sendToChannel(id, text, files))

  handle('chat:send', newMessage(anAgentId), ({ id, text, files }) => runner.send(id, text, files))
  handle('chat:retry', oneChat, ({ id }) => runner.retry(id))
  handle('chat:stop', oneChat, ({ id }) => runner.stop(id))
  handle('chat:permissionAnswer', shape({ request: match(/^[0-9a-f-]{36}$/, 'a question'), allow: flag }), ({ request, allow }) => runner.answer(request, allow))
  handle('chat:fresh', oneAgent, ({ id }) => runner.fresh(id))
  handle('chat:live', noPayload, () => runner.live())
  handle('chat:fill', oneAgent, ({ id }) => store.agents.brief(id).talk.fill)

  handle('activity:list', oneAgent, ({ id }) => store.records.activity(id))
  handle('usage:load', noPayload, () => store.records.report())
  handle('usage:left', noPayload, () => providers.left())

  handle('shop:load', noPayload, () => store.burn.load())
  handle('shop:buy', oneGood, ({ item }) => store.burn.buy(item))
  handle('shop:more', oneSupply, ({ item }) => store.burn.more(item))

  handle('settings:load', noPayload, () => store.settings.load())
  handle('settings:save', settings, (next) => {
    store.settings.save(next)
    runner.resize(next.atOnce)
    scaleText(textSizes[next.text])
  })
  handle('providers:list', noPayload, () => providers.list())
  handle('providers:connect', shape({ provider: providerId, way, key: maybe(apiKey) }), ({ provider, way, key }) => providers.connect(provider, way, key))
  handle('providers:disconnect', shape({ provider: providerId }), ({ provider }) => providers.disconnect(provider))
  handle('providers:removeKey', shape({ provider: providerId }), ({ provider }) => providers.removeKey(provider))
}
