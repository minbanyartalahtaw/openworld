import { chmodSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, test } from 'vitest'
import { tidy, toolsIn } from './terminal'

const root = mkdtempSync(join(tmpdir(), 'ow-terminal-'))
afterEach(() => { rmSync(root, { recursive: true, force: true }) })

test('the empty files of the closed space go away, and the files of the agent stay', () => {
  mkdirSync(join(root, '.claude', '.cc-writes'), { recursive: true })
  for (const name of ['.bashrc', '.claude/settings.json', '.vscode']) {
    writeFileSync(join(root, name), '')
    chmodSync(join(root, name), 0o444)
  }
  writeFileSync(join(root, '.gitconfig'), '')
  writeFileSync(join(root, '.profile'), 'mine')
  mkdirSync(join(root, '.idea'))
  writeFileSync(join(root, '.idea', 'a.xml'), 'x')
  tidy(root)
  expect(readdirSync(root).sort()).toEqual(['.gitconfig', '.idea', '.profile'])
})

test('a closed space gets the tools of the user, not the rest of the home folder', () => {
  mkdirSync(join(root, '.nvm', 'v1', 'bin'), { recursive: true })
  mkdirSync(join(root, '.nvm', 'v1', 'lib', 'node_modules'), { recursive: true })
  mkdirSync(join(root, 'secret', 'bin'), { recursive: true })
  mkdirSync(join(root, '.cargo', 'bin'), { recursive: true })
  expect(toolsIn(`/usr/bin:${root}/.nvm/v1/bin:${root}/secret/bin`, root)).toEqual([join(root, '.nvm', 'v1'), join(root, '.cargo', 'bin')])
})
