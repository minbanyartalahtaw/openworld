import { limits } from '../../shared/town'
import type { Tool } from './provider'

/** Our own tools. No service owns them, so agents of different services can work together. */

/** `send` gives back what the agent reads. It never waits for the other agent. */
export function messageTool(send: (to: string, text: string) => Promise<{ ok: boolean; text: string }>): Tool {
  return {
    name: 'message_agent',
    about: 'Sends a message to another agent, who works on it alone and answers you. The answer does not come back from this tool: it reaches you later as a new message, so end your turn after sending. The other agent sees only the text you send, not this chat and not your files. Write everything it needs to know.',
    fields: { to: 'The name of the agent', text: `What you want from them, complete in itself. At most ${limits.message} characters.` },
    call: async ({ to, text }) => {
      if (typeof to !== 'string' || !to.trim() || to.length > 200) return { ok: false, text: 'Not sent: "to" must be the name of an agent.' }
      if (typeof text !== 'string' || !text.trim()) return { ok: false, text: 'Not sent: the text is empty.' }
      if (text.length > limits.message) return { ok: false, text: `Not sent: the text has more than ${limits.message} characters. Make it shorter.` }
      return send(to.trim().replace(/^@/, ''), text.trim())
    }
  }
}
