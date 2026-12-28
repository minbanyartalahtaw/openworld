const directives = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'"
]

/** The policy in index.html's <meta> tag, which covers file:// in production. */
export const metaPolicy = directives.join('; ')

/** The response header. Browsers only accept frame-ancestors here, not in a <meta> tag. */
export const headerPolicy = `${metaPolicy}; frame-ancestors 'none'`
