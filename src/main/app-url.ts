/** True when `url` is the app's own page. Query and hash are ignored. */
export function isSamePage(url: string, appUrl: string): boolean {
  if (!URL.canParse(url)) return false
  const [a, b] = [new URL(url), new URL(appUrl)]
  return a.protocol === b.protocol && a.host === b.host && a.pathname === b.pathname
}
