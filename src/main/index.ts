import { app, BrowserWindow, dialog, Menu } from 'electron'
import { registerIpc } from './ipc'
import { dataRoot } from './paths'
import { applySecurity } from './security'
import { openStore } from './store'
import { createMainWindow } from './window'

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
  const store = openStore(dataRoot())
  app.on('will-quit', () => store.close())
  registerIpc(store)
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
