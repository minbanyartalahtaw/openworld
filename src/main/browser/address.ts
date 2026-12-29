import { isIP } from 'node:net'

export type Net = 'public' | 'self' | 'home'

/** Makes a web address of what was typed, or null when it is something else. Words become a search when `search` is true. */
export function webPage(text: string, search = false): string | null {
  const said = text.trim()
  if (!said || said.length > 4000 || /[\0\r\n]/.test(said)) return null
  const finding = (): string | null => search ? `https://duckduckgo.com/?q=${encodeURIComponent(said)}` : null
  const near = /^(?:localhost|127\.\d+\.\d+\.\d+|\[::1\])(?::\d+)?(?:[/?#]|$)/i.test(said)
  const full = /^https?:\/\//i.test(said) ? said : near ? `http://${said}` : null
  if (!full && (/^[a-z][a-z\d+.-]*:(?!\d+(?:[/?#]|$))/i.test(said) || /\s/.test(said) || !/^[^/?#]+\.[^/?#.]{2,}/.test(said))) return /^[a-z][a-z\d+.-]*:\S/i.test(said) ? null : finding()
  try {
    const url = new URL(full ?? `https://${said}`)
    if (!/^https?:$/.test(url.protocol) || !url.hostname || url.username || url.password) return null
    return url.href
  } catch {
    return finding()
  }
}

const numbers = (ip: string): number[] => ip.split('.').map(Number)

function netOfFour(ip: string): Net {
  const [a = 0, b = 0, c = 0] = numbers(ip)
  if (a === 127 || ip === '0.0.0.0') return 'self'
  const near = a === 0 || a === 10 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || (a === 192 && b === 0 && c === 0) || (a === 198 && (b === 18 || b === 19))
  return near ? 'home' : 'public'
}

/** Which network an address belongs to: the internet, this computer, or the home network with its router and printers. */
export function netOf(ip: string): Net {
  const plain = ip.replace(/^\[|\]$/g, '').replace(/%.*$/, '').toLowerCase()
  if (isIP(plain) === 4) return netOfFour(plain)
  if (isIP(plain) !== 6) return 'home'
  const url = new URL(`http://[${plain}]/`).hostname.slice(1, -1)
  const four = /^::(?:ffff:(?:0:)?)?([\da-f]{1,4}):([\da-f]{1,4})$/.exec(url) ?? /^64:ff9b::([\da-f]{1,4}):([\da-f]{1,4})$/.exec(url)
  if (url === '::1' || url === '::') return 'self'
  if (four) {
    const [high, low] = [parseInt(four[1] ?? '0', 16), parseInt(four[2] ?? '0', 16)]
    return netOfFour([high >> 8, high & 255, low >> 8, low & 255].join('.'))
  }
  return /^[23]/.test(url) && url.split(':')[0]?.length === 4 ? 'public' : 'home'
}

/** What the name alone tells. Null means that only looking it up can tell. */
export function netOfName(host: string): Net | null {
  const name = host.toLowerCase().replace(/\.$/, '')
  if (name.startsWith('[') || isIP(name)) return netOf(name)
  if (name === 'localhost' || name.endsWith('.localhost')) return 'self'
  if (!name.includes('.') || /\.(?:local|lan|home|internal|intranet|corp|private|localdomain|home\.arpa|router)$/.test(name)) return 'home'
  return name === 'fritz.box' ? 'home' : null
}

/** A file name that is safe on every system. */
export function fileName(name: string): string {
  // eslint-disable-next-line no-control-regex
  const plain = name.replace(/[\u0000-\u001f\u007f<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/g, '_').replace(/^[.\s]+|[.\s]+$/g, '').slice(-120)
  return !plain || /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(plain) ? `download-${plain || 'file'}` : plain
}
