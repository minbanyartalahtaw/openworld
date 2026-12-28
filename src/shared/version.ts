import type { AppInfo } from './ipc'

export function formatAppLine(info: AppInfo): string {
  return `${info.name} ${info.version} · Electron ${info.electron} · ${info.platform}`
}
