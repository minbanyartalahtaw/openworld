import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { IpcChannel, IpcRequest, IpcResponse, OpenWorldApi } from '../shared/ipc'

const ask = <C extends IpcChannel>(channel: C) => (): Promise<IpcResponse<C>> =>
  ipcRenderer.invoke(channel) as Promise<IpcResponse<C>>
const send = <C extends IpcChannel>(channel: C) => (request: IpcRequest<C>): Promise<IpcResponse<C>> =>
  ipcRenderer.invoke(channel, request) as Promise<IpcResponse<C>>

/** The only events the page may listen to. */
const events: readonly string[] = ['app:closing', 'agent:event', 'message:added', 'chain:event', 'chat:filled', 'agent:walk', 'agent:instructions', 'memory:changed', 'skills:changed', 'library:changed', 'burn:changed', 'browser:changed', 'update:changed', 'speech:changed']

const api: OpenWorldApi = {
  app: { info: ask('app:info'), openFolder: ask('app:openFolder'), openLink: send('app:openLink'), problems: ask('app:problems'), readyToClose: ask('app:readyToClose') },
  update: { load: ask('update:load'), check: ask('update:check'), start: ask('update:start'), restart: ask('update:restart') },
  speech: { load: ask('speech:load'), download: ask('speech:download'), start: ask('speech:start'), push: send('speech:push'), stop: ask('speech:stop') },
  town: { load: ask('town:load'), save: send('town:save'), setAside: ask('town:setAside'), import: send('town:import') },
  agents: {
    list: ask('agents:list'),
    create: send('agents:create'),
    update: send('agents:update'),
    delete: send('agents:delete'),
    restore: send('agents:restore'),
    openFolder: send('agents:openFolder'),
    terminal: ask('agents:terminal'),
    pickFolder: ask('agents:pickFolder'),
    stopCommand: send('agents:stopCommand')
  },
  browser: {
    state: send('browser:state'),
    visit: send('browser:visit'),
    move: send('browser:move'),
    tab: send('browser:tab'),
    hand: send('browser:hand'),
    place: send('browser:place'),
    picture: send('browser:picture'),
    download: send('browser:download'),
    clear: send('browser:clear')
  },
  me: { load: ask('me:load'), save: send('me:save') },
  notes: { add: send('notes:add'), update: send('notes:update'), remove: send('notes:remove'), restore: send('notes:restore') },
  memory: {
    list: send('memory:list'),
    save: send('memory:save'),
    update: send('memory:update'),
    forget: send('memory:forget'),
    restore: send('memory:restore')
  },
  skills: {
    list: send('skills:list'),
    read: send('skills:read'),
    save: send('skills:save'),
    toggle: send('skills:toggle'),
    remove: send('skills:remove'),
    restore: send('skills:restore'),
    copy: send('skills:copy'),
    inspect: send('skills:inspect')
  },
  library: {
    list: ask('library:list'),
    read: send('library:read'),
    download: send('library:download'),
    openShared: ask('library:openShared')
  },
  channels: {
    list: ask('channels:list'),
    create: send('channels:create'),
    update: send('channels:update'),
    delete: send('channels:delete'),
    restore: send('channels:restore'),
    send: send('channel:send')
  },
  photos: { list: ask('photos:list'), save: send('photos:save'), remove: send('photos:remove') },
  messages: { latest: ask('messages:latest'), list: send('messages:list'), picture: send('messages:picture') },
  chat: {
    send: send('chat:send'),
    retry: send('chat:retry'),
    stop: send('chat:stop'),
    permissionAnswer: send('chat:permissionAnswer'),
    fresh: send('chat:fresh'),
    live: ask('chat:live'),
    fill: send('chat:fill')
  },
  activity: { list: send('activity:list') },
  usage: { load: ask('usage:load'), left: ask('usage:left') },
  shop: { load: ask('shop:load'), buy: send('shop:buy'), more: send('shop:more') },
  settings: { load: ask('settings:load'), save: send('settings:save') },
  providers: { list: ask('providers:list'), connect: send('providers:connect'), disconnect: send('providers:disconnect'), removeKey: send('providers:removeKey') },
  on: (event, listener) => {
    if (!events.includes(event)) throw new Error(`Unknown event: ${event}`)
    // The page never gets Electron's own event object.
    const hear = (_event: IpcRendererEvent, payload: Parameters<typeof listener>[0]) => listener(payload)
    ipcRenderer.on(event, hear)
    return () => { ipcRenderer.off(event, hear) }
  }
}

contextBridge.exposeInMainWorld('openworld', api)
