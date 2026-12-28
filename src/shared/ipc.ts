export type Platform = 'linux' | 'win32' | 'darwin' | 'other'

export interface AppInfo {
  name: string
  version: string
  platform: Platform
  electron: string
  chrome: string
  dataRoot: string
}

/** Every IPC channel, declared once: name -> request and response. */
export interface IpcContract {
  'app:info': { req: void; res: AppInfo }
}

export type IpcChannel = keyof IpcContract
export type IpcRequest<C extends IpcChannel> = IpcContract[C]['req']
export type IpcResponse<C extends IpcChannel> = IpcContract[C]['res']

/** What the preload puts on `window.openworld`. */
export interface OpenWorldApi {
  app: {
    info: () => Promise<IpcResponse<'app:info'>>
  }
}
