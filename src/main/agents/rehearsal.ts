import { setTimeout as pause } from 'node:timers/promises'
import { FakeProvider } from './fake'
import type { AgentProvider, Background, RunAct, Step } from './provider'

const sample = `## A plan for the garden

Here is **the plan**, with *a few* notes and \`one word of code\`. See https://example.com/roses for more.

| Plant | Water | Sun |
| :--- | :---: | ---: |
| Roses | **Daily** | 6 hours |
| Tulips | Weekly | 4 hours |

1. Dig the beds
   - next to the fence
   - next to the well
2. Plant the roses

- [x] Buy seeds
- [ ] Water them

\`\`\`python
# Count the plants
def plants(rows: int) -> int:
    return rows * 12

print("Plants:", plants(4))
\`\`\`

> Water in the evening, not at noon.

---

That is ~~all~~ almost all.`

const seconds = (least: number, most: number): number => (least + Math.random() * (most - least)) * 1000

/**
 * Plays an AI service, to try out and measure the town without sending anything. An agent works for a few
 * seconds; when a message says “ask Bo and Cy”, it asks them and puts their answers together.
 * “step `open_page {"address":"example.com"}`” uses a tool of its own.
 * The word “formatting” brings an answer with a table, lists and code.
 */
export function rehearsal(): AgentProvider {
  let n = 0
  const fake: FakeProvider = new FakeProvider(async function* (turn): AsyncGenerator<Step> {
    const id = turn.session ?? `s${++n}`
    if (turn.keep) {
      fake.sessions.add(id)
      yield { type: 'session', id }
    }
    await pause(seconds(1, 3), undefined, { signal: turn.signal })
    const tool = turn.tools.find((one) => one.name === 'message_agent')
    const answers = [...turn.prompt.matchAll(/<reply from="([^"]+)"/g)].map((found) => found[1])
    // Only what it is told now counts, not what was said before in a channel.
    const now = /<request[^]*<\/request>/.exec(turn.prompt)?.[0] ?? turn.prompt.split('\n\n').at(-1)!
    const line = answers.length ? null : /\brun `([^`]+)`/i.exec(now)?.[1]
    if (line) {
      const act: RunAct = { kind: 'run', id: `c${++n}`, command: line, cwd: turn.folder, background: /\b(?:dev|serve)\b/.test(line) }
      const verdict = turn.check(act)
      const may = verdict.go === 'yes' || (verdict.go === 'ask' && await turn.ask(act))
      if (may) {
        turn.started(act)
        await pause(seconds(3, 5), undefined, { signal: turn.signal })
        const job: Background = { id: act.id, command: line, stop: () => Promise.resolve(turn.background?.([])) }
        turn.done(act, true, { text: Array.from({ length: 12 }, (_, i) => `Practice output, line ${i + 1}`).join('\n'), code: act.background ? null : 0, background: act.background ? act.id : null })
        if (act.background) turn.background?.([job])
      }
      const said = may ? 'It ran without a problem.' : verdict.go === 'no' ? verdict.why : 'You said no, so I did not run it.'
      yield { type: 'text', text: said }
      yield { type: 'cost', usd: 0.002, total: turn.spent + 0.002, read: 900, cached: 4000, written: 60 }
      return
    }
    const steps = answers.length ? [] : [...now.matchAll(/\bstep `(\w+) (\{[^`]*\})`/g)]
    if (steps.length) {
      for (const [, name, input] of steps) {
        const found = turn.tools.find((one) => one.name === name)
        const { text } = found ? await found.call(JSON.parse(input) as Record<string, unknown>) : { text: `I have no ${name}.` }
        yield { type: 'text', text: `\n\n${text}` }
      }
      yield { type: 'cost', usd: 0.002, total: turn.spent + 0.002, read: 900, cached: 4000, written: 60 }
      return
    }
    const names = answers.length ? [] : /\bask ([^.!?\n<]+)/i.exec(now)?.[1].split(/,| and /).map((name) => name.trim()).filter(Boolean) ?? []
    const sent: string[] = []
    if (tool) for (const to of names) if ((await tool.call({ to, text: `Please help me with this, ${to}.` })).ok) sent.push(to)
    const text = answers.length ? `This is what ${answers.join(' and ')} told me. Put together, it is a good plan for the whole town.` : sent.length ? `I asked ${sent.join(' and ')}.` : /\bformatting\b/i.test(now) ? sample : 'Here is my part: plant the roses next to the fence, and water them in the evening.'
    for (const word of text.split(/(?<= )/)) {
      yield { type: 'text', text: word }
      await pause(60, undefined, { signal: turn.signal })
    }
    await pause(seconds(0.5, 2), undefined, { signal: turn.signal })
    yield { type: 'cost', usd: 0.002, total: turn.spent + 0.002, read: 900, cached: 4000, written: 60 }
    yield { type: 'fill', fill: { used: Math.min(99_000, 5000 + 1500 * fake.turns.length), size: 100_000 } }
  }, 'claude')
  return fake
}
