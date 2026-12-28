import { newSettings, type Settings } from '../../shared/agent-events'
import { settings } from './checks'
import { type Report, readOrSetAside, writeJson } from './files'
import type { StorePaths } from './paths'

/** The app's own settings. No secrets: those are in `Keys`. */
export class SettingsStore {
  private now: Settings

  constructor(private paths: StorePaths, report: Report) {
    this.now = readOrSetAside(paths.settings, settings, 'Your settings', report) ?? newSettings()
  }

  load(): Settings {
    return structuredClone(this.now)
  }

  save(next: Settings): void {
    writeJson(this.paths.settings, { version: 1, ...next })
    this.now = next
  }
}
