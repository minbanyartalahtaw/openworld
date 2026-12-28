import { app, BrowserWindow, Menu } from 'electron'
import { registerIpc } from './ipc'
import { dataRoot } from './paths'
import { applySecurity } from './security'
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
  registerIpc()
  createMainWindow()
}

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', focusWindow)
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
  app.on('activate', () => {
    if (app.isReady() && BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
  app.whenReady().then(start).catch((error: unknown) => {
    console.error('Could not start', error)
    app.exit(1)
  })
} else {
  app.quit()
}
