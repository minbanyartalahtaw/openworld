/** Makes text safe to put inside HTML. Everything a person or an agent wrote must go through this. */
export const safe = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
