import { expect, test } from 'vitest'
import { personal, secret } from './private'

test('passwords and keys are found, however they are written', () => {
  for (const text of [
    'The wifi password is hunter2', 'Password: correct horse battery', 'password for the router is: tulip', 'my PIN is 4821', 'PIN: 4821',
    'API key = abc123def', 'pass​word: hunter2', 'ｐａｓｓｗｏｒｄ: hunter2', 'hunter2 is my wifi password', '"blue sky" is the password',
    'Use sk-ant-api03-abcdefghijklmnop1234 for it', 'ghp_abcdefghijklmnopqrstuvwxyz0123456789', 'AKIAIOSFODNN7EXAMPLE', '-----BEGIN OPENSSH PRIVATE KEY-----',
    'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.abc', 'Bot 123456789:AAF-abcdefghijklmnopqrstuvwxyz012345', 'It is aB3dE5fG7hI9jK1lM3nO5pQ7', 'recovery code: 88-aa-12',
    'password hunter2!', 'စကားဝှက်က hunter2 ပါ', 'the access token is xyz987'
  ]) expect(secret(text), text).toBe(true)
})

test('ordinary facts are not taken for secrets', () => {
  for (const text of [
    'Likes short answers', 'The secret to good tea is patience', 'Password manager: uses Bitwarden', 'The password is stored in the keychain', 'Wants help with a password policy',
    'The password is not known to agents', 'Working on a token ring diagram', 'Key: C major for the song', 'Garden: 12 roses, planted 2026-05-01', 'https://example.com/a/aB3dE5fG7hI9jK1lM3nO5pQ7xx',
    'Project: src/renderer/world/game.ts has the town', 'The pin on the map is red', 'မြန်မာလို ဖြေပေးပါ', 'Commit 71a11ad0f3e2b4c5d6e7f8091a2b3c4d5e6f7081 fixed it'
  ]) expect(secret(text), text).toBe(false)
})

test('email addresses and phone numbers are found', () => {
  for (const text of ['Write to ann@example.com', 'ann.b+x@mail.example.co.uk is hers', 'ann at example dot com', 'ann (at) example (dot) com', 'Call +95 9 123 456 789', '09-123456789', '(555) 123-4567', '၀၉ ၁၂၃ ၄၅၆ ၇၈၉', 'Card 4111 1111 1111 1111']) expect(personal(text), text).toBe(true)
})

test('dates, prices and short numbers are not personal', () => {
  for (const text of ['Born 1990-05-12', 'From 2019 to 2024, or 2019-2024', '12.05.2026 and 13.05.2026', 'Costs 12,500,000 kyat', 'Meets at 10:30-11:45', 'Room 1204 on floor 12', 'Uses @types/node', 'Looks at the dot plot', 'Version 45.8.2 and 0.188.0']) expect(personal(text), text).toBe(false)
})
