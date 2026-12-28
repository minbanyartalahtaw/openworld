import { app, BrowserWindow, dialog, Menu } from 'electron'
import { ClaudeProvider } from './agents/claude'
import { Providers } from './agents/providers'
import { Runner } from './agents/runner'
import { registerIpc } from './ipc'
import { keyLock } from './key-lock'
import { dataRoot } from './paths'
import { applySecurity } from './security'
import { openStore } from './store'
import { announce, createMainWindow } from './window'

function focusWindow(): void {
  const window = BrowserWindow.getAllWindows()[0]
  if (!window) return
  // Wayland never says that the desktop minimized a window, and ignores restore() and focus()
  // from the app. Hiding and showing the window brings it back in every case.
  const mayBeHidden = process.platform === 'linux' && !window.isFocused()
  if (window.isMinimized() || mayBeHidden) {
    window.hide()
    window.restore()
    window.show()
  }
  window.focus()
}

function start(): void {
  if (app.isPackaged) Menu.setApplicationMenu(null)
  else console.log('Data folder:', dataRoot())
  applySecurity()
  const store = openStore(dataRoot(), Date.now(), keyLock)
  // Every AI service the app knows. A new one is one more entry here.
  const providers = new Providers([new ClaudeProvider()], store.keys)
  const runner = new Runner(store, providers, (id, event) => announce('agent:event', { id, event }), app.getName())
  app.on('will-quit', () => {
    runner.close()
    store.close()
  })
  registerIpc(store, runner, providers)
  createMainWindow()
}

if (app.requestSingleInstanceLock()) {
  let quitting = false
  app.on('second-instance', focusWindow)
  app.on('before-quit', () => { quitting = true })
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' || quitting) app.quit()
  })
  app.on('activate', () => {
    if (app.isReady() && BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
  app.whenReady().then(start).catch((error: unknown) => {
    console.error('Could not start', error)
    dialog.showErrorBox('Open World could not start', error instanceof Error ? error.message : String(error))
    app.exit(1)
  })
} else {
  app.quit()
}
