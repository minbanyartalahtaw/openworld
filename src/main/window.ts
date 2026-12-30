import { BrowserWindow, screen } from 'electron'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { IpcEvent, IpcEvents } from '../shared/ipc'
import { devServerUrl } from './dev'
import { windowStateFile } from './paths'
import { writeJson } from './store/files'
import { minSize, readWindowState, type WindowState } from './window-state'

const pageFile = join(import.meta.dirname, '../renderer/index.html')
const iconFile = join(import.meta.dirname, '../../resources/icon.png')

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
    writeJson(windowStateFile(), state)
  } catch (error) {
    console.error('Could not save the window state', error)
  }
}

/** How long a closing window waits for the page to save. */
const patience = 3000
let finish: (() => void) | null = null

/** The page has saved everything, so its window can go now. */
export const finishClosing = (): void => finish?.()

/** Closing takes two steps: the page saves its last changes first, and then the window goes. */
function closeAfterSaving(window: BrowserWindow): void {
  window.on('close', (event) => {
    saveState(window)
    if (window.webContents.isCrashed()) return
    event.preventDefault()
    if (finish) return
    const timer = setTimeout(() => finish?.(), patience)
    finish = () => {
      clearTimeout(timer)
      finish = null
      window.destroy()
    }
    tell(window, 'app:closing', undefined)
  })
}

/** Sends an event to the page. */
function tell<E extends IpcEvent>(window: BrowserWindow, event: E, payload: IpcEvents[E]): void {
  window.webContents.send(event, payload)
}

/** Sends an event to every open window. */
export function announce<E extends IpcEvent>(event: E, payload: IpcEvents[E]): void {
  for (const window of BrowserWindow.getAllWindows()) if (!window.isDestroyed()) tell(window, event, payload)
}

let scale = 1

export function scaleText(next: number): void {
  scale = next
  for (const window of BrowserWindow.getAllWindows()) if (!window.isDestroyed()) window.webContents.setZoomFactor(scale)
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
    ...(process.platform === 'linux' && { icon: iconFile }),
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
  window.webContents.on('dom-ready', () => window.webContents.setZoomFactor(scale))
  closeAfterSaving(window)

  const loading = devServerUrl ? window.loadURL(devServerUrl) : window.loadFile(pageFile)
  loading.catch((error: unknown) => console.error('Could not load the app page', error))
  return window
}
