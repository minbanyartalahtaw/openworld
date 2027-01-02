import { readFileSync, readdirSync } from 'node:fs'
import { expect, test } from 'vitest'
import { manual } from '../shared/manual'

test('the names of buttons in the manual are the names in the app', () => {
  const read = (folder: string): string => readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((one) => one.isFile() && one.name.endsWith('.ts') && !/^manual\.|\.test\.ts$/.test(one.name))
    .map((one) => readFileSync(`${one.parentPath}/${one.name}`, 'utf8')).join('\n')
  const app = ['src/renderer/src', 'src/shared', 'src/main'].map(read).join('\n')
  const words = new Set(['AI agents', 'Connect an AI.', 'Create an agent.', 'Talk with it.', 'Bottom right:', 'Top left:', 'Top center:', 'Top right:', 'Bottom left:', 'Top left', 'AI:', 'Rules:',
    'Files and photos:', 'The model', 'The round meters', 'Make one:', 'Who answers:', 'Files', 'Find a file:', 'Look at a file:', 'Save a copy:',
    'Skills of one agent:', 'Skills for everybody:', 'Ask the agent:', 'Watch:', 'Help:', 'Sign in:', 'Your own browsers', 'Groups', '?', '+',
    'Ask in the town or in Chats:', 'What the other agent sees:', 'Several at once:', 'See it happen:', 'The lead', 'The other members', 'Your own talk'])
  const names = manual.flatMap(({ text }) => [...text.matchAll(/\*\*(.+?)\*\*/g)].map((one) => one[1])).filter((one) => !words.has(one)).map((one) => one.replace(/:$/, ''))
  expect(names.length).toBeGreaterThan(100)
  expect([...new Set(names)].filter((name) => !app.includes(name))).toEqual([])
})
