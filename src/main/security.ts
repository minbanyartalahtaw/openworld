import { app, session } from 'electron'
import { isSamePage } from './app-url'
import { isBrowserPage } from './browser'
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

  // The certificates of the user on this computer are sign-ins too, so no site gets one.
  app.on('select-client-certificate', (event, _contents, _url, _list, callback) => {
    event.preventDefault()
    callback()
  })

  app.on('web-contents-created', (_event, contents) => {
    if (isBrowserPage(contents)) return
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
