import { app, ipcMain, type IpcMainInvokeEvent } from 'electron'
import type { IpcChannel, IpcRequest, IpcResponse, Platform } from '../shared/ipc'
import { isSamePage } from './app-url'
import { dataRoot } from './paths'
import { appUrl } from './window'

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

export function registerIpc(): void {
  handle('app:info', noPayload, () => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: platform(),
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    dataRoot: dataRoot()
  }))
}
