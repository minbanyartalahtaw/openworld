import type { Way } from '../../shared/agent-events'
import { linkFile } from './checks'
import { type Report, readOrSetAside, writeJson } from './files'
import type { StorePaths } from './paths'

export class Links {
  private ways: Record<string, Way | null>

  constructor(private paths: StorePaths, report: Report) {
    this.ways = readOrSetAside(paths.links, linkFile, 'Your connected AI provider', report)?.ways ?? {}
  }

  get(provider: string): Way | null | undefined {
    return this.ways[provider]
  }

  set(provider: string, way: Way | null): void {
    const next = { ...this.ways, [provider]: way }
    writeJson(this.paths.links, { version: 1, ways: next })
    this.ways = next
  }
}
