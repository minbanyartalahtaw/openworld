import { resolve } from 'node:path'
import { real } from '../../inside'
import type { FileAct, Turn } from '../provider'

const tools = { read: 'read', write: 'write', edit: 'edit', glob: 'list', grep: 'search' } as const
const isTool = (name: string): name is keyof typeof tools => Object.hasOwn(tools, name)
const actions = ['read', 'edit', 'glob', 'grep']
const farther = 'external_directory'
const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined)
const fields = (value: unknown): Record<string, unknown> => (typeof value === 'object' && value !== null ? value as Record<string, unknown> : {})

export const noTool = 'You do not have this tool.'
const noChange = 'The user said no to this change. Do not try it again; ask what they want instead.'

export function actOf(tool: string, input: Record<string, unknown>): FileAct | null {
  if (!isTool(tool)) return null
  const kind = tools[tool]
  if (kind !== 'list' && kind !== 'search') {
    const path = text(input['path'])
    return path ? { kind, path } : null
  }
  const pattern = text(kind === 'list' ? input['pattern'] : input['include'])
  return { kind, path: text(input['path']) || '.', ...(pattern !== undefined && { pattern }) }
}

type Answer = (request: string, yes: boolean, why?: string) => Promise<unknown>

export class Guard {
  private names = new Map<string, string>()
  private acts = new Map<string, FileAct | null>()
  private begun = new Set<string>()

  constructor(private readonly host: Pick<Turn, 'folder' | 'check' | 'ask' | 'started' | 'done'>, private readonly answer: Answer) {}

  named({ id, name }: Record<string, unknown>): void {
    this.names.set(String(id), String(name))
  }

  called({ id, input }: Record<string, unknown>): void {
    this.acts.set(String(id), actOf(this.names.get(String(id)) ?? '', fields(input)))
  }

  ended({ id }: Record<string, unknown>, ok: boolean): void {
    const act = this.acts.get(String(id))
    if (act && this.begun.delete(String(id))) this.host.done(act, ok)
    this.acts.delete(String(id))
  }

  async asked(data: Record<string, unknown>): Promise<void> {
    const request = String(data['id'])
    const why = await this.decide(data).catch(() => 'This could not be checked, so it was not done.')
    await this.answer(request, why === null, why ?? undefined).catch(() => {})
  }

  private async decide({ action, resources, metadata, source }: Record<string, unknown>): Promise<string | null> {
    const { host } = this
    const id = String(fields(source)['id'])
    const act = this.acts.get(id)
    if (!act || (action !== farther && !actions.includes(String(action)))) return noTool
    const first = host.check(act)
    if (first.go === 'no') return first.why
    if (action === farther) return null
    const all = Array.isArray(resources) ? resources as unknown[] : []
    const wanted = act.kind === 'list' || act.kind === 'search' ? text(fields(metadata)['root']) : all.length === 1 ? text(all[0]) : undefined
    const start = real(host.folder)
    if (wanted === undefined || !start || resolve(start, wanted) !== first.file) return `Use the full, real path of it instead: ${first.file}`
    if (first.go === 'ask' && !await host.ask(act)) return noChange
    const now = host.check(act)
    if (now.go === 'no') return now.why
    if (now.file !== first.file) return 'It moved in the meantime. Look again.'
    this.begun.add(id)
    host.started(act)
    return null
  }
}
