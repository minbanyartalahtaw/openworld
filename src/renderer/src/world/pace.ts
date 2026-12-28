const full = 1000 / 60
const calm = 1000 / 20
/** Screens never tick exactly on time, so a frame this early still counts. */
const early = 2

/**
 * Decides when to draw. While something moves the town runs at up to 60 frames a second; when only
 * smoke, clouds and the like move, 20 is enough.
 */
export class Pace {
  private until = 0
  private due = 0
  private last = -calm

  /** Something moves or the user did something: run at full speed for a while. */
  wake(now: number, long = 1000) {
    // The next frame was planned for the calm pace, so bring it forward.
    if (!this.awake(now)) this.due = Math.min(this.due, this.last + full)
    this.until = Math.max(this.until, now + long)
  }

  awake(now: number) {
    return now < this.until
  }

  /** Whether to draw at this screen tick. */
  ready(now: number) {
    const step = this.awake(now) ? full : calm
    if (now < this.due - early) return false
    this.due = now - this.due > step ? now + step : this.due + step
    this.last = now
    return true
  }

  /** How long the loop may sleep before it needs the next screen tick. */
  rest(now: number) {
    return this.awake(now) ? 0 : Math.max(0, this.due - now - full)
  }
}
