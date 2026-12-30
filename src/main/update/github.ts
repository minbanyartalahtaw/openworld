import { readFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { app } from 'electron'
import type { AppUpdater } from 'electron-updater'
import type { Source } from './index'
import { installPackage, replaceFile } from './install'

const patience = 60_000

export function appImage(): string | null {
  const { APPIMAGE, APPDIR } = process.env
  return app.isPackaged && APPIMAGE && APPDIR && process.execPath.startsWith(APPDIR + sep) ? APPIMAGE : null
}

function packageType(): 'deb' | 'rpm' | null {
  if (!app.isPackaged || process.platform !== 'linux') return null
  try {
    const type = readFileSync(join(process.resourcesPath, 'package-type'), 'utf8').trim()
    return type === 'deb' || type === 'rpm' ? type : null
  } catch {
    return null
  }
}

async function openUpdater(kind: 'deb' | 'rpm' | 'AppImage'): Promise<AppUpdater> {
  const { AppImageUpdater, DebUpdater, RpmUpdater } = await import('electron-updater')
  const updater = new { deb: DebUpdater, rpm: RpmUpdater, AppImage: AppImageUpdater }[kind]()
  updater.autoDownload = false
  updater.autoInstallOnAppQuit = false
  updater.requestHeaders = { 'x-user-staging-id': 'none' }
  return updater
}

export function updateSource(): Source | null {
  const own = appImage()
  const type = own ? null : packageType()
  if (!own && !type) return null
  let opened: Promise<AppUpdater> | null = null
  const updater = () => (opened ??= openUpdater(type ?? 'AppImage'))
  return {
    password: Boolean(type),
    install: (file) => type ? installPackage(type, file) : own ? replaceFile(file, own) : Promise.resolve('failed'),
    async check() {
      const engine = await updater()
      let timer: NodeJS.Timeout | undefined
      const late = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('No answer in time')), patience)
      })
      const found = await Promise.race([engine.checkForUpdates(), late]).finally(() => clearTimeout(timer))
      return found?.isUpdateAvailable ? found.updateInfo.version : null
    },
    async load(heard) {
      const { CancellationToken } = await import('electron-updater')
      const engine = await updater()
      const token = new CancellationToken()
      let timer = setTimeout(() => token.cancel(), patience)
      const progress = ({ percent }: { percent: number }) => {
        clearTimeout(timer)
        timer = setTimeout(() => token.cancel(), patience)
        heard(percent)
      }
      engine.on('download-progress', progress)
      try {
        const [file] = await engine.downloadUpdate(token)
        if (!file) throw new Error('No file was downloaded')
        return file
      } finally {
        clearTimeout(timer)
        engine.off('download-progress', progress)
      }
    }
  }
}
