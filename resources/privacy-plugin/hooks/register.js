/**
 * Runs inside the Claude engine. With a Claude sign-in the engine tells the model the email address of the
 * account. Agents do not need it, so only the date goes through. When anything goes wrong, nothing does.
 */
const allowed = new Set(['currentDate'])

export const register = (on) => {
  on('prompt.context', async ($, e, next) => {
    try {
      const { blocks } = await next(e)
      return { blocks: blocks.filter((block) => allowed.has(block.name)) }
    } catch {
      return { blocks: [] }
    }
  })
}
