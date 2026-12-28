export interface Box { x: number; y: number; width: number; height: number }
export interface WindowState extends Box { maximized: boolean }

export const minSize = { width: 960, height: 640 }

/** How much of the window must be on a screen for a saved position to be usable. */
const visible = 100

const overlap = (a: number, aSize: number, b: number, bSize: number): number =>
  Math.min(a + aSize, b + bSize) - Math.max(a, b)

/** Checks a saved state from disk. Returns null when it is malformed or off-screen. */
export function readWindowState(raw: unknown, screens: Box[]): WindowState | null {
  if (typeof raw !== 'object' || raw === null) return null
  const { x, y, width, height, maximized } = raw as Record<string, unknown>
  const whole = (n: unknown): n is number => Number.isSafeInteger(n)
  if (!whole(x) || !whole(y) || !whole(width) || !whole(height)) return null
  if (width < minSize.width || height < minSize.height) return null
  const onScreen = screens.some(
    (s) => overlap(x, width, s.x, s.width) >= visible && overlap(y, height, s.y, s.height) >= visible
  )
  return onScreen ? { x, y, width, height, maximized: maximized === true } : null
}
