import { isTalkKey, packSize, talkKeys } from '../../../shared/speech'
import { api } from '../state/store'
import { speechPack, startSpeech, startTalk, stopTalk, talking } from '../state/speech'
import { button, safe } from './html'

const mic = '<svg class="mic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
const micIcon = `${mic}<svg class="end" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor"/></svg>`
const perks = ['Your voice stays on this computer', 'You check the text before you send it', 'Works offline after one download']

export const voiceButton = `<button type="button" class="pin" data-voice>${micIcon}</button>`
export const liveBox = '<div class="live" hidden></div>'

interface Room {
  form: () => HTMLElement | null
  changed: (form: HTMLElement) => void
  put: (key: string, text: string) => void
  send: (key: string) => void
  tell: (text: string) => void
}

export const makeVoice = ({ form, changed, put, send, tell }: Room) => {
  let box: HTMLDialogElement | null = null
  let spoke = false
  let down = ''
  let held = false
  let early = false
  let sends = false

  const on = (key: string) => talking()?.key === key
  const hintOf = (key: string) => (!on(key) ? '' : talking()!.step === 'opening' ? 'Opening the microphone…' : `Listening in English. ${held ? `Let go of ${talkKeys}` : 'Press the red button'} when you are done. Grey words can still change.`)

  const draw = () => {
    const page = form()
    if (!page) return
    const [talk, live, hit] = [on(page.dataset.id!) ? talking() : null, page.querySelector<HTMLElement>('.live')!, page.querySelector<HTMLButtonElement>('[data-voice]')!]
    const name = talk ? 'Stop recording' : 'Speak instead of typing'
    page.classList.toggle('hearing', Boolean(talk))
    hit.ariaLabel = name
    hit.title = talk ? name : `${name}. You can also hold ${talkKeys} while you speak.`
    hit.disabled = talk?.step === 'ending'
    live.hidden = !talk
    if (talk) {
      const before = page.querySelector('textarea')!.value.trimEnd()
      const words = `${safe(talk.fixed)}<i>${safe(talk.loose)}</i>`
      live.innerHTML = `${before ? `${safe(before)} ` : ''}${talk.fixed || talk.loose ? words : `<i>${talk.step === 'opening' ? 'Wait a moment…' : 'Speak now…'}</i>`}`
      live.scrollTop = live.scrollHeight
    }
    changed(page)
  }
  const isSeen = () => {
    const page = form()
    return Boolean(page && on(page.dataset.id!) && !page.closest('[inert]') && !document.querySelector('dialog[open]'))
  }
  const listen = (key: string) => {
    const watch = setInterval(() => { if (!isSeen()) stopTalk() }, 200)
    startTalk(key, {
      changed: draw,
      done: (chat, text, problem) => {
        clearInterval(watch)
        draw()
        if (text) put(chat, text)
        else if (document.activeElement === document.body) form()?.querySelector('textarea')?.focus()
        if (problem) tell(problem)
        else if (!text && spoke) tell('No words were heard. Check your microphone and try again.')
        else if (!text && early) tell(`Hold ${talkKeys} while you speak, and let go when you are done.`)
        if (sends && text && !problem) send(chat)
        spoke = held = early = sends = false
      }
    }).catch((error: unknown) => console.error(error))
  }
  const fill = () => {
    if (!box) return
    const { step, part, problem } = speechPack
    const loading = step === 'loading'
    const bar = box.querySelector('progress')
    if (loading && bar) {
      bar.value = part
      box.querySelector('[role=status]')!.textContent = `Downloading ${part}%`
      return
    }
    const facts = loading ? `<span role="status">Downloading ${part}%</span><progress max="100" value="${part}" aria-label="Download"></progress>` : `<span>English, about ${packSize}, from Hugging Face</span>`
    box.innerHTML = `<h2>Speak instead of typing</h2><ul class="perks">${perks.map((one) => `<li>${one}</li>`).join('')}</ul><div class="engine">${mic}<div><b>TinyASR by Telegram</b>${facts}</div></div>${problem ? `<p class="wrong" role="alert">${safe(problem)}</p>` : ''}<div class="ask">${button(loading ? 'Hide' : 'Cancel', 'plain', 'data-off')}${loading ? '' : button('Download', 'go', 'data-load autofocus')}</div>`
    if (box.open) box.querySelector<HTMLElement>(loading ? '[data-off]' : '[data-load]')!.focus()
  }
  const offer = () => {
    if (box) return
    const made = box = document.createElement('dialog')
    made.className = 'window leave'
    made.ariaLabel = 'Speak instead of typing'
    made.addEventListener('click', (e) => {
      e.stopPropagation()
      const target = e.target as HTMLElement
      if (target.closest('[data-load]')) api().speech.download().catch((error: unknown) => console.error(error))
      if (target === made || target.closest('[data-off]')) made.close()
    })
    made.addEventListener('close', () => {
      made.remove()
      box = null
    })
    fill()
    document.body.append(made)
    made.showModal()
  }
  let was = speechPack.step
  startSpeech(() => {
    fill()
    if (was === 'loading' && speechPack.step === 'ready') {
      box?.close()
      tell(`Speech is ready. Press the microphone, or hold ${talkKeys} while you speak.`)
    }
    if (was === 'loading' && speechPack.step === 'none' && !box) tell(speechPack.problem)
    was = speechPack.step
  }).catch((error: unknown) => console.error('No speech', error))

  const stop = () => {
    if (!talking() || talking()!.step === 'ending') return
    spoke = talking()!.step === 'listening'
    early = held && !spoke
    stopTalk()
  }
  const press = () => {
    const page = form()
    if (!page) return
    if (talking()) stop()
    else if (speechPack.step === 'ready') listen(page.dataset.id!)
    else offer()
  }
  const release = () => {
    down = ''
    if (held) stop()
  }
  addEventListener('keydown', (e) => {
    if (down && e.code === down) return e.preventDefault()
    const page = form()
    if (!page || page.closest('[inert]') || document.querySelector('dialog[open]')) return
    if (e.key === 'Enter' && !e.shiftKey && talking()?.step === 'ending' && on(page.dataset.id!) && (e.target === document.body || page.contains(e.target as Node))) {
      e.preventDefault()
      sends = true
    }
    if (!isTalkKey(e) || e.repeat || e.isComposing) return
    e.preventDefault()
    down = e.code
    if (!talking()) held = speechPack.step === 'ready'
    press()
  }, true)
  addEventListener('keyup', (e) => {
    if (e.code === down) release()
    else if (e.key === 'Control' && held) stop()
  }, true)
  addEventListener('blur', release)

  return { on, hintOf, draw, press }
}
