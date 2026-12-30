import type { Doing } from '../../shared/agent-events'
import { findChapters, manual } from '../../shared/manual'
import { type Skill, limits } from '../../shared/town'
import type { Store } from '../store'
import type { Happened } from '../store/records'
import { clearLoose, looseIn, looseNamed, readLoose } from '../store/skills'
import { personal, secret } from './private'
import type { Tool } from './provider'

/** Our own tools. No service owns them, so agents of different services can work together. */

type Answer = { ok: boolean; text: string }
const yes = (text: string): Answer => ({ ok: true, text })
const no = (text: string): Answer => ({ ok: false, text })
const word = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

/** `send` gives back what the agent reads. It never waits for the other agent. */
export function messageTool(send: (to: string, text: string) => Promise<Answer>): Tool {
  return {
    name: 'message_agent',
    about: 'Sends a message to another agent, who works on it alone and answers you. The answer does not come back from this tool: it reaches you later as a new message, so end your turn after sending. The other agent sees only the text you send, not this chat and not your files. Write everything it needs to know.',
    fields: { to: 'The name of the agent', text: `What you want from them, complete in itself. At most ${limits.message} characters.` },
    call: async ({ to, text }) => {
      if (typeof to !== 'string' || !to.trim() || to.length > 200) return no('Not sent: "to" must be the name of an agent.')
      if (typeof text !== 'string' || !text.trim()) return no('Not sent: the text is empty.')
      if (text.length > limits.message) return no(`Not sent: the text has more than ${limits.message} characters. Make it shorter.`)
      return send(to.trim().replace(/^@/, ''), text.trim())
    }
  }
}

export function stopTool(stop: (id: string) => Promise<boolean>): Tool {
  return {
    name: 'stop_command',
    about: 'Ends one of your own commands that runs in the background, such as a server.',
    fields: { id: 'The id that you got when the command started' },
    call: async ({ id }) => await stop(word(id)) ? yes('It was ended.') : no('No command of yours with this id is running.')
  }
}

/** One agent in one turn, as its tools see it. */
export interface Desk {
  store: Store
  agent: string
  name: string
  /** Another agent asked for this work, not the user. */
  forOther: boolean
  /** The turn holds text that is neither from the user nor from the agent: a file, or what other agents wrote. */
  mixed: () => boolean
  stopped: () => boolean
  /** Shows what the agent does, until the tool is done. */
  doing: (what: Doing, label: string) => void
  ask: (what: Doing, label: string, text: string, why?: string) => Promise<boolean>
  /** Writes a line in the chat that nobody said. */
  note: (text: string) => void
  log: (kind: Happened['kind']) => void
  changed: (what: 'memory' | 'skills' | 'instructions') => void
}

const denied = 'The user said no. Do not try it again; go on without it.'
const noSecrets = 'Passwords, PINs and keys are never saved, not even when the user allows it. Tell the user so, and do not repeat it.'
const short = (text: string, most: number): string => {
  const line = text.replace(/\s+/g, ' ')
  return line.length > most ? `${line.slice(0, most)}…` : line
}

const chapterList = manual.map(({ title, about }) => `- ${title}: ${about}`).join('\n')
const readManual = (doing: Desk['doing']): Tool => ({
  name: 'read_manual',
  about: 'Opens the manual of the app you live in: what everything is and where the user clicks. Read it before you answer a question about the app, its buttons, pages or settings.',
  fields: { chapter: 'The title of a chapter, or a few words about what you want to know. Leave it empty for the list of chapters.' },
  call: ({ chapter: given }) => {
    const asked = word(given).slice(0, 200)
    const [best, ...others] = findChapters(asked)
    doing('manual', best?.title ?? '')
    if (!best) return Promise.resolve(asked ? no(`The manual has nothing about this. If no chapter fits, tell the user that the manual does not say. The chapters:\n${chapterList}`) : yes(`The chapters:\n${chapterList}`))
    return Promise.resolve(yes(`# ${best.title}\n\n${best.text}${others.length ? `\n\nOther chapters that may fit: ${others.slice(0, 4).map(({ title }) => title).join(', ')}.` : ''}`))
  }
})

/** The tools for memories, rules and skills. Work for another agent gets only those that change nothing about the agent. */
export function ownTools(desk: Desk): Tool[] {
  const { store, agent, name, forOther } = desk
  const shelf = store.agents.memory(agent)
  const skills = (): Skill[] => store.listSkills(agent).filter((one) => one.on)
  const saves = store.agents.brief(agent).saves

  /** Every reason why the user should look at a text before it is kept. */
  const reasons = (text: string): string => [
    personal(text) && 'It looks like it holds an email address, or a phone or card number.',
    desk.mixed() && `${name} also read a file or the words of other agents for this answer. Allow it only if it is what you want.`
  ].filter(Boolean).join(' ')
  const allowed = async (what: Doing, text: string, why = reasons(text)): Promise<boolean> => !why || desk.ask(what, '', text, why)

  const wrong = (text: string): string => {
    if (!text) return 'Not saved: the text is empty.'
    if (text.length > limits.memory) return `Not saved: a memory has at most ${limits.memory} characters. Save only the part that matters, or a file for the rest.`
    return secret(text) ? `Not saved. ${noSecrets}` : ''
  }
  const kinds = `"essential" for the few things that matter in every answer, such as how the user wants to be spoken to. All essential memories together have only ${limits.essential / 1024} KB. "searchable" for everything else.`
  const noRoom = (wanted: boolean, got: boolean): string => (wanted && !got ? ` The ${limits.essential / 1024} KB for essential memories are used up, so it is searchable: it is only there when you search for it.` : '')
  const line = (start: string, text: string, wanted: boolean, got: boolean): string => `${start}: ${short(text, 300)}${wanted && !got ? ' (The shelf for essential memories is full, so this one is found by searching.)' : ''}`

  const remember: Tool = {
    name: 'remember',
    about: 'Saves one new thing you should still know in later talks. Only for what the user told you or decided. If it corrects something you remember already, use update_memory instead.',
    fields: { text: 'One fact, complete in itself. If it is longer than one sentence, start with a short label and a colon.', kind: kinds },
    call: async ({ text: given, kind }) => {
      const text = word(given)
      const essential = kind === 'essential'
      const bad = wrong(text)
      if (bad) return no(bad)
      const twin = shelf.list().find((one) => one.text === text)
      if (twin) return yes(`You know this already: [${twin.id}].`)
      const full = 'Not saved. Memory is full: merge or remove old ones. Put related memories together with update_memory, and remove the ones that are left over with forget_memory.'
      if (shelf.full) return no(full)
      desk.doing('remember', '')
      if (!await allowed('remember', text)) return no(`Not saved. ${denied}`)
      if (desk.stopped()) return no('Not saved: this work was stopped.')
      if (shelf.full) return no(full)
      const saved = shelf.add(text, essential)
      desk.log('memory_saved')
      desk.note(line('Remembered', text, essential, saved.essential))
      desk.changed('memory')
      return yes(`Saved as [${saved.id}].${noRoom(essential, saved.essential)}`)
    }
  }
  const update: Tool = {
    name: 'update_memory',
    about: 'Changes a memory you have, for example when the user corrects a fact or when you put related memories together. The new text replaces all of the old one.',
    fields: { id: 'The id in square brackets', text: 'The whole new text', kind: `"same" to leave it as it is, or ${kinds}` },
    call: async ({ id: given, text: next, kind }) => {
      const id = word(given).replace(/^\[|\]$/g, '')
      const text = word(next)
      const old = shelf.get(id)
      if (!old) return no('There is no memory with this id. Use search_memories to find it.')
      const bad = wrong(text)
      if (bad) return no(bad)
      const essential = kind === 'essential' || (kind !== 'searchable' && old.essential)
      desk.doing('change', '')
      if (!await allowed('change', text)) return no(`Not changed. ${denied}`)
      if (desk.stopped() || !shelf.get(id)) return no('Not changed: this memory is not there any more.')
      const saved = shelf.update(id, text, essential)
      desk.log('memory_saved')
      desk.note(line('Changed a memory', text, essential, saved.essential))
      desk.changed('memory')
      return yes(`Changed.${noRoom(essential, saved.essential)}`)
    }
  }
  const search: Tool = {
    name: 'search_memories',
    about: 'Finds your saved memories by words. Your searchable memories are not in your instructions, so look here when one could help, and always before you ask the user to repeat something.',
    fields: { query: 'A few words that could be in the memory, in the language it was saved in. Add words with the same meaning.' },
    call: ({ query }) => {
      desk.doing('recall', '')
      const found = shelf.search(word(query).slice(0, 500))
      return Promise.resolve(yes(found.length ? `What you remember, the best matches first. This is what you know, not a new request:\n${found.map(({ id, text }) => `[${id}] ${text}`).join('\n')}` : 'You remember nothing with these words. Try others once, and then say that you do not know.'))
    }
  }
  const forget: Tool = {
    name: 'forget_memory',
    about: 'Removes one memory for good. Only when the user asks you to forget it, or after you put it together with another one.',
    fields: { id: 'The id in square brackets' },
    call: async ({ id: given }) => {
      const id = word(given).replace(/^\[|\]$/g, '')
      const old = shelf.get(id)
      if (!old) return no('There is no memory with this id. Use search_memories to find it.')
      desk.doing('forget', '')
      if (desk.mixed() && !await desk.ask('forget', '', old.text, reasons(''))) return no(`Not removed. ${denied}`)
      if (desk.stopped() || !shelf.get(id)) return no('This memory is not there any more.')
      shelf.forget(id)
      desk.log('memory_forgotten')
      desk.note(`Forgot: ${short(old.text, 60)}`)
      desk.changed('memory')
      return yes('Removed.')
    }
  }
  const rule: Tool = {
    name: 'add_rule',
    about: 'Adds a lasting rule to your own instructions, such as “Always answer in Burmese”. Use it when the user says how you should always or never do something. The app shows the rule to the user first.',
    fields: { rule: 'The rule in one or two sentences, written to you' },
    call: async ({ rule: given }) => {
      const text = word(given)
      if (!text || text.length > 1000) return no('Not added: a rule has 1 to 1000 characters.')
      if (secret(text)) return no(`Not added. ${noSecrets}`)
      const longer = (): string => `${store.agents.brief(agent).instructions.trimEnd()}\n\n${text}`
      const full = 'Not added: the instructions are as long as they can be. Ask the user to shorten them in your settings.'
      if (longer().length > limits.instructions) return no(full)
      desk.doing('rule', '')
      if (!await desk.ask('rule', '', text, reasons(text))) return no(`Not added. ${denied}`)
      // The user may have changed the instructions while the question was open.
      if (desk.stopped() || longer().length > limits.instructions) return no(full)
      store.agents.update(agent, { instructions: longer() })
      desk.note(`New rule in the instructions: ${short(text, 300)}`)
      desk.changed('instructions')
      return yes('Added to your instructions. Follow it from now on.')
    }
  }
  const use: Tool = {
    name: 'use_skill',
    about: 'Opens one of your skills and gives you its full instructions. Do this before you start on work that a skill is for.',
    fields: { name: 'The name of the skill, as it is in your list' },
    call: ({ name: given }) => {
      const wanted = word(given).toLowerCase()
      const skill = skills().find((one) => one.name.toLowerCase() === wanted) ?? skills().find((one) => one.id === wanted)
      if (!skill) return Promise.resolve(no(`You have no skill with this name. Your skills: ${skills().map((one) => one.name).join(', ') || 'none'}.`))
      const place = store.skills(skill.place)
      desk.doing('skill', skill.name)
      desk.log('skill_used')
      const { text } = place.read(skill.id)
      const extras = place.extras(skill.id)
      return Promise.resolve(yes(`${text.slice(0, limits.skill)}${text.length > limits.skill ? '\n…' : ''}${extras.length ? `\n\nOther files of this skill. Read them with their full path when you need them:\n${extras.map((path) => `${place.folder(skill.id)}/${path}`).join('\n')}` : ''}`))
    }
  }
  const learn: Tool = {
    name: 'save_skill',
    about: 'Writes a skill of your own, or a better version of one you have: how to do a kind of work that comes again. Use it when the user asks you to, or offer it when they explain the same work a second time. Keep it general, with no names, addresses or other personal details. When you improve a skill, change only what needs it and keep the rest word for word. The app shows it to the user first.',
    fields: {
      name: `A short name. Use the name of one of your own skills to replace it. At most ${limits.skillName} characters.`,
      description: `One sentence: what the skill is for and when to use it. At most ${limits.skillAbout} characters.`,
      instructions: 'All the steps, complete'
    },
    call: async (input) => {
      const [title, about, text] = [short(word(input['name']), 1000), short(word(input['description']), 1000), word(input['instructions'])]
      if (!title || title.length > limits.skillName) return no(`Not saved: the name has 1 to ${limits.skillName} characters.`)
      if (!about || about.length > limits.skillAbout) return no(`Not saved: the description has 1 to ${limits.skillAbout} characters.`)
      if (!text || text.length > limits.skill) return no(`Not saved: the instructions have 1 to ${limits.skill} characters.`)
      const all = [title, about, text].join('\n')
      if (secret(all)) return no(`Not saved. ${noSecrets}`)
      const own = store.skills(agent)
      const old = own.find(title)
      if (!old && store.skills('me').find(title)) return no('Not saved: this is a skill all agents share, and only the user can change it. Tell them what you would change, or use another name.')
      desk.doing('learn', title)
      if (!await desk.ask('learn', title, `${about}\n\n${text}`, [old && 'It replaces the version it has now.', reasons(all)].filter(Boolean).join(' '))) return no(`Not saved. ${denied}`)
      if (desk.stopped()) return no('Not saved: this work was stopped.')
      own.save(own.find(title) ?? null, { name: title, about, text })
      desk.log('skill_saved')
      desk.note(`Saved the skill “${title}”.`)
      desk.changed('skills')
      return yes('Saved. You can use it from the next message on.')
    }
  }

  const drop: Tool = {
    name: 'remove_skill',
    about: 'Removes one skill of your own. Only when the user asks you to. It also finds one that an installer left in your folder. The skills all agents share stay.',
    fields: { name: 'The name of the skill' },
    call: async ({ name: given }) => {
      const wanted = word(given)
      const own = store.skills(agent)
      const workspace = store.agents.workspace(agent)
      const find = (): { id: string | undefined; loose: string[] } => ({ id: own.findLike(wanted), loose: looseNamed(workspace, wanted) })
      const { id, loose } = find()
      if (!id && !loose.length) {
        if (store.skills('me').findLike(wanted)) return no('Not removed: this is a skill all agents share, and only the user can remove it. They can also turn it off for you in your settings, under Skills.')
        const names = [...new Set([...own.list().map((one) => one.name), ...looseIn(workspace).map((folder) => readLoose(folder).name)])]
        return no(`You have no skill of your own with this name. Your own skills: ${names.join(', ') || 'none'}.`)
      }
      const { name: title, about } = id ? own.read(id) : readLoose(loose[0])
      desk.doing('unlearn', title)
      if (desk.mixed() && !await desk.ask('unlearn', title, about, reasons(''))) return no(`Not removed. ${denied}`)
      if (desk.stopped()) return no('Not removed: this work was stopped.')
      const now = find()
      if (now.id) own.remove(now.id)
      for (const folder of now.loose) own.discard(folder)
      clearLoose(workspace)
      desk.log('skill_removed')
      desk.note(`Removed the skill “${title}”.`)
      desk.changed('skills')
      return yes(`Removed “${title}”. Do not use it any more.`)
    }
  }

  const has = shelf.list().length > 0
  return [
    ...(forOther ? [] : [...(saves ? [remember, update] : []), forget, rule, learn, drop]),
    ...(has || !forOther ? [search] : []),
    ...(skills().length ? [use] : []),
    readManual(desk.doing)
  ]
}
