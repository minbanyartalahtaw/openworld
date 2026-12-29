import { spawn } from 'node:child_process'
import { expect, test, vi } from 'vitest'
import { endFamily, endFamilyNow, familyOf, markName } from './processes'

const here = process.platform === 'linux' ? test : test.skip
const begin = (mark: string, line: string) => {
  spawn('/bin/bash', ['-c', line], { env: { PATH: process.env['PATH'], [markName]: mark }, detached: true, stdio: 'ignore' }).unref()
  return vi.waitFor(() => expect(familyOf(mark).length).toBeGreaterThan(0))
}

here('everything a command left behind ends, also when it moved away or ignores a polite request', async () => {
  const [one, other] = [`a1.${process.pid}`, `a2.${process.pid}`]
  await Promise.all([begin(one, 'setsid sleep 60 & disown; exit 0'), begin(one, 'trap "" TERM; while true; do sleep 1; done'), begin(other, 'sleep 60')])
  await endFamily(one)
  expect(familyOf(one)).toEqual([])
  expect(familyOf(other)).toHaveLength(1)
  endFamilyNow(other)
  await vi.waitFor(() => expect(familyOf(other)).toEqual([]))
})
