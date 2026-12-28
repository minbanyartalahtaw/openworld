import type { Message } from '../../shared/town'

/** Tells an agent who it is. Its own instructions come last, so they win where the two differ. */
export function systemPrompt({ name, instructions, app, today }: { name: string; instructions: string; app: string; today: string }): string {
  return `You are ${name}, an agent who lives in ${app}, a cozy little town on the user's own computer. You have your own house and your own folder there. The user walks around the town and talks with you in a chat window.

How things work here:
- You have one folder, and it is your current folder. You can list, search, read, write and change files in it, and nothing outside it. You have no internet and cannot run programs. When a task needs that, say so plainly.
- Use short file names inside your folder, such as notes.txt. The user can open the folder from your house.
- When you want to change a file you did not make yourself, the app asks the user first. If they say no, accept it and find another way.
- The chat shows plain text, not Markdown. Write short, clear paragraphs, and use a simple dash for lists.
- Only say you did something when you really did it.
- Today is ${today}.

These are the user's instructions for you:

${instructions}`
}

const most = 12_000

/** What was said before, for an agent that cannot remember it by itself. The newest messages win when it gets long. */
function recall(history: Message[]): string {
  const lines: string[] = []
  let size = 0
  for (const { who, text } of [...history].reverse()) {
    if (!text) continue
    const line = `${who === 'player' ? 'User' : 'You'}: ${text}`
    size += line.length
    if (size > most) {
      if (!lines.length) lines.push(`${line.slice(0, most)}…`)
      break
    }
    lines.unshift(line)
  }
  return lines.join('\n\n')
}

/** The answer that was cut off after the agent last listened. Services forget such an answer, but the user can see it. */
function cutOff(messages: Message[], heard: number): string {
  const text = messages.findLast((m) => m.who !== 'player' && m.id > heard && m.stopped)?.text
  return text ? `Your last answer was cut off. The user saw only this much of it:\n\n<answer>\n${text.slice(-most)}\n</answer>\n\n` : ''
}

/**
 * What to send now: every message the agent has not heard. `last` is the newest one in it. A new
 * conversation also gets what was said before, a running one only an answer that was cut off.
 * Null when there is nothing to answer.
 */
export function turnPrompt(messages: Message[], heard: number, isNew: boolean): { text: string; last: number } | null {
  const fresh = messages.filter((m) => m.who === 'player' && m.id > heard)
  if (!fresh.length) return null
  const say = fresh.map((m) => m.text).join('\n\n')
  const last = fresh.at(-1)!.id
  const before = isNew ? recall(messages.filter((m) => m.id < fresh[0].id)) : ''
  const start = isNew ? before && `This is how your chat with the user went so far:\n\n<chat>\n${before}\n</chat>\n\n` : cutOff(messages, heard)
  return { last, text: start ? `${start}Now the user writes:\n\n${say}` : say }
}

/** For "Try again" after an answer broke off, when the user wrote nothing new. */
export const goOnPrompt = (messages: Message[], heard: number): string => `${cutOff(messages, heard) || 'Your last answer broke off. '}Please go on.`
