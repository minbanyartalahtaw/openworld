import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import type { IpcChannel, IpcRequest, IpcResponse, OpenWorldApi } from '../shared/ipc'

const ask = <C extends IpcChannel>(channel: C) => (): Promise<IpcResponse<C>> =>
  ipcRenderer.invoke(channel) as Promise<IpcResponse<C>>
const send = <C extends IpcChannel>(channel: C) => (request: IpcRequest<C>): Promise<IpcResponse<C>> =>
  ipcRenderer.invoke(channel, request) as Promise<IpcResponse<C>>

/** The only events the page may listen to. */
const events: readonly string[] = ['app:closing']

const api: OpenWorldApi = {
  app: { info: ask('app:info'), problems: ask('app:problems'), readyToClose: ask('app:readyToClose') },
  town: { load: ask('town:load'), save: send('town:save'), setAside: ask('town:setAside'), import: send('town:import') },
  agents: {
    list: ask('agents:list'),
    create: send('agents:create'),
    update: send('agents:update'),
    delete: send('agents:delete'),
    restore: send('agents:restore'),
    openFolder: send('agents:openFolder')
  },
  me: { load: ask('me:load'), save: send('me:save') },
  notes: { add: send('notes:add'), remove: send('notes:remove'), restore: send('notes:restore') },
  channels: {
    list: ask('channels:list'),
    create: send('channels:create'),
    update: send('channels:update'),
    delete: send('channels:delete'),
    restore: send('channels:restore')
  },
  messages: { list: send('messages:list'), add: send('messages:add') },
  on: (event, listener) => {
    if (!events.includes(event)) throw new Error(`Unknown event: ${event}`)
    // The page never gets Electron's own event object.
    const hear = (_event: IpcRendererEvent, payload: Parameters<typeof listener>[0]) => listener(payload)
    ipcRenderer.on(event, hear)
    return () => { ipcRenderer.off(event, hear) }
  }
}

contextBridge.exposeInMainWorld('openworld', api)
