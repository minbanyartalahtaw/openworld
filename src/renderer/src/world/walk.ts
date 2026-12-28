type Point = [number, number]
const cell = 0.5

export class Walk {
  private cols: number
  private rows: number
  private open: Float32Array
  private parts: Int32Array | null = null

  constructor(private left: number, private top: number, right: number, bottom: number, base = 1) {
    this.cols = Math.ceil((right - left) / cell)
    this.rows = Math.ceil((bottom - top) / cell)
    this.open = new Float32Array(this.cols * this.rows).fill(base)
  }

  box(x: number, z: number, halfX: number, halfZ: number, cost = 0) {
    this.stamp(x, z, halfX, halfZ, () => true, cost)
  }

  disc(x: number, z: number, r: number, cost = 0) {
    this.stamp(x, z, r, r, (dx, dz) => Math.hypot(dx, dz) < r, cost)
  }

  private stamp(x: number, z: number, hx: number, hz: number, inside: (dx: number, dz: number) => boolean, cost: number) {
    this.parts = null
    const [c0, c1] = [x - hx, x + hx].map((v) => Math.max(0, Math.min(this.cols - 1, Math.floor((v - this.left) / cell))))
    const [r0, r1] = [z - hz, z + hz].map((v) => Math.max(0, Math.min(this.rows - 1, Math.floor((v - this.top) / cell))))
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const [px, pz] = this.center(c, r)
      if (Math.abs(px - x) <= hx && Math.abs(pz - z) <= hz && inside(px - x, pz - z)) this.open[r * this.cols + c] = cost
    }
  }

  private center(c: number, r: number): Point {
    return [this.left + (c + 0.5) * cell, this.top + (r + 0.5) * cell]
  }

  private index([x, z]: Point) {
    const c = Math.max(0, Math.min(this.cols - 1, Math.floor((x - this.left) / cell)))
    const r = Math.max(0, Math.min(this.rows - 1, Math.floor((z - this.top) / cell)))
    return r * this.cols + c
  }

  isOpen(p: Point) {
    return p[0] > this.left && p[1] > this.top && p[0] < this.left + this.cols * cell && p[1] < this.top + this.rows * cell && this.open[this.index(p)] > 0
  }

  nearest(p: Point, part = 0): Point {
    const parts = part ? this.split() : null
    const good = (i: number) => this.open[i] > 0 && (!parts || parts[i] === part)
    if (this.isOpen(p) && good(this.index(p))) return p
    let best: Point = p
    let gap = Infinity
    for (let i = 0; i < this.open.length; i++) {
      if (!good(i)) continue
      const at = this.center(i % this.cols, Math.floor(i / this.cols))
      const far = Math.hypot(at[0] - p[0], at[1] - p[1])
      if (far < gap) {
        gap = far
        best = at
      }
    }
    return best
  }

  private straight(a: Point, b: Point) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    const steps = Math.max(1, Math.ceil(long / 0.12))
    let sum = 0
    for (let i = 1; i <= steps; i++) {
      const p: Point = [a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps]
      if (!this.isOpen(p)) return Infinity
      sum += this.open[this.index(p)]
    }
    return ((sum / steps) * long) / cell
  }

  private split() {
    if (this.parts) return this.parts
    const { cols, open } = this
    const parts = (this.parts = new Int32Array(open.length))
    const queue = new Int32Array(open.length)
    let part = 0
    for (let from = 0; from < open.length; from++) {
      if (!open[from] || parts[from]) continue
      parts[from] = ++part
      queue[0] = from
      let end = 1
      for (let q = 0; q < end; q++) {
        const at = queue[q]
        const c = at % cols
        const visit = (i: number) => {
          if (i < 0 || i >= open.length || parts[i] || !open[i]) return
          parts[i] = part
          queue[end++] = i
        }
        if (c > 0) visit(at - 1)
        if (c < cols - 1) visit(at + 1)
        visit(at - cols)
        visit(at + cols)
      }
    }
    return parts
  }

  /** The way from one place to another. It goes around `people` where that is possible, and past them where it is not. */
  path(from: Point, to: Point, people: Point[] = []): Point[] {
    const old = new Map<number, number>()
    for (const [x, z] of people) {
      const [col, row] = [Math.floor((x - this.left) / cell), Math.floor((z - this.top) / cell)]
      for (let r = Math.max(0, row - 2); r <= Math.min(this.rows - 1, row + 2); r++) for (let c = Math.max(0, col - 2); c <= Math.min(this.cols - 1, col + 2); c++) {
        const i = r * this.cols + c
        const [px, pz] = this.center(c, r)
        if (!this.open[i] || old.has(i) || Math.hypot(px - x, pz - z) > 1) continue
        old.set(i, this.open[i])
        this.open[i] *= 15
      }
    }
    const way = this.find(from, to)
    for (const [i, cost] of old) this.open[i] = cost
    return way
  }

  private find(from: Point, to: Point): Point[] {
    const start = this.nearest(from)
    const source = this.index(start)
    const goal = this.nearest(to, this.split()[source])
    const target = this.index(goal)
    if (this.straight(start, goal) <= Math.hypot(goal[0] - start[0], goal[1] - start[1]) / cell + 0.01) return [goal]
    const { cols, rows } = this
    const [tc, tr] = [target % cols, Math.floor(target / cols)]
    const cost = new Float32Array(this.open.length).fill(Infinity)
    const back = new Int32Array(this.open.length).fill(-1)
    const heap: [number, number][] = [[0, source]]
    cost[source] = 0
    const push = (item: [number, number]) => {
      let i = heap.push(item) - 1
      while (i > 0) {
        const up = (i - 1) >> 1
        if (heap[up][0] <= heap[i][0]) break
        ;[heap[up], heap[i]] = [heap[i], heap[up]]
        i = up
      }
    }
    const pop = () => {
      const top = heap[0]
      const last = heap.pop()!
      if (heap.length) {
        heap[0] = last
        let i = 0
        for (;;) {
          let low = i
          for (const kid of [i * 2 + 1, i * 2 + 2]) if (kid < heap.length && heap[kid][0] < heap[low][0]) low = kid
          if (low === i) break
          ;[heap[low], heap[i]] = [heap[i], heap[low]]
          i = low
        }
      }
      return top[1]
    }
    const done = new Uint8Array(this.open.length)
    while (heap.length) {
      const now = pop()
      if (now === target) break
      if (done[now]) continue
      done[now] = 1
      const [c, r] = [now % cols, Math.floor(now / cols)]
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const [nc, nr] = [c + dc, r + dr]
          if ((!dr && !dc) || nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue
          const next = nr * cols + nc
          if (!this.open[next] || (dr && dc && (!this.open[r * cols + nc] || !this.open[nr * cols + c]))) continue
          const total = cost[now] + (dr && dc ? Math.SQRT2 : 1) * this.open[next]
          if (total >= cost[next]) continue
          cost[next] = total
          back[next] = now
          push([total + Math.hypot(nc - tc, nr - tr), next])
        }
      }
    }
    const steps: Point[] = [goal]
    for (let i = back[target]; i > -1 && i !== source; i = back[i]) steps.push(this.center(i % cols, Math.floor(i / cols)))
    steps.reverse()
    const smooth: Point[] = []
    let at = start
    for (let i = 0; i < steps.length;) {
      let far = i
      for (let j = steps.length - 1; j > i; j--) {
        if (this.straight(at, steps[j]) <= cost[this.index(steps[j])] - cost[this.index(at)] + 0.6) {
          far = j
          break
        }
      }
      at = steps[far]
      smooth.push(at)
      i = far + 1
    }
    return smooth
  }
}
