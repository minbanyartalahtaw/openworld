import { contextBridge, ipcRenderer } from 'electron'
import type { IpcChannel, IpcRequest, IpcResponse, OpenWorldApi } from '../shared/ipc'

const invoke = <C extends IpcChannel>(channel: C, request: IpcRequest<C>): Promise<IpcResponse<C>> =>
  ipcRenderer.invoke(channel, request) as Promise<IpcResponse<C>>

const api: OpenWorldApi = {
  app: { info: () => invoke('app:info', undefined) }
}

contextBridge.exposeInMainWorld('openworld', api)
