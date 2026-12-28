import type { SkillRef } from '../../../shared/ipc'
import { type Memory, type Owner, type Skill, type SkillText, limits } from '../../../shared/town'
import { api } from './store'
import { type Undo, profileOf, putNote, residents } from './town'

/** What agents remember and what they know how to do, for every view. */

const shelfOf = (agent: string) => {
  const resident = residents.find((r) => r.id === agent)
  return resident ? profileOf(resident).memory : []
}
/** An agent changed its memories itself. */
export const hearMemories = async (agent: string) => {
  const now = await api().memory.list({ agent })
  const list = shelfOf(agent)
  list.splice(0, list.length, ...now)
}

/** What a save came to: refused with a reason, or saved, maybe as searchable although you wanted it essential. */
export interface Kept { problem: string | null; moved: boolean }
export const saveMemory = async (agent: string, id: string | null, text: string, essential: boolean): Promise<Kept> => {
  const result = await (id ? api().memory.update({ agent, id, text, essential }) : api().memory.save({ agent, text, essential }))
  if ('problem' in result) return { problem: result.problem, moved: false }
  putNote(shelfOf(agent), result)
  return { problem: null, moved: essential && !result.essential }
}
export const forgetMemory = async (agent: string, id: string): Promise<Undo> => {
  await api().memory.forget({ agent, id })
  const list = shelfOf(agent)
  list.splice(list.findIndex((one) => one.id === id), 1)
  return async () => {
    putNote(shelfOf(agent), await api().memory.restore({ agent, id }))
    return 1
  }
}

const bytes = (text: string) => new TextEncoder().encode(text).length
/** How much room the essential memories take, as in “2.1 of 4 KB”. */
export const budgetLine = (list: Memory[]) => {
  const used = list.reduce((sum, one) => (one.essential ? sum + bytes(one.text) : sum), 0)
  const size = (n: number) => (n > 0 && n < 103 ? '0.1' : String(Math.round((n / 1024) * 10) / 10))
  return `${size(used)} of ${size(limits.essential)} KB`
}

export const readSkills = (owner: Owner): Promise<Skill[]> => api().skills.list({ owner })
export const readSkill = (ref: SkillRef): Promise<SkillText> => api().skills.read(ref)
export const saveSkill = (place: Owner, id: string | null, skill: SkillText) => api().skills.save({ place, id, ...skill })
/** False when the agent has as many skills on as it may have. */
export const toggleSkill = (owner: Owner, { place, id }: SkillRef, on: boolean) => api().skills.toggle({ owner, place, id, on })
export const copySkill = (place: Owner) => api().skills.copy({ place })
export const lookInside = (ref: SkillRef) => api().skills.inspect(ref)
export const dropSkill = async (ref: SkillRef): Promise<Undo> => {
  await api().skills.remove(ref)
  return async () => {
    await api().skills.restore(ref)
    return 1
  }
}
