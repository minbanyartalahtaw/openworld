import type { Live, TerminalReady } from '../../../shared/agent-events'
import { type Seen, type Terminal, type TerminalMode, limits, stepLimits, usualSteps } from '../../../shared/town'
import { api } from './store'

export const terminals: { ready: TerminalReady } = { ready: { own: true, full: true, why: '' } }
export const loadTerminals = async () => { terminals.ready = await api().agents.terminal() }

export const modeNames: Record<TerminalMode, string> = { off: 'Off', own: 'Own folders', full: 'Full computer' }
export const newTerminal = (): Terminal => ({ mode: terminals.ready.full ? 'full' : 'off', see: [], steps: null })
export const canUse = (mode: TerminalMode) => mode === 'off' || terminals.ready[mode]

export const stepChoices = ({ mode, steps }: Terminal): number[] =>
  [...new Set([25, stepLimits.off, 60, stepLimits.on, 200, stepLimits.most, usualSteps(mode), ...(steps === null ? [] : [steps])])].sort((a, b) => a - b)

export const folderName = (path: string): string => path.split(/[\\/]/).filter(Boolean).at(-1) ?? path

export const withFolder = (terminal: Terminal, path: string): Terminal =>
  terminal.see.length >= limits.seen || terminal.see.some((one) => one.path === path) ? terminal : { ...terminal, see: [...terminal.see, { path, write: false }] }
export const withoutFolder = (terminal: Terminal, at: number): Terminal => ({ ...terminal, see: terminal.see.filter((_, i) => i !== at) })
export const withWriting = (terminal: Terminal, at: number): Terminal => ({ ...terminal, see: terminal.see.map((one, i): Seen => (i === at ? { ...one, write: !one.write } : one)) })

export const usesTerminal = (live: Live | undefined): boolean => Boolean(live && (live.running.length || (live.status === 'tool' && live.tool?.name === 'run')))
