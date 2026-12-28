import { app, session } from 'electron'
import { isSamePage } from './app-url'
import { headerPolicy } from './csp'
import { appUrl } from './window'

export function applySecurity(): void {
  const { defaultSession } = session

  // Vite's dev server works under the strict policy too, so there is no looser dev version.
  defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [headerPolicy] }
    })
  })

  // Nothing in the app needs the camera, microphone, location or similar.
  defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  defaultSession.setPermissionCheckHandler(() => false)

  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
    contents.on('will-attach-webview', (event) => event.preventDefault())
    contents.on('will-frame-navigate', (event) => {
      if (!event.isMainFrame || !isSamePage(event.url, appUrl)) event.preventDefault()
    })
    contents.on('will-redirect', (event) => {
      if (!isSamePage(event.url, appUrl)) event.preventDefault()
    })
  })
}
