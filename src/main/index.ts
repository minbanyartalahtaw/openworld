import { join } from 'node:path'
import { app, BrowserWindow, dialog, Menu, net, systemPreferences } from 'electron'
import { textSizes } from '../shared/agent-events'
import { Browsers } from './browser'
import { ClaudeProvider } from './agents/claude'
import { OpenCodeProvider } from './agents/opencode'
import type { AgentProvider } from './agents/provider'
import { Providers } from './agents/providers'
import { Runner } from './agents/runner'
import { Terminals } from './agents/terminal'
import { registerIpc } from './ipc'
import { keyLock } from './key-lock'
import { dataRoot } from './paths'
import { applySecurity } from './security'
import { Speech } from './speech'
import { englishPack } from './speech/pack'
import openEngine from './speech/worker?nodeWorker'
import { openStore } from './store'
import { Updates } from './update'
import { updateSource } from './update/github'
import { announce, createMainWindow, scaleText } from './window'

const unprotected = 'This computer does not let the app protect itself, so it stays closed. On Ubuntu, Debian and Mint, install the .deb file instead. It sets this up for you.'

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

/**
 * Every AI service the app knows. A new one is one more entry here. While developing, OPENWORLD_REHEARSAL
 * puts a stand-in in Claude's place that costs nothing.
 */
async function services(): Promise<AgentProvider[]> {
  const claude = !app.isPackaged && process.env['OPENWORLD_REHEARSAL'] ? (await import('./agents/rehearsal')).rehearsal() : new ClaudeProvider()
  return [claude, new OpenCodeProvider(join(dataRoot(), 'opencode'))]
}

async function start(): Promise<void> {
  if (app.isPackaged && app.commandLine.hasSwitch('no-sandbox')) throw new Error(unprotected)
  if (app.isPackaged) Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null)
  else console.log('Data folder:', dataRoot())
  const speech = new Speech({
    folder: join(dataRoot(), 'speech'),
    shipped: join(import.meta.dirname, '../../resources/speech'),
    pack: englishPack,
    get: (url, signal) => net.fetch(url, { signal, credentials: 'omit' }),
    helper: () => openEngine({}),
    allow: () => (process.platform === 'darwin' ? systemPreferences.askForMediaAccess('microphone') : Promise.resolve(true)),
    tell: (now) => announce('speech:changed', now)
  })
  applySecurity(() => speech.listening)
  const store = openStore(dataRoot(), Date.now(), keyLock)
  const providers = new Providers(await services(), store.keys, store.links)
  const browsers = new Browsers((state) => announce('browser:changed', state), (agent) => store.agents.workspace(agent))
  const runner = new Runner(store, providers, announce, app.getName(), new Terminals(app.getPath('userData')), browsers)
  app.on('will-quit', () => {
    runner.close()
    browsers.close()
    speech.close()
    store.close()
  })
  const updates = new Updates(updateSource(), (now) => announce('update:changed', now))
  registerIpc(store, runner, providers, browsers, updates, speech)
  store.library.onChange = () => announce('library:changed', undefined)
  browsers.sweep(app.getPath('userData'), store.agents.list().map(({ id }) => id))
  scaleText(textSizes[store.settings.load().text])
  createMainWindow()
  // Reading every folder takes a moment, so the window does not wait for it.
  setImmediate(() => store.library.start())
  void updates.check()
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
