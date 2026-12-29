import { readdirSync } from 'node:fs'
import { join, relative, isAbsolute, sep } from 'node:path'
import { real } from '../inside'

export interface Guard { home: string; app: string; mine: string[] }

const names = [
  '.ssh', '.gnupg', '.config', '.claude', '.claude.json', '.aws', '.azure', '.kube', '.docker', '.netrc', '.npmrc', '.pypirc', '.git-credentials',
  '.password-store', '.mozilla', '.thunderbird', '.local/share/keyrings', '.local/share/kwalletd', '.local/share/opencode', '.bash_history', '.zsh_history', '.python_history', '.node_repl_history',
  '.cargo/credentials', '.cargo/credentials.toml', '.codex', '.gemini', '.copilot', '.grok', '.var',
  ...(process.platform === 'darwin' ? ['Library'] : process.platform === 'win32' ? ['AppData'] : ['snap'])
]

const under = (folder: string, found: string): string[] => found.split(' ').map((name) => `${folder}/${name.replace(/_/g, ' ')}`)

const browsers = process.platform === 'darwin'
  ? [...under('Library', 'Safari Cookies Keychains Mozilla WebKit HTTPStorages Containers/com.apple.Safari Group_Containers/group.com.apple.Safari'),
    ...under('Library/Application Support', 'Google Chromium BraveSoftware Microsoft_Edge Firefox Mozilla Vivaldi com.operasoftware.Opera Arc Zen LibreWolf')]
  : process.platform === 'win32'
    ? [...under('AppData/Local', 'Google Chromium BraveSoftware Microsoft/Edge Mozilla Vivaldi Opera_Software Microsoft/Credentials Microsoft/Vault'),
      ...under('AppData/Roaming', 'Mozilla Opera_Software zen LibreWolf Waterfox Microsoft/Credentials Microsoft/Protect')]
    : [...under('.config', 'google-chrome google-chrome-beta google-chrome-unstable google-chrome-for-testing chromium BraveSoftware microsoft-edge microsoft-edge-beta microsoft-edge-dev opera opera-beta opera-developer vivaldi vivaldi-snapshot mozilla zen epiphany falkon'),
      ...under('.cache', 'google-chrome google-chrome-beta google-chrome-unstable chromium BraveSoftware microsoft-edge microsoft-edge-beta microsoft-edge-dev opera vivaldi mozilla zen librewolf'),
      ...under('snap', 'firefox chromium brave opera opera-beta vivaldi microsoft-edge'),
      ...under('.var/app', 'com.google.Chrome com.google.ChromeDev org.chromium.Chromium com.brave.Browser com.microsoft.Edge org.mozilla.firefox io.gitlab.librewolf-community net.waterfox.waterfox com.opera.Opera com.vivaldi.Vivaldi org.gnome.Epiphany com.github.Eloston.UngoogledChromium'),
      ...under('.local/share', 'keyrings kwalletd epiphany'), '.var/app/app.zen_browser.zen', '.mozilla', '.librewolf', '.waterfox', '.zen', '.floorp']

const covers = (folder: string, path: string): boolean => {
  const way = relative(folder, path)
  return way === '' || !(way === '..' || way.startsWith(`..${sep}`) || isAbsolute(way))
}

const forms = (path: string): string[] => {
  const found = real(path)
  return found && found !== path ? [path, found] : [path]
}

export const secretPlaces = ({ home, app }: Guard): string[] => [...names.map((name) => join(home, name)), app]

/** Where the user's own browsers keep their sign-ins, and where the browser of this app does. No agent gets these, not even with a yes. */
export const browserPlaces = ({ home, app }: Guard): string[] => [...browsers.map((name) => join(home, name)), join(app, 'Partitions')]

export const isBrowser = (guard: Guard, path: string): boolean =>
  forms(path).some((form) => browserPlaces(guard).flatMap(forms).some((place) => covers(place, form)))

export const holdsBrowser = (guard: Guard, path: string): boolean =>
  forms(path).some((form) => browserPlaces(guard).flatMap(forms).some((place) => covers(form, place)))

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
