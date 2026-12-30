import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Update } from '../../shared/update'
import { type Outcome, type Source, Updates } from './index'
import { installCommand, openAfter, replaceFile, runInstaller } from './install'

const newer = () => Promise.resolve('0.1.0-beta.2')
const file = () => Promise.resolve('/tmp/new.deb')
const fine = () => Promise.resolve<Outcome>('done')
const fails = () => Promise.reject(new Error('offline'))
const make = (source: Partial<Source> | null, install: (file: string) => Promise<Outcome> = fine) => {
  const heard: Update[] = []
  const whole = source && { check: newer, load: file, password: true, install, ...source }
  return { heard, updates: new Updates(whole, (now) => heard.push(now)) }
}

beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}) })
afterEach(() => { vi.restoreAllMocks() })

test('a copy that cannot update never looks or installs', async () => {
  const install = vi.fn(fine)
  const { updates, heard } = make(null, install)
  await updates.check()
  await updates.start()
  expect(updates.load().step).toBe('off')
  expect(heard).toEqual([])
  expect(install).not.toHaveBeenCalled()
})

test('without a newer version nothing is offered', async () => {
  const { updates } = make({ check: () => Promise.resolve(null) })
  await updates.check()
  expect(updates.load()).toMatchObject({ step: 'none', problem: '' })
})

test('a newer version is only offered, and nothing is downloaded before a click', async () => {
  const load = vi.fn(file)
  const { updates } = make({ load })
  await updates.start()
  await updates.check()
  expect(updates.load()).toMatchObject({ step: 'found', version: '0.1.0-beta.2' })
  expect(load).not.toHaveBeenCalled()
  expect(updates.isReady()).toBe(false)
})

test('a click downloads with progress, installs that file, and then a restart is ready', async () => {
  const install = vi.fn(fine)
  const { updates, heard } = make({
    load: (tell) => {
      for (const part of [0.4, 12.2, 12.9, 50, 100]) tell(part)
      return file()
    }
  }, install)
  await updates.check()
  await updates.start()
  expect(heard.map(({ step, part }) => `${step} ${part}`)).toEqual(['checking 0', 'found 0', 'loading 0', 'loading 12', 'loading 50', 'loading 100', 'installing 100', 'ready 100'])
  expect(install).toHaveBeenCalledExactlyOnceWith('/tmp/new.deb')
  expect(updates.isReady()).toBe(true)
})

test('a second click while it works starts nothing new', async () => {
  const load = vi.fn(file)
  const { updates } = make({ load })
  await updates.check()
  await Promise.all([updates.start(), updates.start()])
  await updates.start()
  expect(load).toHaveBeenCalledTimes(1)
})

test('offline says so, and a later try works', async () => {
  const check = vi.fn<Source['check']>().mockImplementationOnce(fails).mockResolvedValue('0.1.0-beta.2')
  const { updates } = make({ check })
  await updates.check()
  expect(updates.load().step).toBe('none')
  expect(updates.load().problem).toContain('internet')
  await updates.check()
  expect(updates.load()).toMatchObject({ step: 'found', problem: '' })
})

test('a failed download installs nothing and can be tried again', async () => {
  const install = vi.fn(fine)
  const load = vi.fn<Source['load']>().mockImplementationOnce(fails).mockResolvedValue('/tmp/new.deb')
  const { updates } = make({ load }, install)
  await updates.check()
  await updates.start()
  expect(updates.load().step).toBe('found')
  expect(updates.load().problem).toContain('downloaded')
  expect(install).not.toHaveBeenCalled()
  await updates.start()
  expect(updates.load()).toMatchObject({ step: 'ready', problem: '' })
})

test.each([['refused', 'password'], ['locked', 'home folder'], ['failed', 'could not be installed']] as const)('an install that was %s can be tried again', async (outcome, words) => {
  const install = vi.fn<(file: string) => Promise<Outcome>>().mockResolvedValueOnce(outcome).mockResolvedValue('done')
  const { updates } = make({}, install)
  await updates.check()
  await updates.start()
  expect(updates.load().step).toBe('found')
  expect(updates.load().problem).toContain(words)
  await updates.start()
  expect(updates.isReady()).toBe(true)
})

test('the installer gets the file as one word, also with a space in it', () => {
  for (const type of ['deb', 'rpm'] as const) {
    const [program, args] = installCommand(type, `/home/a b/new.${type}`, () => true)
    expect(program).toBe('pkexec')
    expect(args.at(-1)).toBe(`/home/a b/new.${type}`)
  }
})

const here = process.platform === 'linux' ? test : test.skip
here('how the installer ends decides what the user reads', async () => {
  const ends = (code: number) => runInstaller(['/bin/sh', ['-c', `exit ${code}`]])
  expect(await Promise.all([0, 126, 127, 100].map(ends))).toEqual(['done', 'refused', 'failed', 'failed'])
  await expect(runInstaller(['/no/such/program', []])).rejects.toThrow()
})

test('an .rpm goes to the installer this system has', () => {
  const uses = (...there: string[]) => installCommand('rpm', '/tmp/new.rpm', (path) => there.includes(String(path)))[1][1]
  expect(uses('/usr/bin/dnf', '/usr/bin/yum')).toBe('/usr/bin/dnf')
  expect(uses('/usr/bin/zypper', '/usr/bin/dnf')).toBe('/usr/bin/zypper')
  expect(() => uses()).toThrow('no known installer')
})

test('only packages say that a password is needed', () => {
  expect(make({}).updates.load().password).toBe(true)
  expect(make({ password: false }).updates.load().password).toBe(false)
})

here('an AppImage is replaced in its place, also through a link, and nothing else is left', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'open-world-update-'))
  try {
    const [apps, old, link, fresh] = ['apps', 'apps/town.AppImage', 'link', 'fresh'].map((name) => join(folder, name))
    mkdirSync(apps)
    writeFileSync(old, 'old', { mode: 0o755 })
    writeFileSync(fresh, 'new', { mode: 0o600 })
    symlinkSync(old, link)
    expect(await replaceFile(fresh, link)).toBe('done')
    expect(readFileSync(old, 'utf8')).toBe('new')
    expect(statSync(old).mode & 0o777).toBe(0o755)
    expect(readdirSync(apps)).toEqual(['town.AppImage'])
    await expect(replaceFile(join(folder, 'nothing'), old)).rejects.toThrow()
    expect(readFileSync(old, 'utf8')).toBe('new')
    expect(readdirSync(apps)).toEqual(['town.AppImage'])
  } finally {
    rmSync(folder, { recursive: true })
  }
})

here('the new AppImage opens only after the old one is gone, with the same words behind it', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'open-world-update-'))
  const old = spawn('/bin/sleep', ['30'])
  try {
    const [next, said] = ['new one', 'said'].map((name) => join(folder, name))
    writeFileSync(next, `#!/bin/sh\nprintf '%s|' "$@" > said.part && mv said.part said\n`, { mode: 0o755 })
    openAfter(old.pid ?? 0, next, ['--a b', '$HOME'])
    await new Promise((resolve) => setTimeout(resolve, 500))
    expect(existsSync(said)).toBe(false)
    old.kill()
    await vi.waitFor(() => expect(readFileSync(said, 'utf8')).toBe('--a b|$HOME|'), 5000)
  } finally {
    old.kill()
    rmSync(folder, { recursive: true })
  }
})
