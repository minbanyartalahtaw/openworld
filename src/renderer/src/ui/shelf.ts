import type { SkillRef } from '../../../shared/ipc'
import { type Owner, type Skill, limits } from '../../../shared/town'
import { type Kept, budgetLine, copySkill, dropSkill, forgetMemory, lookInside, readSkill, readSkills, saveMemory, saveSkill, toggleSkill } from '../state/shelf'
import { type Resident, dropNote, mine, profileOf, residents, saveNote } from '../state/town'
import { button, count, face, none, pic, safe } from './html'
import type { Shell } from './shell'

/** What these pages need from the window around them. */
type Around = Omit<Shell, 'game'>

/** The bookshelf and the star board of an agent, the skills all agents share, and your notes. */
export const makeShelf = ({ panel, state, open, tell, ask, attempt }: Around) => {
  let word = ''
  /** The skills on the open page, and whose page it is. */
  let skills: Skill[] = []
  let owner: Owner = 'me'
  const agentOf = (id: string): Resident => residents.find((r) => r.id === id)!
  const kind = (essential: boolean) => (essential ? 'Essential' : 'Searchable')
  const x = (text: string, attrs: string) => `<button class="btn stop x" aria-label="${text}" ${attrs}>✕</button>`

  // ---- Memories ----

  const memoryRows = (agent: Resident) => {
    const list = profileOf(agent).memory
    const some = [...list].reverse().filter((m) => m.text.toLowerCase().includes(word.trim().toLowerCase()))
    return some.map((m) => `<li><span class="long">${safe(m.text)}</span><span class="pair"><button class="chip ${m.essential ? 'make' : 'later'} flip" title="${m.essential ? 'Goes with every message. Press to make it searchable.' : 'Is found by searching. Press to make it essential.'}" data-mem="flip" data-id="${safe(m.id)}">${kind(m.essential)}</button>${button('Edit', 'info', `data-mem="edit" data-id="${safe(m.id)}"`)}${x('Forget this', `data-mem="drop" data-id="${safe(m.id)}"`)}</span></li>`).join('')
      || none(list.length ? 'No memory with these words.' : 'Nothing saved yet. Tell this agent something about you, or write it here.')
  }
  const sum = (agent: Resident) => {
    const list = profileOf(agent).memory
    return `<b class="chip later">${list.length} of ${limits.memories} memories</b><b class="chip make">Essential: ${budgetLine(list)}</b>`
  }
  const memory = (agent: Resident) => {
    word = ''
    owner = agent.id
    const list = profileOf(agent).memory
    const who = safe(agent.name)
    open(`memory ${agent.id}`, `${who}: memories`, pic('book'), `<p class="sum">${sum(agent)}</p><p>Essential memories go with every message. The others are found when ${who} searches for them.</p>
      ${list.length > 4 ? '<input class="field gap" id="search" aria-label="Search memories" placeholder="Search memories">' : ''}<ul class="notes gap">${memoryRows(agent)}</ul>
      <div class="ask foot">${button('Add a memory', 'go', `data-mem="add" ${list.length >= limits.memories ? 'disabled' : ''}`)}</div>`)
  }
  const searchMemory = (text: string) => {
    word = text
    panel.querySelector('.notes')!.innerHTML = memoryRows(agentOf(owner))
  }
  /** The agent changed something itself while you look. A page where you type stays as it is. */
  const heard = (id: string) => {
    if (owner !== id) return
    if (state.showing === `skills ${id}`) return void skillPage(id)
    if (state.showing !== `memory ${id}`) return
    panel.querySelector('.sum')!.innerHTML = sum(agentOf(id))
    panel.querySelector('.notes')!.innerHTML = memoryRows(agentOf(id))
  }
  const writeMemory = (agent: Resident, id: string) => {
    const old = profileOf(agent).memory.find((m) => m.id === id)
    open('write', old ? 'Edit memory' : 'New memory', face(agent), `<form class="stack" data-form="memory" data-id="${safe(old?.id ?? '')}"><label for="text">What should ${safe(agent.name)} remember?</label>
      <textarea class="field" id="text" maxlength="${old ? limits.note : limits.memory}" rows="5" placeholder="Garden: roses at the fence, tulips next to the door">${safe(old?.text ?? '')}</textarea>
      <label class="check"><input type="checkbox" id="essential" ${old?.essential ? 'checked' : ''}><span>Essential: goes with every message</span></label><p class="wrong" id="wrong" hidden></p>
      <div class="ask foot">${button('Cancel', 'plain', 'type="button" data-back')}${button('Save', 'go')}</div></form>`, 'Passwords and keys are never saved here, because agents send what they remember to the AI provider.')
    panel.querySelector('textarea')!.focus()
  }
  const kept = (agent: Resident, { problem, moved }: Kept) => {
    const wrong = panel.querySelector<HTMLElement>('#wrong')
    if (problem) {
      if (!wrong) return tell(problem)
      wrong.textContent = problem
      wrong.hidden = false
      return
    }
    memory(agent)
    if (moved) tell('The 4 KB for essential memories are full, so this one is searchable.')
  }

  // ---- Skills ----

  const refOf = ({ place, id }: DOMStringMap): SkillRef => ({ place: place!, id: id! })
  const named = (s: Skill) => `data-place="${s.place}" data-id="${safe(s.id)}"`
  const skillRow = (s: Skill) => `<li><div><b>${safe(s.name)}</b><span>${safe(s.about) || 'No description.'}</span></div><span class="pair">${s.place === owner ? `${button('Edit', 'info', `data-skill="edit" ${named(s)}`)}${x(`Remove ${safe(s.name)}`, `data-skill="drop" ${named(s)}`)}` : button('Read', 'info', `data-skill="read" ${named(s)}`)}<button class="switch" role="switch" aria-checked="${s.on}" aria-label="${safe(s.name)}" data-skill="flip" ${named(s)}></button></span></li>`
  const skillPage = (whose: Owner) => attempt(() => readSkills(whose), (list) => {
    owner = whose
    skills = list
    const agent = whose === 'me' ? null : agentOf(whose)
    const [own, common] = [list.filter((s) => s.place === whose), list.filter((s) => s.place !== whose)]
    const rows = (some: Skill[], empty: string) => `<ul class="notes skills">${some.map(skillRow).join('') || none(empty)}</ul>`
    open(`skills ${whose}`, agent ? `${safe(agent.name)}: skills` : 'Shared skills', pic('star'), `<p>${agent ? `A skill tells ${safe(agent.name)} how to do a kind of work. It opens one only when the work needs it.` : 'Every agent can use these. You can turn one off for a single agent on the skills page of that agent.'}</p>
      ${agent ? `<h3>Only for ${safe(agent.name)}</h3>` : '<div class="gap"></div>'}${rows(own, 'No skills yet. Write the first one.')}${agent ? `<h3>Shared with everybody</h3>${rows(common, 'None are on.')}<p class="gap">${button('Change shared skills', 'info', 'data-skill="shared"')}</p><p class="note">${count(list.filter((s) => s.on).length, 'skill is on', 'skills are on')}. An agent can have ${limits.skillsOn}.</p>` : ''}
      <div class="ask foot">${button('Copy a folder in', 'info', 'data-skill="copy"')}${button('Write a skill', 'go', 'data-skill="new"')}</div>`)
  })
  const writeSkill = (ref: SkillRef | null) => attempt(() => (ref ? readSkill(ref) : Promise.resolve({ name: '', about: '', text: '' })), (old) => {
    open('write', ref ? 'Edit skill' : 'New skill', pic('star'), `<form class="stack" data-form="skill" data-id="${safe(ref?.id ?? '')}"><label for="sname">Name</label><input class="field" id="sname" maxlength="${limits.skillName}" required value="${safe(old.name)}" placeholder="Weekly plan">
      <label for="sabout">When should it be used?</label><input class="field" id="sabout" maxlength="${limits.skillAbout}" required value="${safe(old.about)}" placeholder="Making a plan for the week">
      <label for="stext">What to do</label><textarea class="field" id="stext" maxlength="${limits.skill}" rows="9" required placeholder="1. Ask which days are free.&#10;2. Put the hard things in the morning.">${safe(old.text)}</textarea>
      <div class="ask foot">${button('Cancel', 'plain', 'type="button" data-back')}${button('Save', 'go')}</div></form>`, 'Agents always see the name and when to use it. They read the rest only when they use the skill.')
    if (!ref) panel.querySelector('input')!.focus()
  })
  const size = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`)
  /** What is in a skill, with everything that needs care first. `fresh` is one that was just copied in. */
  const inside = (ref: SkillRef, why: 'read' | 'turn on' | 'copied') => attempt(() => Promise.all([readSkill(ref), lookInside(ref)]), ([{ name, about, text }, { files, count: many, size: big, warnings }]) => {
    const place = `data-place="${ref.place}" data-id="${safe(ref.id)}"`
    open('inside', safe(name), pic(warnings.length ? 'alert' : 'star'), `${why === 'copied' ? '<p>The skill was copied. It is off until you turn it on.</p>' : ''}
      ${warnings.length ? `<div class="care"><b>Look at this first</b><ul>${warnings.map((w) => `<li>${safe(w)}</li>`).join('')}</ul></div>` : why === 'read' ? '' : '<p class="gap">Nothing in it runs programs or downloads anything.</p>'}
      <h3>When it is used</h3><p>${safe(about) || 'It does not say.'}</p><h3>What it says</h3><div class="brief" tabindex="0">${safe(text) || 'Nothing.'}</div>
      <h3>${count(many, 'file', 'files')}, ${size(big)}</h3><p>${files.map(safe).join(', ')}${many > files.length ? ' and more' : ''}</p>
      ${why === 'read' ? '' : `<div class="ask foot">${button('Leave it off', 'plain', 'data-skill="back"')}${button(warnings.length ? 'Turn it on anyway' : 'Turn it on', warnings.length ? 'main' : 'go', `data-skill="on" ${place}`)}</div>`}`, '')
  })
  const turn = (ref: SkillRef, on: boolean) => attempt(() => toggleSkill(owner, ref, on), (done) => {
    skillPage(owner)
    if (!done) tell(`${limits.skillsOn} skills are on already. Turn another one off first.`)
  })
  /** Before a skill is turned on, you see what is in it that needs care. */
  const flip = (ref: SkillRef) => {
    const skill = skills.find((s) => s.place === ref.place && s.id === ref.id)
    if (!skill) return
    if (skill.on) return turn(ref, false)
    // `attempt` does one thing at a time, so what comes next waits until this one is over.
    attempt(() => lookInside(ref), ({ warnings }) => (warnings.length ? inside(ref, 'turn on') : turn(ref, true)))
  }
  const remove = (ref: SkillRef) => {
    const skill = skills.find((s) => s.place === ref.place && s.id === ref.id)
    const trail = [...state.trail]
    ask(`Remove ${safe(skill?.name ?? 'this skill')}?`, `<p>${ref.place === 'me' ? 'No agent can use it any more.' : 'This agent cannot use it any more.'} Its folder is kept for 30 days.</p>`, 'Remove', () => attempt(() => dropSkill(ref), (undo) => {
      state.trail = trail
      skillPage(owner)
      tell('Removed.', undo)
    }))
  }
  const copy = () => attempt(() => copySkill(owner), (result) => {
    if (!result) return
    if ('problem' in result) return tell(result.problem)
    inside(result, 'copied')
  })

  // ---- Your notes ----

  const notes = () => open('notes', 'Notes', pic('page'), `<p>Your own private notes. No agent can read them. Files your agents make are in the Library.</p><ul class="notes gap">${mine.notes.map((n) => `<li><span class="long">${safe(n.text)}</span><span class="pair">${button('Edit', 'info', `data-note="edit" data-id="${safe(n.id)}"`)}${x('Remove this note', `data-note="drop" data-id="${safe(n.id)}"`)}</span></li>`).join('') || none('No notes yet. Write your first one below.')}</ul>
    <form class="stack" data-form="note" data-id=""><label for="text">New note</label><textarea class="field" id="text" maxlength="${limits.note}" rows="4" placeholder="Something to keep"></textarea><div class="ask foot">${button('Open the Library', 'info', 'type="button" data-open="library"')}${button('Save note', 'go')}</div></form>`)
  const writeNote = (id: string) => {
    open('write', 'Edit note', pic('page'), `<form class="stack" data-form="note" data-id="${safe(id)}"><label for="text">Your note</label><textarea class="field" id="text" maxlength="${limits.note}" rows="10">${safe(mine.notes.find((n) => n.id === id)?.text ?? '')}</textarea><div class="ask foot">${button('Cancel', 'plain', 'type="button" data-back')}${button('Save', 'go')}</div></form>`)
    panel.querySelector('textarea')!.focus()
  }

  // ---- Buttons and forms ----

  /** The buttons of these pages. False when it was another one. */
  const press = (data: DOMStringMap) => {
    const { mem, skill, note, id } = data
    if (mem) {
      const agent = agentOf(owner)
      const old = profileOf(agent).memory.find((m) => m.id === id)
      if (mem === 'add') writeMemory(agent, '')
      else if (mem === 'edit') writeMemory(agent, id!)
      else if (mem === 'flip' && old) attempt(() => saveMemory(agent.id, old.id, old.text, !old.essential), (result) => kept(agent, result))
      else if (mem === 'drop') attempt(() => forgetMemory(agent.id, id!), (undo) => {
        memory(agent)
        tell(`${agent.name} forgets this.`, undo)
      })
    } else if (skill === 'new') writeSkill(null)
    else if (skill === 'shared') skillPage('me')
    else if (skill === 'copy') copy()
    else if (skill === 'back') skillPage(owner)
    else if (skill === 'edit') writeSkill(refOf(data))
    else if (skill === 'read') inside(refOf(data), 'read')
    else if (skill === 'flip') flip(refOf(data))
    else if (skill === 'on') turn(refOf(data), true)
    else if (skill === 'drop') remove(refOf(data))
    else if (note === 'edit') writeNote(id!)
    else if (note === 'drop') attempt(() => dropNote(id!), (undo) => {
      notes()
      tell('Removed.', undo)
    })
    else return false
    return true
  }
  const submit = (form: HTMLElement) => {
    const { form: what, id } = form.dataset
    const field = (name: string) => form.querySelector<HTMLInputElement | HTMLTextAreaElement>(name)!
    const text = form.querySelector('textarea')?.value.trim() ?? ''
    if (what === 'memory') {
      if (!text) field('textarea').focus()
      else attempt(() => saveMemory(owner, id || null, text, form.querySelector<HTMLInputElement>('#essential')!.checked), (result) => kept(agentOf(owner), result))
    } else if (what === 'note') {
      if (!text) field('textarea').focus()
      else attempt(() => saveNote(id || null, text), () => {
        notes()
        if (!id) panel.querySelector('textarea')?.focus()
      })
    } else if (what === 'skill') {
      const [name, about] = [field('#sname').value.trim(), field('#sabout').value.trim()]
      const empty = [[name, '#sname'], [about, '#sabout'], [text, '#stext']].find(([value]) => !value)
      if (empty) field(empty[1]).focus()
      else attempt(() => saveSkill(owner, id || null, { name, about, text }), () => skillPage(owner))
    } else return false
    return true
  }
  const again = () => skillPage(owner)
  return { memory, searchMemory, skillPage, again, notes, heard, press, submit }
}
