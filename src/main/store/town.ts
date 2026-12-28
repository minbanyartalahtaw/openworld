import type { Town } from '../../shared/town'
import { type Check, shape, text, town } from './checks'
import { type Report, readOrSetAside, setAside, writeJson } from './files'
import type { StorePaths } from './paths'

interface TownFile extends Town { imported: string | null }
const townFile: Check<TownFile> = (value, at) => ({
  ...town(value, at),
  imported: shape<{ imported: string | null }>({ imported: (v, where) => (v === undefined || v === null ? null : text(40)(v, where)) })(value, at).imported
})

/** `town.json`: the map, time of day and the owner's color. */
export class TownStore {
  private town: TownFile | null

  constructor(private paths: StorePaths, private report: Report) {
    this.town = readOrSetAside(paths.town, townFile, 'Your map', report)
  }

  /** True when the town was taken over from browser storage. */
  get imported(): boolean {
    return Boolean(this.town?.imported)
  }

  load(): Town | null {
    if (!this.town) return null
    const { map, time, color, samples } = this.town
    return { map, time, color, samples }
  }

  save(next: Town, imported = this.town?.imported ?? null): void {
    const file: TownFile = { ...next, imported }
    writeJson(this.paths.town, { version: 1, ...file })
    this.town = file
  }

  setAside(): void {
    if (!this.town) return
    this.report(`Your map could not be read. The damaged file was kept as ${setAside(this.paths.town)}`)
    this.town = null
  }
}
