import { basename, join, resolve } from 'node:path'
import { browserPlaces, holdsBrowser, holdsSecret, isBrowser, isSecret, isWithin, secretPlaces, type Guard } from './secrets'
import { parse, type Script, type Simple, type Word } from './shell'

export interface Where { cwd: string; own: string[]; guard: Guard; scratch?: string[] }
export interface Risk { why: string; secret: boolean; never: boolean }

const manyFiles = 10

const why = {
  admin: 'It uses administrator rights.',
  machine: 'It changes how this computer runs.',
  folder: 'It deletes a whole folder.',
  many: 'It deletes many files at once.',
  outside: 'It deletes files outside its own folders.',
  unclear: 'The app cannot tell which files it deletes.',
  push: 'It sends your code to another place with git.',
  reset: 'It throws away changes in git that you cannot get back.',
  publish: 'It publishes something for others to see.',
  online: 'It changes something in an online account.',
  remote: 'It connects to another computer.',
  mail: 'It sends a message to people.',
  upload: 'It sends a file to the internet.',
  install: 'It installs something for the whole computer.',
  download: 'It runs a program straight from the internet.',
  rights: 'It changes who may use files outside its own folders.',
  kill: 'It stops a program that it may not have started.',
  secret: 'It touches a private place, such as saved keys, app settings or the folder of another agent.',
  write: 'It changes files outside its own folders.',
  hidden: 'The app cannot tell what this command really runs.',
  settings: 'It changes your own settings for git.',
  browser: 'It uses your own browser or its sign-ins.'
} as const
type Reason = keyof typeof why

const set = (words: string): Set<string> => new Set(words.split(' '))
const admin = set('sudo su doas pkexec runas gsudo sudoedit visudo')
const machine = set('shutdown reboot halt poweroff init telinit mkfs fdisk sfdisk parted wipefs mount umount passwd chpasswd useradd userdel usermod groupadd groupdel adduser deluser iptables nft ufw modprobe insmod rmmod swapoff swapon grub-install update-grub diskutil bcdedit format diskpart reg update-alternatives loginctl')
const services = set('systemctl service launchctl crontab at sysctl gsettings dconf defaults')
const managers = set('apt apt-get aptitude dnf yum zypper pacman apk snap flatpak brew port choco winget scoop nix-env dpkg rpm yay paru emerge')
const reads = set('list ls search show info policy status view get describe logs log version help outdated deps leaves config diff checks is-active is-enabled cat depends rdepends changelog madison list-units list-unit-files list-timers')
const shells = set('bash sh zsh dash ksh fish ash busybox')
const interpreters = set('python python2 python3 node deno bun perl ruby php lua pwsh powershell tclsh osascript')
const getters = set('curl wget fetch aria2c http https xh')
const packs = set('npm pnpm yarn bun')
const online = set('aws gcloud az heroku vercel netlify firebase wrangler fly flyctl railway surge doctl')
const remote = set('ssh scp sftp ftp lftp mosh telnet rsh rcp')
const mails = set('mail mailx sendmail mutt neomutt msmtp swaks')
const killers = set('pkill killall xkill taskkill skill kill-port fkill')
const theirs = /^(?:google[- ]chrome|chrome$|chromium|brave|firefox|librewolf|waterfox|floorp|zen(?:-browser)?$|msedge|microsoft[- ]edge|opera(?:-|$)|vivaldi|safari$|epiphany|falkon|iexplore|x-www-browser|www-browser|sensible-browser|gnome-www-browser)/i
const launchers = set('xdg-open open start gio explorer flatpak snap gtk-launch wslview cygstart Start-Process kde-open kioclient')
const borrowed = /--(?:remote-debugging-(?:port|pipe|address)|user-data-dir|cookies-from-browser)\b|\bbrowser_?cookie3?\b|\bpycookiecheat\b|\bchrome-cookies-secure\b|\bSafe Storage\b/i
const starters = set('if then else elif do while until ! { } time coproc')
const wrappers: Record<string, RegExp> = {
  env: /^(?:-u|--unset|-C|--chdir|-S)$/, nohup: /^$/, setsid: /^$/, time: /^(?:-f|-o)$/, nice: /^-n$/, ionice: /^-[cnp]$/, timeout: /^(?:-s|-k|--signal|--kill-after)$/,
  command: /^$/, builtin: /^$/, exec: /^-a$/, stdbuf: /^-[ioe]$/, xargs: /^-[IinPLsdEa]$/, npx: /^(?:-p|--package)$/, bunx: /^$/, watch: /^-[nd]$/, parallel: /^-[jIn]$/,
  unbuffer: /^$/, caffeinate: /^-[tw]$/, winpty: /^$/, strace: /^-[oepsu]$/, chronic: /^$/
}

export const risky = (command: string, where: Where): Risk | null => check(command, where, true) ?? check(command, where, false)

/** `strict` looks only for the user's own browsers, through every other finding, because no yes makes those fine. */
function check(command: string, where: Where, strict: boolean): Risk | null {
  const { guard } = where
  const [isPrivate, holdsPrivate, places] = strict ? [isBrowser, holdsBrowser, browserPlaces(guard)] : [isSecret, holdsSecret, secretPlaces(guard)]
  let cwd: string | null = where.cwd
  const fetched = new Set<string>()
  const found = (reason: Reason): Risk | null => strict
    ? reason === 'secret' || reason === 'browser' ? { why: why.browser, secret: true, never: true } : null
    : { why: why[reason], secret: reason === 'secret', never: false }
  const variables = (): Map<string, string> => new Map([['HOME', guard.home], ['PWD', '.'], ['USERPROFILE', guard.home]])

  const place = (text: string): string | null => {
    const path = /^~(?=[/\\]|$)/.test(text) ? join(guard.home, text.slice(1)) : text
    return cwd === null ? (/^(?:[/\\]|[A-Za-z]:)/.test(path) ? path : null) : resolve(cwd, path)
  }
  const outside = (word: Word): boolean => {
    if (/^\/dev\/(?:null|std(?:in|out|err)|tty|fd\/\d+)$/.test(word.text)) return false
    const path = place(word.text)
    return path === null || !isWithin(where.own, path)
  }
  const writes = (words: Word[]): Risk | null => words.some((word) => !(word.loose && !/^[~/]/.test(word.text)) && outside(word) && !isWithin(where.scratch ?? [], place(word.text) ?? '/')) ? found('write') : null

  const secretWord = (word: Word): boolean => {
    const parts = [word.text, ...word.text.split(/[=:,@]/).slice(1)]
    return parts.some((part) => {
      if (!part || /^[a-z][a-z+.-]*:\/\//i.test(part) || /^\/\//.test(part)) return false
      const path = place(part)
      if (!path) return false
      if (isPrivate(guard, path)) return true
      return word.glob && places.some((secret) => matches(path, secret)) && !isWithin(where.own, path.replace(/[*?[{].*$/, ''))
    })
  }

  const secretText = (text: string): boolean => {
    let rest = text
    for (const folder of [...guard.mine, ...where.own]) for (const form of [folder, folder.replace(/ /g, '\\ ')]) rest = rest.split(form).join(' ')
    const home = escaped(guard.home)
    const told = places.map((path) => path.startsWith(guard.home) ? `(?:~|\\$HOME|\\$\\{HOME\\}|${home})${escaped(path.slice(guard.home.length))}` : escaped(path))
    return new RegExp(`(?:${told.join('|')})(?![\\w-])`).test(rest)
      || (strict ? borrowed : /\/proc\/[^/\s]+\/environ/).test(rest)
      || !strict && /(?:^|[\s"'`=(,/])\.(?:ssh|gnupg|aws|password-store)(?:[/"'`\s),]|$)|\.credentials\.json|\bid_(?:rsa|ed25519|ecdsa)\b/.test(rest)
  }

  const every = (script: Script, before = false): Risk | null => {
    let line = before
    for (const one of script) {
      if (!one.piped) line = before
      const risk = simple(one, line)
      if (risk) return risk
      if (gets(one)) line = true
    }
    return null
  }
  const gets = (one: Simple): boolean => one.words.some((word) => getters.has(basename(word.text)))
  const again = (text: string): Risk | null => every(parse(text, variables()))

  const simple = (one: Simple, line: boolean): Risk | null => {
    const { words, redirects, inner } = one
    for (const word of [...words, ...redirects.filter(({ op }) => !op.startsWith('<<')).map(({ to }) => to)]) if (secretWord(word)) return found('secret')
    if (words.some(({ text }) => borrowed.test(text)) && strict) return found('browser')
    for (const script of inner) {
      const risk = every(script)
      if (risk) return risk
    }
    const targets = redirects.filter(({ op, to }) => op !== '<&' && op.includes('>') && !(op === '>&' && /^[\d-]+$/.test(to.text))).map(({ to }) => to)
    const spills = writes(targets)
    if (spills) return spills
    if (gets(one)) for (const { text } of targets) fetched.add(basename(text))
    return run(words, one, line)
  }

  const run = (all: Word[], one: Simple, line: boolean): Risk | null => {
    let words = all
    while (words[0] && (starters.has(words[0].text) || (/^[A-Za-z_]\w*\+?=/.test(words[0].text)))) words = words.slice(1)
    const [first, ...rest] = words
    if (!first) return null
    if (first.loose) return found('hidden')
    const name = basename(first.text.replace(/\\/g, '/')).replace(/\.(?:exe|cmd)$/i, '')
    const texts = rest.map(({ text }) => text)
    const has = (...flags: string[]): boolean => texts.some((text) => flags.includes(text))
    const letter = (letters: RegExp): boolean => texts.some((text) => /^-[A-Za-z]+$/.test(text) && letters.test(text))
    const plain = rest.filter(({ text }) => !text.startsWith('-'))
    const verb = plain[0]?.text ?? ''
    const fetching = fromNet(one)

    if (strict && (theirs.test(name) || (name === 'secret-tool' && verb !== 'store'))) return has('--version', '--help') ? null : found('browser')
    if (strict && launchers.has(name) && texts.some((text) => /^https?:|\.html?$/i.test(text) || (['open', 'flatpak', 'snap', 'gtk-launch', 'start', 'Start-Process'].includes(name) && theirs.test(text.replace(/^(?:com|org|io|net)\.\w+\./, '')) && !reads.has(verb) && !['install', 'remove'].includes(verb)))) return found('browser')
    if (admin.has(name)) return found('admin') ?? run(rest.slice(texts.findIndex((text) => !text.startsWith('-'))), one, line)
    if (machine.has(name) || name.startsWith('mkfs.')) return name === 'mount' && !rest.length ? null : found('machine')
    if (services.has(name)) return reads.has(verb) || has('-l', '-a', '--version') || verb === 'read' || (name === 'sysctl' && !has('-w', '-p') && !texts.some((text) => text.includes('='))) ? null : found('machine')

    const eats = Object.hasOwn(wrappers, name) ? wrappers[name] : undefined
    if (eats) {
      if (name === 'command' && letter(/[vV]/)) return null
      if (name === 'env' && has('-S', '--split-string')) return again(texts.slice(texts.findIndex((text) => text.startsWith('-S') || text.startsWith('--split')) + 1).join(' '))
      let at = 0
      while (rest[at] && (rest[at]?.text.startsWith('-') || (name === 'env' && /^\w+=/.test(rest[at]?.text ?? '')))) {
        if (rest[at]?.text === '--') { at++; break }
        at += eats.test(rest[at]?.text ?? '') ? 2 : 1
      }
      if (name === 'timeout') at++
      const next = rest.slice(at)
      if (!next.length) return null
      if (name === 'xargs' || name === 'parallel') {
        const told = basename(next[0]?.text ?? '')
        if (['rm', 'rmdir', 'unlink', 'shred', 'rimraf'].includes(told)) return found('many')
        if (['chmod', 'chown', 'chgrp'].includes(told)) return found('rights')
        if (told === 'kill') return found('kill')
      }
      if (name === 'watch' || name === 'parallel') return again(next.map(({ text }) => text).join(' '))
      return run(next, one, line)
    }

    if (shells.has(name)) {
      if (name === 'busybox') return run(rest, one, line)
      const code = texts.findIndex((text) => /^-[a-z]*c[a-z]*$/.test(text))
      if (code >= 0) {
        const script = rest[code + 1]
        if (fetching) return found('download')
        return !script ? null : script.loose ? again(script.text) ?? found('hidden') : again(script.text)
      }
      if (fetching || (line && (!plain.length || letter(/s/)))) return found('download')
      if (verb && fetched.has(basename(verb))) return found('download')
      return one.body !== null ? again(one.body) : one.redirects.some(({ op, to }) => op === '<<<' && again(to.text)) ? found('hidden') : null
    }
    if (name === 'eval') return fetching ? found('download') : rest.some(({ loose }) => loose) ? found('hidden') : again(texts.join(' '))
    if (name === 'source' || name === '.') return fetching || fetched.has(basename(verb)) ? found('download') : null
    if (name === 'alias' || name === 'trap') return texts.map((text) => again(text.replace(/^\w+=/, ''))).find((risk) => risk) ?? null
    if (fetched.has(name)) return found('download')

    const code = [...texts, one.body ?? ''].join('\n')
    if (interpreters.has(name) || secretly(name)) {
      if (secretText(code) || (strict && /\bwebbrowser\b/.test(code) && name.startsWith('python'))) return found('secret')
      if (interpreters.has(name)) {
        if (fetching || (line && !texts.some((text) => /^-(?:[a-zA-Z]*[cempr]|-eval|-print)$/.test(text)) && !plain.length)) return found('download')
        if (verb && fetched.has(basename(verb)) && !letter(/[cem]/)) return found('download')
        if (/\brmtree\b|\brm(?:Sync|dir|dirSync)?\s*\(|\bunlink(?:Sync)?\s*\(|\bos\.remove|\bremovedirs\b|\bRemove-Item\b|\brm_rf?\b|\brm\s+-\w*r/.test(code)) return found('unclear')
        if (/\bsudo\b/.test(code)) return found('admin')
        if (name.startsWith('python') && has('-m') && verb === 'pip') return run(rest.slice(texts.indexOf('pip')), one, line)
      }
    }

    switch (name) {
      case 'cd': case 'pushd': {
        const to = rest.find(({ text }) => text === '-' || !text.startsWith('-'))
        cwd = !to ? guard.home : to.loose || to.text === '-' ? null : place(to.text)
        return null
      }
      case 'popd': cwd = null; return null
      case 'rm': case 'rimraf': case 'del': case 'erase': case 'rd': case 'Remove-Item': case 'trash': case 'trash-put': {
        if (name === 'rimraf' || letter(/[rR]/) || has('--recursive', '-Recurse', '/s', '/S')) return found('folder')
        if (rest.some(({ loose }) => loose)) return found('unclear')
        if (plain.some(outside)) return found('outside')
        return plain.length > manyFiles || rest.some(({ glob }) => glob) ? found('many') : null
      }
      case 'rmdir': case 'unlink': case 'shred': return rest.some(({ loose }) => loose) ? found('unclear') : plain.some(outside) ? found('outside') : null
      case 'find': case 'fd': case 'fdfind': {
        if (has('-delete')) return found('many')
        const start = texts.findIndex((text) => /^(?:-exec(?:dir)?|-ok(?:dir)?|-x|-X|--exec|--exec-batch)$/.test(text))
        if (start < 0) return null
        if (roams(plain)) return found('secret')
        const told = rest.slice(start + 1).filter(({ text }) => text !== ';' && text !== '+')
        return ['rm', 'unlink', 'shred'].includes(basename(told[0]?.text ?? '')) ? found('many') : run(told, one, line)
      }
      case 'git': return git(rest, one, line)
      case 'chmod': case 'chown': case 'chgrp': case 'setfacl': case 'chattr': case 'icacls': case 'takeown': return plain.some((word, at) => (at > 0 || has('--reference')) && (word.loose || outside(word))) ? found('rights') : null
      case 'kill': return has('-l', '-L', '-0') || (plain.length > 0 && plain.every(({ text }) => /^(?:%\d*|%[%+-]|\$!)$/.test(text))) ? null : found('kill')
      case 'fuser': return letter(/k/) ? found('kill') : null
      case 'mv': return rest.some(({ loose }) => loose) ? found('write') : writes(plain)
      case 'cp': case 'ln': case 'install': case 'rsync': {
        if (name === 'rsync' && plain.some(({ text }) => /^[^/]+:/.test(text))) return found('remote')
        if (name === 'rsync' && texts.some((text) => text.startsWith('--delete'))) return found('many')
        if ((name === 'rsync' || letter(/[rRa]/)) && roams(plain)) return found('secret')
        const to = texts.findIndex((text) => text === '-t')
        const last = to >= 0 ? rest[to + 1] : plain.at(-1)
        return last && plain.length > 1 ? writes([last]) : null
      }
      case 'tee': case 'truncate': case 'touch': case 'mkdir': return writes(plain.filter((_, at) => !(name === 'truncate' && at === 0 && has('-s'))))
      case 'sed': case 'perl': return texts.some((text) => /^(?:-[a-zA-Z]*i|--in-place)/.test(text)) ? writes(plain.slice(has('-e', '-f') ? 0 : 1)) : null
      case 'dd': {
        const to = texts.find((text) => text.startsWith('of='))?.slice(3)
        if (!to) return null
        return /^\/dev\/(?!null)/.test(to) ? found('machine') : writes([{ text: to, loose: false, glob: false, quoted: false }])
      }
      case 'grep': case 'egrep': case 'rgrep': return (letter(/[rR]/) || has('--recursive') || name === 'rgrep') && roams(plain.slice(1)) ? found('secret') : null
      case 'rg': case 'ag': case 'ack': return roams(plain.slice(1)) ? found('secret') : null
      case 'tar': case 'zip': case '7z': case 'unzip': case 'bsdtar': {
        if (roams(plain)) return found('secret')
        const to = texts.findIndex((text) => text === '-C' || text === '-d' || text === '--directory')
        return to >= 0 && rest[to + 1] && (name === 'unzip' || letter(/x/) || /^-?[a-z]*x/.test(texts[0] ?? '')) ? writes([rest[to + 1]]) : null
      }
      case 'curl': case 'wget': case 'aria2c': return getting(name, rest)
      case 'gh': case 'glab': {
        const action = plain[1]?.text ?? ''
        if (['search', 'status', 'help', 'version', 'completion', ''].includes(verb) || reads.has(action) || ['clone', 'checkout', 'download', 'watch'].includes(action)) return null
        if (verb === 'api') return texts.some((text) => /^(?:-X|--method|-f|-F|--field|--raw-field|--input)/.test(text)) ? found('online') : null
        return found('online')
      }
      case 'kubectl': case 'helm': return reads.has(verb) || !verb ? null : found('online')
      case 'terraform': case 'tofu': case 'pulumi': return ['apply', 'destroy', 'import', 'up'].includes(verb) ? found('online') : null
      case 'docker': case 'podman': return ['push', 'login'].includes(verb) || (verb === 'image' && plain[1]?.text === 'push') ? found('publish')
        : ['rm', 'rmi', 'prune', 'kill', 'stop'].includes(verb) || has('prune') || (verb === 'compose' && letter(/v/) && has('down')) ? found('kill') : null
      case 'cargo': case 'gem': case 'poetry': case 'uv': case 'hatch': case 'flit': case 'twine': case 'dotnet': case 'mvn': case 'gradle': case 'gradlew': case 'lerna': case 'changeset': case 'vsce': case 'ovsx': case 'go': case 'pipx': case 'composer':
        if (plain.some(({ text }) => /^(?:publish|yank|upload|push|deploy|owner)$/.test(text))) return found('publish')
        if (['cargo', 'gem', 'go', 'pipx'].includes(name) && ['install', 'uninstall', 'upgrade', 'inject'].includes(verb)) return found('install')
        return (name === 'uv' && verb === 'tool' && plain[1]?.text === 'install') || (name === 'composer' && verb === 'global') ? found('install') : null
      case 'pip': case 'pip3': return ['install', 'uninstall'].includes(verb) && has('--user', '--break-system-packages') ? found('install') : null
      case 'rustup': case 'nvm': case 'fnm': case 'volta': case 'asdf': case 'pyenv': case 'mise': return ['install', 'uninstall', 'default', 'global', 'self', 'toolchain', 'alias'].includes(verb) ? found('install') : null
      case 'make': case 'ninja': case 'meson': case 'gmake': return plain.some(({ text }) => /^(?:un)?install/.test(text)) ? found('install') : null
      case 'cmake': return has('--install') ? found('install') : null
    }
    if (name === 'skills' && has('-g', '--global')) return found('install')
    const away = cwd === null || !isWithin([...where.own, ...(where.scratch ?? [])], cwd)
    if (name === 'skills' && away && ['add', 'a', 'install', 'i', 'update', 'remove', 'rm'].includes(verb)) return found('write')
    if (packs.has(name)) {
      if (away && (['install', 'i', 'ci', 'add', 'init', 'create', 'update', 'remove', 'uninstall'].includes(verb) || (name === 'yarn' && !texts.length)) && !has('-g', '--global')) return found('write')
      if (plain.some(({ text }) => /^(?:publish|unpublish|deprecate|dist-tag|owner|access|adduser|login|logout|token|team|org|hook)$/.test(text)) && !['run', 'install', 'i', 'add', 'test', 'exec'].includes(verb)) return found('publish')
      if (has('-g', '--global', '--location=global') || (name === 'yarn' && verb === 'global')) return ['list', 'ls', 'bin', 'root', 'outdated', 'prefix'].some((word) => plain.some(({ text }) => text === word)) ? null : found('install')
      if (['exec', 'dlx', 'x'].includes(verb)) return run(rest.slice(texts.indexOf(verb) + 1).filter(({ text }) => text !== '--'), one, line)
      return null
    }
    if (managers.has(name)) return !texts.length || reads.has(verb) || texts.every((text) => text.startsWith('-') || !/^(?:install|remove)/.test(text)) && (has('--version', '--help') || letter(/^-(?:Q|Ss|Si|l|L|s|q|V|h)/)) ? null : found('install')
    if (online.has(name)) return !verb || reads.has(verb) || has('--version', '--help') ? null : found('online')
    if (remote.has(name)) return has('-V') ? null : found('remote')
    if (mails.has(name)) return found('mail')
    if (killers.has(name)) return found('kill')
    return null
  }

  const fromNet = (one: Simple): boolean => one.inner.some((script) => script.some(gets))
  const secretly = (name: string): boolean => ['awk', 'gawk', 'sqlite3', 'xxd', 'jq', 'sed'].includes(name)
  const roams = (words: Word[]): boolean => (words.length ? words : [{ text: '.', loose: false, glob: false, quoted: false }]).some((word) => {
    const path = place(word.text)
    return path !== null && holdsPrivate(guard, path)
  })

  const getting = (name: string, rest: Word[]): Risk | null => {
    const near = rest.some(({ text }) => /^(?:https?:\/\/)?(?:localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(text))
    const files: Word[] = []
    let sends = false
    rest.forEach((word, at) => {
      const { text } = word
      const next = rest[at + 1]
      if (/^(?:-T|--upload-file|--post-file|--body-file)/.test(text)) sends = true
      if (/^(?:-d|-F|--data[\w-]*|--form|--json)/.test(text) && /^@|=@|=</.test(text.replace(/^(?:-d|-F|--[\w-]+=?)/, '') || next?.text || '')) sends = true
      const to = name === 'wget' ? /^(?:-O|--output-document=)(.*)$/ : /^(?:-[a-zA-Z]*o|--output=?)(.*)$/
      const file = to.exec(text)
      if (file && !text.startsWith('--o') && !(name === 'curl' && /^--/.test(text))) {
        if (file[1]) files.push({ ...word, text: file[1] })
        else if (next) files.push(next)
      } else if ((text === '--output' || text === '--output-document') && next) files.push(next)
      else if (file?.[1]) files.push({ ...word, text: file[1] })
      if (/^https?:\/\//.test(text)) fetched.add(basename(text.replace(/[?#].*$/, '')))
    })
    for (const { text } of files) fetched.add(basename(text))
    return sends && !near ? found('upload') : writes(files.filter(({ text }) => text !== '-'))
  }

  const git = (rest: Word[], one: Simple, line: boolean): Risk | null => {
    const before = cwd
    let at = 0
    while (rest[at]?.text.startsWith('-')) {
      const flag = rest[at]?.text ?? ''
      const next = rest[at + 1]?.text ?? ''
      if ((flag === '-c' || flag === '--config-env') && next.includes('=!')) return found('hidden')
      if (flag === '-C') cwd = rest[at + 1]?.loose ? null : place(next)
      at += ['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--config-env'].includes(flag) ? 2 : 1
    }
    const [verb, ...others] = rest.slice(at)
    cwd = before
    if (!verb) return null
    if (verb.loose) return found('hidden')
    const texts = others.map(({ text }) => text)
    const has = (...flags: string[]): boolean => texts.some((text) => flags.includes(text))
    const letter = (letters: RegExp): boolean => texts.some((text) => /^-[A-Za-z]+$/.test(text) && letters.test(text))
    switch (verb.text) {
      case 'clone': {
        const plain = others.filter(({ text }) => !text.startsWith('-'))
        const to = plain.length > 1 ? plain.at(-1) : undefined
        return writes([to ?? { text: '.', loose: false, glob: false, quoted: false }])
      }
      case 'init': return writes([others.find(({ text }) => !text.startsWith('-')) ?? { text: '.', loose: false, glob: false, quoted: false }])
      case 'push': case 'send-pack': return has('--dry-run', '-n') ? null : found('push')
      case 'subtree': return has('push') ? found('push') : null
      case 'send-email': return found('mail')
      case 'reset': return has('--hard', '--merge') ? found('reset') : null
      case 'clean': return letter(/n/) || has('--dry-run') ? null : found('many')
      case 'checkout': case 'switch': return letter(/f/) || has('--force', '--discard-changes', '--', '.') ? found('reset') : null
      case 'restore': return has('--staged', '-S') && !has('--worktree', '-W') ? null : found('reset')
      case 'stash': return has('drop', 'clear') ? found('reset') : null
      case 'branch': return letter(/D/) || (letter(/d/) && letter(/f/)) ? found('reset') : null
      case 'filter-branch': case 'filter-repo': return found('reset')
      case 'reflog': return has('expire', 'delete') ? found('reset') : null
      case 'config': return has('--global', '--system') && !has('--get', '--list', '-l', '--get-all', 'get', 'list') && texts.filter((text) => !text.startsWith('-')).length > 1 ? found('settings') : null
      case 'submodule': return has('foreach') ? again(texts.slice(texts.indexOf('foreach') + 1).filter((text) => !text.startsWith('--')).join(' ')) : null
      case 'bisect': return texts[0] === 'run' ? run(others.slice(1), one, line) : null
      case 'rebase': {
        const told = texts.findIndex((text) => text === '-x' || text === '--exec')
        return told >= 0 ? again(texts[told + 1] ?? '') : null
      }
      default: return null
    }
  }

  return every(parse(command, variables())) ?? (secretText(command) ? found('secret') : null)
}

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function matches(pattern: string, path: string): boolean {
  const [want, have] = [pattern.split(/[\\/]/), path.split(/[\\/]/)]
  if (want.length < have.length) return false
  for (let at = 0; at < have.length; at++) {
    const [piece, name] = [want[at] ?? '', have[at] ?? '']
    if (piece === '**') return !name.startsWith('.')
    if (name.startsWith('.') && !piece.startsWith('.') && !piece.startsWith('{')) return false
    const body = piece.replace(/[.+^$()|\\]/g, '\\$&').replace(/\*+/g, '.*').replace(/\?/g, '.').replace(/\{([^{}]*)\}/g, (_, inside: string) => `(?:${inside.split(',').join('|')})`)
    try {
      if (!new RegExp(`^${body}$`).test(name)) return false
    } catch {
      return true
    }
  }
  return true
}
