import { app, session } from 'electron'
import { isSamePage } from './app-url'
import { isBrowserPage } from './browser'
import { headerPolicy } from './csp'
import { mayListen } from './speech/allowed'
import { appUrl } from './window'

export function applySecurity(listening: () => boolean): void {
  const { defaultSession } = session

  // Vite's dev server works under the strict policy too, so there is no looser dev version.
  defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: { ...details.responseHeaders, 'Content-Security-Policy': [headerPolicy] }
    })
  })

  // The app's own page gets the microphone while the user speaks a message. Nothing else is allowed, ever.
  defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => {
    const kinds = 'mediaTypes' in details ? details.mediaTypes ?? [] : []
    callback(mayListen(listening(), appUrl, { permission, page: contents.getURL(), main: details.isMainFrame, kinds }))
  })
  defaultSession.setPermissionCheckHandler((contents, permission, _origin, details) =>
    mayListen(listening(), appUrl, { permission, page: contents?.getURL() ?? '', main: details.isMainFrame, kinds: details.mediaType ? [details.mediaType] : [] }))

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
