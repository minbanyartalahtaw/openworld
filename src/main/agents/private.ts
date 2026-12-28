/**
 * Finds what must not slip into an agent's memory. Passwords and keys are never kept. Email addresses and phone
 * numbers are only kept after the user said yes. This is a net, not a proof: it errs on the side of asking.
 */

/** The same text without tricks: full-width letters, hidden characters and Burmese digits. */
const clean = (text: string): string =>
  text.normalize('NFKC').replace(/\p{Cf}/gu, '').replace(/[၀-၉]/g, (digit) => String(digit.charCodeAt(0) - 0x1040))

/** Keys that show what they are by how they start. */
const known = [
  /\bsk-[\w-]{16,}/, /\bgh[pousr]_\w{20,}/, /\bgithub_pat_\w{20,}/, /\bglpat-[\w-]{16,}/, /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/, /\bAIza[\w-]{30,}/,
  /\bxox[abeoprs]-[\w-]{10,}/, /\bhf_[A-Za-z0-9]{20,}/, /\bnpm_[A-Za-z0-9]{30,}/, /\b[rs]k_(?:live|test)_\w{16,}/, /\b\d{8,10}:[\w-]{35}\b/,
  /-----BEGIN [A-Z ]*PRIVATE KEY/, /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]*/
]
const secretWord = String.raw`(?:pass(?:word|phrase|code)s?|pwd|api[ _-]?keys?|(?:secret|private|access|encryption|recovery|licen[cs]e)[ _-]?(?:key|code|token)s?|client[ _-]?secret|(?:bearer|auth|login)[ _-]?(?:token|code)s?|token|cvv|cvc|credentials?)`
/** “The password for the wifi is …”, “api key: …”. Words that only talk about passwords do not count. */
const named = new RegExp(String.raw`\b${secretWord}\b(?! (?:manager|policy|rules?|reset|field|page|hint|length|box))(?:[ \t]+(?:for|of|to|on|at|in)[ \t][^.:=\n]{1,40}?)?[ \t]*(?:\bis\b|\bare\b|[:=])[ \t]*["'“‘\x60]?(?!(?:not|never|always|stored|saved|kept|safe|secret|private|in|on|at|with|required|needed|managed|changed|set|too|very|long|short|strong|weak|wrong|missing|empty|important|the|a|an|no|unknown|something|his|her|their|my|your|up|out|by|from|what|where|how)\b)\S{3,}`, 'i')
const next = new RegExp(String.raw`\b${secretWord}[ \t]+["'“‘\x60]?(?=\S*\d)(?=\S*[a-z!@#$%^&*])\S{5,}`, 'i')
const before = new RegExp(String.raw`(?:\S*\d\S*|["“‘'][^"”’']{3,}["”’'])[ \t]+is[ \t]+(?:my|the|his|her|their|our|your|a|an)[ \t]+(?:[\w'’-]+[ \t]+){0,3}${secretWord}\b`, 'i')
const pin = /\bpin(?: ?code| number)?\b[^.\n]{0,40}?(?<![\d-])\d{3,}/i
const burmese = /(?:စကားဝှက်|လျှို့ဝှက်(?:နံပါတ်|ကုဒ်)|ပင်နံပါတ်)[^\n]{0,30}?(?=[\w!@#$%^&*-]*\d)[\w!@#$%^&*-]{4,}/
/** A long run of small letters, capitals and digits is hardly ever a word. */
const jumble = /(?<![\w/-])(?=[\w+-]*[a-z])(?=[\w+-]*[A-Z])(?=[\w+-]*\d[\w+-]*\d)[\w+-]{24,}/

/** True for a password, a PIN, an API key or anything else that opens something. */
export function secret(text: string): boolean {
  const plain = clean(text)
  if ([...known, named, next, before, pin, burmese].some((pattern) => pattern.test(plain))) return true
  return jumble.test(plain.replace(/https?:\/\/\S+/g, ' '))
}

const mail = [/[^\s@<>"',;:()]+@[^\s@<>"',;:()]+\.[^\s@<>"',;:().]{2,}/, /\b[\w.+-]+\s*(?:[([]\s*at\s*[)\]]|\sat\s)\s*[\w-]+\s*(?:[([]\s*dot\s*[)\]]|\sdot\s)\s*(?:com|org|net|edu|gov|info|io|dev|app|me|co|[a-z]{2})\b/i]
const dates = [/\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b/g, /\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/g, /\b(?:19|20)\d\d\s*[-–]\s*(?:19|20)?\d\d\b/g, /\b\d{1,2}[:.]\d\d\s*[-–]\s*\d{1,2}[:.]\d\d\b/g]

/** True for what looks like an email address, or a phone or card number. */
export function personal(text: string): boolean {
  const plain = clean(text)
  if (mail.some((pattern) => pattern.test(plain))) return true
  const rest = dates.reduce((sum, pattern) => sum.replace(pattern, ' , '), plain.replace(/https?:\/\/\S+/g, ' '))
  return (rest.match(/\+?\(?\d[\d ()./–-]{5,}\d/g) ?? []).some((run) => {
    const digits = run.replace(/\D/g, '').length
    return digits >= 7 && digits <= 19
  })
}
