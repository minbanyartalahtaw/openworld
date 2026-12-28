import { createHash, randomBytes } from 'node:crypto'

/** Lower-case letters and digits that are hard to mix up: no i, l, o or u. */
const letters = '0123456789abcdefghjkmnpqrstvwxyz'
const spell = (bytes: Uint8Array): string => Array.from(bytes.subarray(0, 10), (byte) => letters[byte & 31]).join('')

/** Folder names are built from ids, so nothing that breaks these patterns may ever reach a path. */
export const agentId = /^a_[0-9a-hjkmnp-tv-z]{10}$/
/** Also fits the ids Phase 2 gave to channels, because saved maps use them. */
export const channelId = /^c-[0-9a-z]{4,20}$/

export const newAgentId = (): string => `a_${spell(randomBytes(10))}`
export const newChannelId = (): string => `c-${spell(randomBytes(10))}`
/** Always the same new id for the same old one, so an import that was cut off can simply run again. */
export const agentIdFrom = (old: string): string => `a_${spell(createHash('sha256').update(old).digest())}`
