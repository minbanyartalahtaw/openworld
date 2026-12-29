import { expect, test } from 'vitest'
import { fileName, netOf, netOfName, webPage } from './address'

test.each([
  ['example.com', 'https://example.com/'], ['http://example.com/a?b=1', 'http://example.com/a?b=1'], ['localhost:3000', 'http://localhost:3000/'], ['127.0.0.1:80/x', 'http://127.0.0.1/x']
])('%s is a web page', (text, url) => expect(webPage(text)).toBe(url))

test.each(['file:///etc/passwd', 'javascript:alert(1)', 'data:text/html,hi', 'chrome://settings', 'about:config', 'ftp://example.com', 'https://me:pw@example.com', 'view-source:https://example.com', '', 'two\nlines'])('%s is never opened', (text) => {
  expect(webPage(text)).toBeNull()
  expect(webPage(text, true)).toBeNull()
})

test('words are searched only for the user', () => {
  expect(webPage('best roses')).toBeNull()
  expect(webPage('best roses', true)).toBe('https://duckduckgo.com/?q=best%20roses')
})

test.each(['192.168.1.1', '10.0.0.4', '172.16.3.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '[fe80::1]', '[fd00::1]', '[::ffff:192.168.1.1]', 'router', 'nas.local', 'printer.lan', 'fritz.box'])('%s is not public', (host) => {
  expect(netOfName(host)).not.toBe('public')
  expect(netOfName(host)).not.toBeNull()
})
test.each(['localhost', 'a.localhost', '127.0.0.1', '127.9.9.9', '[::1]'])('%s is this computer', (host) => expect(netOfName(host)).toBe('self'))
test('other addresses are public, and other names have to be looked up', () => {
  expect(netOf('93.184.216.34')).toBe('public')
  expect(netOfName('[2606:4700::1111]')).toBe('public')
  expect(netOfName('example.com')).toBeNull()
})
test.each(['http://2130706433/', 'http://0x7f.1/', 'http://127.1/'])('%s is this computer in disguise', (url) => expect(netOfName(new URL(webPage(url)!).hostname)).toBe('self'))

test('a file name stays in its folder', () => {
  for (const name of ['../../x.txt', '/etc/passwd', '..', '.bashrc', 'con.txt', 'a\u202egpj.exe']) expect(fileName(name)).not.toMatch(/^\.|[/\\\u202e]|^con\./)
  expect(fileName('plan.txt')).toBe('plan.txt')
})
