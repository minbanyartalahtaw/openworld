import { BrowserWindow, screen } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { devServerUrl } from './dev'
import { windowStateFile } from './paths'
import { minSize, readWindowState, type WindowState } from './window-state'

const pageFile = join(import.meta.dirname, '../renderer/index.html')

/** The only page the app window may show. */
export const appUrl = devServerUrl ?? pathToFileURL(pageFile).href

/** The prototype's morning sky, so nothing flashes white before the first frame. */
const skyColor = '#8fcbe8'

function loadState(): WindowState | null {
  try {
    const raw: unknown = JSON.parse(readFileSync(windowStateFile(), 'utf8'))
    return readWindowState(raw, screen.getAllDisplays().map((display) => display.workArea))
  } catch {
    return null // First start, or an unreadable file: use the defaults.
  }
}

function saveState(window: BrowserWindow): void {
  const state: WindowState = { ...window.getNormalBounds(), maximized: window.isMaximized() }
  try {
    writeFileSync(windowStateFile(), JSON.stringify(state))
  } catch (error) {
    console.error('Could not save the window state', error)
  }
}

export function createMainWindow(): BrowserWindow {
  const state = loadState()
  const window = new BrowserWindow({
    width: state?.width ?? 1280,
    height: state?.height ?? 800,
    ...(state && { x: state.x, y: state.y }),
    minWidth: minSize.width,
    minHeight: minSize.height,
    show: false,
    backgroundColor: skyColor,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
      backgroundThrottling: true
    }
  })

  window.once('ready-to-show', () => {
    if (state?.maximized) window.maximize()
    window.show()
  })
  window.on('close', () => saveState(window))

  const loading = devServerUrl ? window.loadURL(devServerUrl) : window.loadFile(pageFile)
  loading.catch((error: unknown) => console.error('Could not load the app page', error))
  return window
}
