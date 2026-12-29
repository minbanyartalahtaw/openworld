/**
 * What the app runs inside a page, in a world of its own that the page cannot see or change.
 * It finds what is visible, gives every part that can be used a number, and uses such a part.
 */
export interface Part { label: string; kind: 'button' | 'link' | 'field' | 'choice' | 'tick' | 'file'; url: string; sends: boolean; secret: boolean; gone: boolean; form: string }
export interface Read { title: string; url: string; text: string; parts: number; signIn: boolean; below: boolean }

const kit = `
const secretField = (el) => el instanceof HTMLInputElement && (el.type === 'password' || /cc-|one-time-code|password/.test(el.autocomplete || '') || /passw|passcode|\\bpin\\b|\\bcvv|\\bcvc|card.?number|otp\\b/i.test([el.name, el.id, el.placeholder, el.getAttribute('aria-label')].join(' ')))
const formOf = (el) => el.form || el.closest('form, [role=form]')
const shown = (el) => {
  const style = getComputedStyle(el)
  if (style.display === 'none' || style.visibility !== 'visible' || Number(style.opacity) < 0.05) return false
  if (style.display === 'contents') return true
  const box = el.getBoundingClientRect()
  return (box.width > 1 && box.height > 1) || el.children.length > 0
}
const tidy = (text) => (text || '').replace(/\\s+/g, ' ').trim()
const nameOf = (el) => {
  const by = (el.getAttribute('aria-labelledby') || '').split(' ').map((id) => id && el.getRootNode().getElementById?.(id)?.textContent).filter(Boolean).join(' ')
  const own = el instanceof HTMLInputElement && /^(?:submit|button|reset)$/.test(el.type) ? el.value || el.type : /^(?:INPUT|TEXTAREA|SELECT)$/.test(el.tagName) ? '' : el.innerText
  return tidy(by || el.getAttribute('aria-label') || (el.labels && [...el.labels].map((one) => one.innerText).join(' ')) || own || el.getAttribute('placeholder') || el.title || el.querySelector?.('img[alt]')?.alt || el.getAttribute('name') || '').slice(0, 120)
}
const kindOf = (el) => {
  const role = el.getAttribute('role') || ''
  if (el instanceof HTMLInputElement) {
    if (el.type === 'hidden') return null
    if (el.type === 'file') return 'file'
    if (/^(?:checkbox|radio)$/.test(el.type)) return 'tick'
    return /^(?:submit|button|reset|image)$/.test(el.type) ? 'button' : 'field'
  }
  if (el instanceof HTMLTextAreaElement || (el.isContentEditable && !el.parentElement?.isContentEditable) || /^(?:textbox|searchbox)$/.test(role)) return 'field'
  if (el instanceof HTMLSelectElement) return 'choice'
  if (el instanceof HTMLButtonElement || el.tagName === 'SUMMARY' || role === 'button') return 'button'
  if (el instanceof HTMLAnchorElement && el.href) return 'link'
  if (/^(?:checkbox|radio|switch)$/.test(role)) return 'tick'
  if (/^(?:link|menuitem|tab|option|menuitemcheckbox|menuitemradio|treeitem)$/.test(role) || el.hasAttribute('onclick')) return 'button'
  return null
}
const words = /^\\W*(?:(?:send|post|publish|share|tweet|reply|comment|message|buy|pay|order|place|purchase|check ?out|add to (?:cart|bag|basket)|subscribe|unsubscribe|donate|transfer|withdraw|bid|book|reserve|delete|remove|discard|erase|clear|empty|cancel|deactivate|close account|confirm|submit|save|update|apply|accept|agree|allow|approve|authori[sz]e|grant|connect|install|sign(?! ?in)|register|create|join|follow|unfollow|like|react|add friend|invite|request|block|report|upload|import|export|log ?out|continue as|yes|finish|done)\\b|kaufen|senden|bezahlen|löschen|enviar|comprar|pagar|eliminar|borrar|publicar|envoyer|acheter|payer|supprimer|publier|invia|acquista|elimina|wyślij|kup|zapłać|usuń|opublikuj|отправить|купить|удалить|оплатить|发送|购买|删除|支付|送信|購入|削除|보내기|구매|삭제|ပို့|ဝယ်|ဖျက်|တင်)/i
const harmless = /^(?:search|find|go|filter|sort|next|previous|show|view|see|read|open|menu|load more|more)\\b/i
const sendsBy = (el) => {
  const kind = kindOf(el)
  const name = nameOf(el)
  const form = formOf(el)
  if (kind === 'link') {
    const same = el.href.split('#')[0] === location.href.split('#')[0]
    return name.length < 40 && words.test(name) && !(same && el.href.includes('#') && !el.hasAttribute('role'))
  }
  if (kind !== 'button') return false
  const submits = form && (el.type === 'submit' || el.type === 'image')
  if (submits && !finds(form)) return true
  if (submits && !words.test(name)) return false
  return !harmless.test(name) && (words.test(name) || !name)
}
const looks = (el) => el.type === 'search' || el.getAttribute('role') === 'searchbox' || /^(?:q|s|query|keywords?)$/i.test(el.name || '') || /search|suche|buscar|cerca|recherche|szukaj|find/i.test([el.name, el.id, el.placeholder, el.getAttribute('aria-label')].join(' '))
const finds = (form) => form instanceof HTMLFormElement && form.method === 'get' && ![...form.elements].some(secretField) && (form.getAttribute('role') === 'search' || [...form.elements].some((el) => kindOf(el) === 'field' && looks(el)))
const partOf = (el) => {
  const kind = kindOf(el) || 'button'
  const form = formOf(el)
  return {
    label: nameOf(el) || kind, kind, url: el instanceof HTMLAnchorElement ? el.href : '',
    sends: sendsBy(el), secret: secretField(el) || (kind === 'field' && !!form && [...form.querySelectorAll('input')].some((one) => one.type === 'password' && shown(one))),
    gone: !el.isConnected || !shown(el), form: form instanceof HTMLFormElement ? (finds(form) ? 'find' : 'send') : looks(el) ? 'find' : ''
  }
}
const at = (number) => (globalThis.owParts || [])[number - 1]
`

const most = 9000

export const readScript = (part: number): string => `(() => {${kit}
const parts = globalThis.owParts = []
const lines = []
let line = ''
const end = () => { const text = tidy(line); if (text) lines.push(text); line = '' }
const blocks = /^(?:block|flex|grid|list-item|table|table-row|flow-root)$/
let nodes = 0
const walk = (node) => {
  if (++nodes > 60000) return
  if (node.nodeType === 3) { line += node.data; return }
  if (node.nodeType !== 1 && node.nodeType !== 11) return
  if (node.nodeType === 1) {
    if (/^(?:SCRIPT|STYLE|NOSCRIPT|TEMPLATE|SVG|HEAD|IFRAME)$/i.test(node.tagName) || node.getAttribute('aria-hidden') === 'true' || !shown(node)) return
    const kind = kindOf(node)
    if (kind) {
      const number = parts.push(node)
      const value = secretField(node) ? (node.value ? ' (filled, hidden from you)' : ' (secret, only the user fills it)')
        : kind === 'field' ? (tidy(node.value ?? node.innerText) ? ' = "' + tidy(node.value ?? node.innerText).slice(0, 200) + '"' : ' (empty)')
        : kind === 'choice' ? ' = "' + tidy(node.selectedOptions[0]?.text) + '" of: ' + [...node.options].slice(0, 30).map((one) => tidy(one.text)).join(' | ')
        : kind === 'tick' ? (node.checked || node.getAttribute('aria-checked') === 'true' ? ' (on)' : ' (off)') : ''
      const name = nameOf(node)
      if (!name && !value) { parts.pop() } else {
        line += ' [' + number + ' ' + kind + (kind === 'field' || kind === 'choice' || kind === 'tick' ? ' "' + name + '"' + value : ': ' + name) + (node.disabled ? ' (off)' : '') + '] '
        if (blocks.test(getComputedStyle(node).display)) end()
        return
      }
    }
    if (node.tagName === 'IMG') { if (node.alt) line += ' (picture: ' + tidy(node.alt).slice(0, 100) + ') '; return }
    if (node.tagName === 'BR') { end(); return }
    const own = blocks.test(getComputedStyle(node).display)
    if (own) end()
    const mark = /^H[1-6]$/.test(node.tagName) ? '#'.repeat(Number(node.tagName[1])) + ' ' : ''
    if (mark) line += mark
    for (const child of (node.shadowRoot || node).childNodes) walk(child)
    if (own) end()
    if (/^T[DH]$/.test(node.tagName)) line += ' | '
    return
  }
  for (const child of node.childNodes) walk(child)
}
if (document.body) walk(document.body)
end()
const text = lines.filter((one, i) => one !== lines[i - 1]).join('\\n')
const from = ${(part - 1) * most}
return {
  title: tidy(document.title).slice(0, 200), url: location.href, text: text.slice(from, from + ${most}), parts: Math.max(1, Math.ceil(text.length / ${most})),
  signIn: [...document.querySelectorAll('input[type=password]')].some(shown),
  below: innerHeight + scrollY < document.documentElement.scrollHeight - 40
}
})()`

export const lookScript = (number: number): string => `(() => {${kit}
const el = at(${number})
return el ? partOf(el) : null
})()`

const point = `
const poke = (el) => {
  el.scrollIntoView({ block: 'center', behavior: 'instant' })
  const box = el.getBoundingClientRect()
  const where = { bubbles: true, cancelable: true, composed: true, view: window, clientX: box.x + box.width / 2, clientY: box.y + box.height / 2, button: 0, detail: 1 }
  for (const type of ['pointerover', 'pointerenter', 'pointermove', 'pointerdown']) el.dispatchEvent(new PointerEvent(type, { ...where, pointerId: 1, isPrimary: true, buttons: type === 'pointerdown' ? 1 : 0 }))
  el.dispatchEvent(new MouseEvent('mousedown', { ...where, buttons: 1 }))
  el.focus?.({ preventScroll: true })
  el.dispatchEvent(new PointerEvent('pointerup', { ...where, pointerId: 1, isPrimary: true }))
  el.dispatchEvent(new MouseEvent('mouseup', where))
  el.click()
}
`

/** Uses a part only when it still is what the app judged: same words, same kind, same effect. */
const sure = (number: number, part: Part): string => `
const el = at(${number})
if (!el || JSON.stringify(partOf(el)) !== ${JSON.stringify(JSON.stringify(part))}) return 'changed'
`

export const pressScript = (number: number, part: Part): string => `(() => {${kit}${point}${sure(number, part)}
poke(el)
return 'done'
})()`

export const typeScript = (number: number, part: Part, text: string, enter: boolean): string => `(() => {${kit}${point}${sure(number, part)}
const text = ${JSON.stringify(text)}
const tell = (type) => el.dispatchEvent(new Event(type, { bubbles: true, composed: true }))
if (el instanceof HTMLSelectElement) {
  const want = text.toLowerCase()
  const one = [...el.options].find((option) => tidy(option.text).toLowerCase() === want) || [...el.options].find((option) => tidy(option.text).toLowerCase().includes(want))
  if (!one) return 'no such choice'
  el.value = one.value
  tell('input'); tell('change')
  return 'done'
}
el.scrollIntoView({ block: 'center', behavior: 'instant' })
el.focus({ preventScroll: true })
if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
  if (el.readOnly || el.disabled) return 'locked'
  const type = el instanceof HTMLInputElement ? HTMLInputElement : HTMLTextAreaElement
  Object.getOwnPropertyDescriptor(type.prototype, 'value').set.call(el, text)
  el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, data: text, inputType: 'insertText' }))
  tell('change')
} else {
  const range = document.createRange()
  range.selectNodeContents(el)
  const chosen = getSelection()
  chosen.removeAllRanges()
  chosen.addRange(range)
  if (!document.execCommand('insertText', false, text)) return 'locked'
}
if (${enter}) {
  const key = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true, composed: true }
  const goes = el.dispatchEvent(new KeyboardEvent('keydown', key)) && el.dispatchEvent(new KeyboardEvent('keypress', key))
  if (goes && el instanceof HTMLInputElement && el.form) el.form.requestSubmit()
  el.dispatchEvent(new KeyboardEvent('keyup', key))
}
return 'done'
})()`

export const scrollScript = (down: boolean): string => `(() => { scrollBy({ top: ${down ? '' : '-'}innerHeight * 0.85, behavior: 'instant' }) })()`
