import { app, BrowserWindow, type Session, session, type WebContents, WebContentsView } from 'electron'
import { copyFileSync, existsSync, constants, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { type Browsing, type Move, type Place, siteOf } from '../../shared/browser'
import { fileName, netOf, netOfName, webPage } from './address'
import { lookScript, type Part, pressScript, type Read, readScript, scrollScript, typeScript } from './page'

const mostTabs = 8
const world = 999
const wide = 1280
const tall = 800

const strict: Electron.WebPreferences = {
  contextIsolation: true, nodeIntegration: false, nodeIntegrationInSubFrames: false, nodeIntegrationInWorker: false, sandbox: true, webSecurity: true, webviewTag: false,
  devTools: false, navigateOnDragDrop: false, disableDialogs: true, spellcheck: false, backgroundThrottling: false, autoplayPolicy: 'document-user-activation-required'
}

interface Sheet { id: number; view: WebContentsView; trouble: string }
/** A file a site gives. It stays in `path`, outside the folder of the agent, until the user says yes. */
interface Waiting { id: number; item: Electron.DownloadItem; site: string; path: string; yes: boolean }
interface Den { session: Session; sheets: Sheet[]; at: number | null; hand: 'agent' | 'user'; waiting: Waiting[]; near: Set<string> }

export const partitionOf = (agent: string): string => `agent-${agent}`

const ours = new WeakSet<Session>()
/** Whether a page belongs to the browser of an agent. It has rules of its own, stricter than those of a normal browser. */
export const isBrowserPage = (contents: WebContents): boolean => ours.has(contents.session)

export class Browsers {
  private dens = new Map<string, Den>()
  private known = new Map<string, { net: Promise<'public' | 'self' | 'home'>; until: number }>()
  private place: Place | null = null
  private last = 0
  private hall = ''

  constructor(
    private readonly tell: (state: Browsing) => void,
    private readonly folder: (agent: string) => string
  ) {}

  /** Removes what browsers of deleted agents left behind. */
  sweep(data: string, agents: string[]): void {
    const folder = join(data, 'Partitions')
    if (!existsSync(folder)) return
    const kept = new Set(agents.map((id) => partitionOf(id).toLowerCase()))
    for (const name of readdirSync(folder)) if (name.startsWith('agent-') && !kept.has(name.toLowerCase())) rmSync(join(folder, name), { recursive: true, force: true, maxRetries: 2 })
  }

  state(agent: string): Browsing {
    const den = this.dens.get(agent)
    const page = this.sheet(agent)?.view.webContents
    return {
      agent, at: den?.at ?? null, hand: den?.hand ?? 'agent',
      back: page?.navigationHistory.canGoToOffset(-1) ?? false, forward: page?.navigationHistory.canGoToOffset(1) ?? false,
      tabs: (den?.sheets ?? []).map(({ id, view: { webContents }, trouble }) => {
        const url = webContents.getURL()
        return { id, url: url === 'about:blank' ? '' : url, title: webContents.getTitle().slice(0, 200), loading: webContents.isLoading(), safe: url.startsWith('https:'), trouble }
      }),
      offers: (den?.waiting ?? []).filter(({ yes }) => !yes).map(({ id, item, site }) => ({ id, name: fileName(item.getFilename()), size: item.getTotalBytes(), site }))
    }
  }

  private changed(agent: string): void {
    this.tell(this.state(agent))
  }

  private den(agent: string): Den {
    const old = this.dens.get(agent)
    if (old) return old
    const own = session.fromPartition(`persist:${partitionOf(agent)}`)
    const den: Den = { session: own, sheets: [], at: null, hand: 'agent', waiting: [], near: new Set() }
    this.dens.set(agent, den)
    if (!ours.has(own)) this.guard(agent, own)
    return den
  }

  private guard(agent: string, own: Session): void {
    ours.add(own)
    own.setUserAgent(own.getUserAgent().replace(/ (?!Mozilla|AppleWebKit|Chrome|Safari)[^ ()]+\/[^ ]+/g, ''))
    own.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
    own.setPermissionCheckHandler(() => false)
    own.setDevicePermissionHandler(() => false)
    own.setDisplayMediaRequestHandler((_request, callback) => callback({}))
    own.allowNTLMCredentialsForDomains('')
    own.setSpellCheckerEnabled(false)
    own.webRequest.onBeforeRequest((details, callback) => {
      this.mayLoad(agent, own, details).then((good) => callback({ cancel: !good }), () => callback({ cancel: true }))
    })
    own.on('will-download', (_event, item, contents) => this.offer(agent, item, contents))
  }

  /** Every request of every page comes through here, also the ones after a redirect. */
  private async mayLoad(agent: string, own: Session, { url, resourceType, webContents, initiatorOrigin }: Electron.OnBeforeRequestListenerDetails): Promise<boolean> {
    if (/^(?:data|blob|about):/.test(url)) return true
    if (!/^(?:https?|wss?):/.test(url)) return false
    const { hostname, host } = new URL(url)
    const net = await this.netOf(own, hostname)
    if (net === 'public') return true
    if (net === 'home') return false
    if (!this.dens.get(agent)?.near.has(host)) return false
    const from = resourceType === 'mainFrame' ? '' : initiatorOrigin ?? webContents?.getURL() ?? ''
    return !from || from === 'null' || netOfName(new URL(from).hostname) === 'self'
  }

  private netOf(own: Session, host: string): Promise<'public' | 'self' | 'home'> {
    const told = netOfName(host)
    if (told) return Promise.resolve(told)
    const old = this.known.get(host)
    if (old && old.until > Date.now()) return old.net
    if (this.known.size > 2000) this.known.clear()
    const net = own.resolveHost(host).then(({ endpoints }) => {
      const nets = endpoints.map(({ address }) => netOf(address ?? ''))
      return nets.includes('home') ? 'home' as const : nets.includes('self') ? 'self' as const : 'public' as const
    }, () => 'public' as const)
    this.known.set(host, { net, until: Date.now() + 30_000 })
    return net
  }

  private sheet(agent: string, id?: number): Sheet | undefined {
    const den = this.dens.get(agent)
    return den?.sheets.find((one) => one.id === (id ?? den.at))
  }

  private add(agent: string, contents?: WebContents): Sheet | null {
    const den = this.den(agent)
    if (den.sheets.length >= mostTabs) return null
    const view = new WebContentsView(contents ? { webContents: contents } : {
      webPreferences: { ...strict, session: den.session }
    })
    const sheet: Sheet = { id: ++this.last, view, trouble: '' }
    den.sheets.push(sheet)
    den.at = sheet.id
    view.setVisible(false)
    view.setBackgroundColor('#ffffff')
    view.setBounds({ x: 0, y: 0, width: wide, height: tall })
    this.watch(agent, sheet)
    BrowserWindow.getAllWindows()[0]?.contentView.addChildView(view)
    this.show()
    this.changed(agent)
    return sheet
  }

  private watch(agent: string, sheet: Sheet): void {
    const page = sheet.view.webContents
    const changed = (): void => { if (!page.isDestroyed()) this.changed(agent) }
    page.setWebRTCIPHandlingPolicy('disable_non_proxied_udp')
    page.setIgnoreMenuShortcuts(true)
    page.setAudioMuted(true)
    page.on('will-attach-webview', (event) => event.preventDefault())
    page.on('will-frame-navigate', (event) => {
      if (!(event.isMainFrame ? /^https?:/ : /^(?:https?|blob|data):|^about:(?:blank|srcdoc)/).test(event.url)) event.preventDefault()
    })
    page.on('will-redirect', (event) => { if (event.isMainFrame && !/^https?:/.test(event.url)) event.preventDefault() })
    page.on('will-prevent-unload', (event) => event.preventDefault())
    page.on('certificate-error', (event, _url, _error, _certificate, callback) => {
      event.preventDefault()
      callback(false)
    })
    page.setWindowOpenHandler(({ url }) => {
      const den = this.dens.get(agent)
      if (!den || den.sheets.length >= mostTabs || !(url === '' || url === 'about:blank' || webPage(url))) return { action: 'deny' }
      return { action: 'allow', outlivesOpener: true, overrideBrowserWindowOptions: { webPreferences: strict }, createWindow: (options) => {
        const given = (options as { webContents?: WebContents }).webContents
        const next = this.add(agent, given)
        if (!next) throw new Error('Too many tabs')
        if (!given) this.load(next, url)
        return next.view.webContents
      } }
    })
    page.on('did-start-navigation', (event) => { if (event.isMainFrame && !event.isSameDocument) sheet.trouble = '' })
    page.on('did-fail-load', (_event, code, _text, url, isMainFrame) => {
      if (!isMainFrame || code === -3) return
      sheet.trouble = code <= -200 && code > -300 ? `${siteOf(url) || 'This site'} has a broken safety certificate, so it was not opened.` : code === -20 ? 'This address was blocked. It is in your home network or on this computer.' : `${siteOf(url) || 'This page'} could not be opened.`
      changed()
    })
    page.on('render-process-gone', () => {
      sheet.trouble = 'This page stopped working. Load it again.'
      changed()
    })
    for (const name of ['did-start-loading', 'did-stop-loading', 'did-navigate', 'did-navigate-in-page', 'page-title-updated'] as const) page.on(name as 'did-stop-loading', changed)
    page.on('dom-ready', () => this.show())
    page.on('destroyed', () => this.drop(agent, sheet.id))
    page.on('before-mouse-event', (_event, mouse) => { if (mouse.type === 'mouseDown') this.hand(agent, 'user') })
    page.on('before-input-event', () => this.hand(agent, 'user'))
  }

  private load(sheet: Sheet, url: string): void {
    sheet.view.webContents.loadURL(url).catch(() => {})
  }

  private drop(agent: string, id: number): void {
    const den = this.dens.get(agent)
    const at = den?.sheets.findIndex((one) => one.id === id) ?? -1
    const [sheet] = at >= 0 ? den?.sheets.splice(at, 1) ?? [] : []
    if (!den || !sheet) return
    if (den.at === id) den.at = (den.sheets[at] ?? den.sheets.at(-1))?.id ?? null
    for (const window of BrowserWindow.getAllWindows()) if (!window.isDestroyed()) window.contentView.removeChildView(sheet.view)
    if (!sheet.view.webContents.isDestroyed()) sheet.view.webContents.close()
    this.show()
    this.changed(agent)
  }

  private offer(agent: string, item: Electron.DownloadItem, contents: WebContents | undefined): void {
    const den = this.dens.get(agent)
    if (!den || den.waiting.length >= 5) return item.cancel()
    this.hall ||= mkdtempSync(join(app.getPath('temp'), 'open-world-'))
    const id = ++this.last
    const file: Waiting = { id, item, site: siteOf(contents?.getURL() || item.getURL()), path: join(this.hall, String(id)), yes: false }
    item.setSavePath(file.path)
    item.pause()
    den.waiting.push(file)
    item.once('done', (_done, how) => {
      if (how !== 'completed') this.discard(agent, file)
      else if (file.yes) this.keep(agent, file)
    })
    this.changed(agent)
  }

  private discard(agent: string, file: Waiting): void {
    const den = this.dens.get(agent)
    if (den) den.waiting = den.waiting.filter((one) => one !== file)
    rmSync(file.path, { force: true })
    this.changed(agent)
  }

  /** Gives a file that has arrived to the agent, under a name that is still free. */
  private keep(agent: string, file: Waiting): void {
    const folder = this.folder(agent)
    const name = fileName(file.item.getFilename())
    const [, start = name, end = ''] = /^(.+?)(\.[^.]+)?$/.exec(name) ?? []
    let path = join(folder, name)
    for (let next = 2; existsSync(path); next++) path = join(folder, `${start} ${next}${end}`)
    try {
      mkdirSync(folder, { recursive: true })
      copyFileSync(file.path, path, constants.COPYFILE_EXCL)
    } catch (error) {
      console.error('A file from a site could not be saved', error)
    }
    this.discard(agent, file)
  }

  answer(agent: string, id: number, yes: boolean): void {
    const file = this.dens.get(agent)?.waiting.find((one) => one.id === id && !one.yes)
    if (!file) return
    const { item } = file
    const here = item.getState() === 'completed'
    if (!yes) {
      if (!here) item.cancel()
      return this.discard(agent, file)
    }
    file.yes = true
    if (here) return this.keep(agent, file)
    item.resume()
    this.changed(agent)
  }

  /** Puts the page where the app window left room for it. Null hides it. */
  put(place: Place | null): void {
    this.place = place
    this.show()
  }

  private show(): void {
    const window = BrowserWindow.getAllWindows()[0]
    const scale = window?.webContents.getZoomFactor() ?? 1
    for (const [agent, den] of this.dens) for (const { id, view, trouble } of den.sheets) {
      const page = view.webContents
      if (page.isDestroyed()) continue
      const place = this.place?.agent === agent && den.at === id && !trouble ? this.place : null
      if (!place) {
        if (view.getVisible()) view.setVisible(false)
        page.setAudioMuted(true)
        continue
      }
      view.setBounds({ x: Math.round(place.x * scale), y: Math.round(place.y * scale), width: Math.round(place.width * scale), height: Math.round(place.height * scale) })
      page.setAudioMuted(false)
      view.setVisible(true)
    }
  }

  /** What a page looks like now, also while it is hidden. */
  async picture(agent: string, id: number): Promise<string> {
    const page = this.sheet(agent, id)?.view.webContents
    if (!page || page.getURL() === '') return ''
    const taken = await page.capturePage(undefined, { stayHidden: true }).catch(() => null)
    const image = taken && !taken.isEmpty() ? taken : await this.wake(page)
    return !image || image.isEmpty() ? '' : `data:image/jpeg;base64,${image.resize({ width: Math.min(960, image.getSize().width) }).toJPEG(70).toString('base64')}`
  }

  /** A page that was never on the screen has nothing to take a picture of. Asking for a screenshot this way makes it draw itself. */
  private async wake(page: WebContents): Promise<Electron.NativeImage | null> {
    const link = page.debugger
    if (page.isDestroyed() || link.isAttached()) return null
    try {
      link.attach('1.3')
      link.sendCommand('Page.captureScreenshot', { format: 'jpeg' }).catch(() => {})
      for (let turn = 0; turn < 20; turn++) {
        await new Promise((resolve) => setTimeout(resolve, 100))
        if (page.isDestroyed()) break
        const image = await page.capturePage(undefined, { stayHidden: true }).catch(() => null)
        if (image && !image.isEmpty()) return image
      }
      return null
    } catch {
      return null
    } finally {
      if (!page.isDestroyed() && link.isAttached()) link.detach()
    }
  }

  /** The user opens a page. Typing an address of this computer is the yes for it. */
  visit(agent: string, text: string, fresh: boolean): boolean {
    const url = text ? webPage(text, true) : 'about:blank'
    if (!url) return false
    const sheet = (fresh ? null : this.sheet(agent)) ?? this.add(agent)
    if (!sheet) return false
    if (url !== 'about:blank') {
      this.mayUse(agent, url)
      this.load(sheet, url)
    }
    return true
  }

  private mayUse(agent: string, url: string): void {
    const { hostname, host } = new URL(url)
    if (netOfName(hostname) === 'self') this.den(agent).near.add(host)
  }

  move(agent: string, how: Move): void {
    const page = this.sheet(agent)?.view.webContents
    if (how === 'back' || how === 'forward') {
      const step = how === 'back' ? -1 : 1
      if (page?.navigationHistory.canGoToOffset(step)) page.navigationHistory.goToOffset(step)
    }
    else if (how === 'stop') page?.stop()
    else page?.reload()
  }

  choose(agent: string, id: number): boolean {
    const den = this.dens.get(agent)
    if (!den?.sheets.some((one) => one.id === id)) return false
    den.at = id
    this.show()
    this.changed(agent)
    return true
  }

  shut(agent: string, id: number): void {
    this.drop(agent, id)
  }

  hand(agent: string, to: 'agent' | 'user'): void {
    const den = this.den(agent)
    if (den.hand === to) return
    den.hand = to
    this.changed(agent)
  }

  /** Closes every page. Sign-ins stay. */
  leave(agent: string): void {
    const den = this.dens.get(agent)
    if (!den) return
    for (const file of [...den.waiting]) {
      if (file.item.getState() !== 'completed') file.item.cancel()
      this.discard(agent, file)
    }
    for (const { id } of [...den.sheets]) this.drop(agent, id)
    den.near.clear()
    den.hand = 'agent'
    this.changed(agent)
  }

  /** Closes every page and forgets all sign-ins, cookies and saved pages. */
  async clear(agent: string): Promise<void> {
    this.leave(agent)
    const own = this.den(agent).session
    await Promise.all([own.clearStorageData(), own.clearCache(), own.clearAuthCache(), own.clearHostResolverCache(), own.clearCodeCaches({})])
    await own.clearData()
    await own.cookies.flushStore()
  }

  async forget(agents: string[]): Promise<void> {
    for (const agent of agents) {
      await this.clear(agent).catch((error: unknown) => console.error('Could not clear a browser', error))
      this.dens.delete(agent)
    }
  }

  close(): void {
    for (const { session: own } of this.dens.values()) own.flushStorageData()
    if (this.hall) rmSync(this.hall, { recursive: true, force: true })
  }

  private run<T>(agent: string, code: string): Promise<T | null> {
    const page = this.sheet(agent)?.view.webContents
    if (!page || !/^https?:/.test(page.getURL())) return Promise.resolve(null)
    const late = new Promise<null>((resolve) => setTimeout(resolve, 8000, null))
    return Promise.race([(page.executeJavaScriptInIsolatedWorld(world, [{ code }]) as Promise<T>).catch(() => null), late])
  }

  /** Waits until the page stands still, but never long. */
  private async settle(agent: string, signal: AbortSignal): Promise<void> {
    const until = Date.now() + 12_000
    const pause = (time: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, time))
    await pause(400)
    while (Date.now() < until && !signal.aborted && this.sheet(agent)?.view.webContents.isLoading()) await pause(150)
    await pause(300)
  }

  // What the tools of an agent use.

  holder(agent: string): 'agent' | 'user' {
    return this.dens.get(agent)?.hand ?? 'agent'
  }

  async open(agent: string, url: string, fresh: boolean, signal: AbortSignal): Promise<string> {
    if (netOfName(new URL(url).hostname) === 'self') this.mayUse(agent, url)
    const sheet = (fresh ? null : this.sheet(agent)) ?? this.add(agent)
    if (!sheet) return `There are already ${mostTabs} tabs. Close one first.`
    this.load(sheet, url)
    await this.settle(agent, signal)
    return sheet.trouble
  }

  read(agent: string, part: number): Promise<Read | null> {
    return this.run<Read>(agent, readScript(part))
  }

  look(agent: string, number: number): Promise<Part | null> {
    return this.run<Part>(agent, lookScript(number))
  }

  async press(agent: string, number: number, part: Part, signal: AbortSignal): Promise<string> {
    const said = await this.run<string>(agent, pressScript(number, part))
    await this.settle(agent, signal)
    return said ?? 'done'
  }

  async type(agent: string, number: number, part: Part, text: string, enter: boolean, signal: AbortSignal): Promise<string> {
    const said = await this.run<string>(agent, typeScript(number, part, text, enter))
    if (enter) await this.settle(agent, signal)
    return said ?? 'done'
  }

  async go(agent: string, how: Move | 'up' | 'down', signal: AbortSignal): Promise<void> {
    if (how === 'up' || how === 'down') await this.run(agent, scrollScript(how === 'down'))
    else this.move(agent, how)
    await this.settle(agent, signal)
  }
}
