import { readdirSync } from 'node:fs'
import { join, relative, isAbsolute, sep } from 'node:path'
import { real } from '../inside'

export interface Guard { home: string; app: string; mine: string[] }

const names = [
  '.ssh', '.gnupg', '.config', '.claude', '.claude.json', '.aws', '.azure', '.kube', '.docker', '.netrc', '.npmrc', '.pypirc', '.git-credentials',
  '.password-store', '.mozilla', '.thunderbird', '.local/share/keyrings', '.local/share/kwalletd', '.bash_history', '.zsh_history', '.python_history', '.node_repl_history',
  '.cargo/credentials', '.cargo/credentials.toml', '.codex', '.gemini', '.copilot', '.grok', '.var',
  ...(process.platform === 'darwin' ? ['Library'] : process.platform === 'win32' ? ['AppData'] : ['snap'])
]

const covers = (folder: string, path: string): boolean => {
  const way = relative(folder, path)
  return way === '' || !(way === '..' || way.startsWith(`..${sep}`) || isAbsolute(way))
}

const forms = (path: string): string[] => {
  const found = real(path)
  return found && found !== path ? [path, found] : [path]
}

export const secretPlaces = ({ home, app }: Guard): string[] => [...names.map((name) => join(home, name)), app]

export function isSecret(guard: Guard, path: string): boolean {
  const mine = guard.mine.flatMap(forms)
  const places = secretPlaces(guard).flatMap(forms)
  return forms(path).some((form) =>
    /^\/proc\/(?!cpuinfo|meminfo|version|loadavg|uptime|stat)[^/]+\/(?:task\/[^/]+\/)?(?:environ|mem|fd|root|cwd)(?:\/|$)/.test(form)
    || (!mine.some((folder) => covers(folder, form)) && places.some((place) => covers(place, form))))
}

export function holdsSecret(guard: Guard, path: string): boolean {
  const mine = guard.mine.flatMap(forms)
  return forms(path).some((form) => !mine.some((folder) => covers(folder, form)) && secretPlaces(guard).flatMap(forms).some((place) => covers(form, place)))
}

export const isWithin = (folders: string[], path: string): boolean => {
  const found = real(path)
  return found !== null && folders.flatMap(forms).some((folder) => covers(folder, found))
}

export function openings(guard: Guard, path: string, top = true): string[] {
  if (isSecret(guard, path)) return []
  if (!holdsSecret(guard, path)) return [path]
  if (!top && real(path) !== path) return []
  try {
    return readdirSync(path).flatMap((name) => openings(guard, join(path, name), false))
  } catch {
    return []
  }
}
