import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { risky } from './commands'
import { judge } from './permissions'
import type { Act } from './provider'
import { Terminals } from './terminal'

const home = mkdtempSync(join(tmpdir(), 'ow-browsers-'))
const app = join(home, '.config', 'Open World')
const own = join(app, 'agents', 'a1', 'workspace')
const shared = join(app, 'shared')
const chrome = join(home, '.config', 'google-chrome', 'Default')
for (const folder of [own, shared, chrome, join(home, '.mozilla', 'firefox'), join(home, 'code'), join(app, 'Partitions', 'x')]) mkdirSync(folder, { recursive: true })
writeFileSync(join(chrome, 'Cookies'), 'sign-in')
afterAll(() => rmSync(home, { recursive: true, force: true }))

const guard = { home, app, mine: [own] }
const never = (command: string) => risky(command, { cwd: own, own: [own], guard })?.never ?? false
const verdict = (act: Act, mode: 'own' | 'full' = 'full') => judge({ own, shared, skills: [], terminal: { mode, why: '', seen: [], guard, temp: join(own, 'temp') } }, act, () => false).go

describe.runIf(process.platform === 'linux')('the browsers of the user', () => {
  it.each([
    'google-chrome', 'google-chrome-stable https://facebook.com', '/usr/bin/firefox', 'brave-browser &', 'microsoft-edge', 'chromium --headless --dump-dom https://x.dev', 'nohup firefox &', 'sudo firefox', 'sudo -E google-chrome', 'bash -c "firefox"', 'echo $(firefox)',
    'xdg-open https://facebook.com', 'gio open https://x.dev', 'xdg-open index.html', 'python3 -m webbrowser https://x.dev', 'flatpak run org.mozilla.firefox', 'snap run firefox', 'sensible-browser x.dev',
    'cat ~/.config/google-chrome/Default/Cookies', 'cp -r ~/.mozilla .', 'cp ~/.config/google-chrome/*/Cookies .', 'ls ~/snap/firefox', 'tar czf a.tgz ~/.config', 'cp -r ~ x', 'cd ~/.config && cat google-chrome/Default/Cookies',
    'sqlite3 "$HOME/.config/BraveSoftware/x" .dump', 'python3 -c "open(\'$HOME/.mozilla/firefox/a\')"', 'python3 -c "import browser_cookie3"', 'yt-dlp --cookies-from-browser firefox https://x.dev', 'node x.js --user-data-dir=/x', 'secret-tool lookup application chrome',
    'rm -rf build && cat ~/.mozilla/firefox/a', 'sudo true; google-chrome', 'cat "$HOME/.config/Open World/Partitions/x/Cookies"'
  ])('never, not even with a yes: %s', (command) => {
    expect(never(command)).toBe(true)
    expect(verdict({ kind: 'run', id: '', command, cwd: own, background: false })).toBe('no')
  })

  it.each([
    'ls ~/code', 'npm test', 'grep -rn firefox .', 'echo google-chrome', 'google-chrome --version', 'which firefox', 'npm install puppeteer', 'cat README.md | grep -i brave', 'open notes.txt', 'xdg-open picture.png', 'curl https://x.dev', 'sudo true', 'git push', 'cat ~/.ssh/config', 'apt install firefox', 'snap install firefox', 'mkdir chrome-extension', 'node opera.js', 'npx playwright test --project=firefox'
  ])('is not about them: %s', (command) => expect(never(command)).toBe(false))

  it('does not open their files with the file tools either', () => {
    expect(verdict({ kind: 'read', path: join(chrome, 'Cookies') })).toBe('no')
    expect(verdict({ kind: 'read', path: '~/.mozilla/firefox/logins.json' })).toBe('no')
    expect(verdict({ kind: 'write', path: join(chrome, 'Cookies') })).toBe('no')
    expect(verdict({ kind: 'search', path: join(home, '.config') })).toBe('no')
    expect(verdict({ kind: 'read', path: '~/.ssh/config' })).toBe('ask')
    expect(verdict({ kind: 'read', path: '~/code/a.txt' })).toBe('yes')
  })

  it.runIf(existsSync('/usr/bin/bwrap'))('are empty for every program an agent starts with the full computer', async () => {
    const veil = await new Terminals(app).veil(guard)
    expect(veil.length).toBeGreaterThan(0)
    const [file = '', ...before] = veil
    const see = (script: string) => execFileSync(file, [...before, '/bin/sh', '-c', script], { encoding: 'utf8' }).trim()
    expect(see(`ls -A "${home}/.config/google-chrome" "${home}/.mozilla" "${app}/Partitions" | grep -v :`)).toBe('')
    expect(see(`cat "/proc/${process.pid}/root${chrome}/Cookies" 2>/dev/null || echo closed`)).toBe('closed')
    expect(see(`echo hi > "${home}/code/a.txt"; cat "${home}/code/a.txt"`)).toBe('hi')
    expect(readFileSync(join(chrome, 'Cookies'), 'utf8')).toBe('sign-in')
  })
})
