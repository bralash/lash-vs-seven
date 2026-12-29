/*
 * Mini golf from above. A course is 1 wide and LENGTH long (y grows down the screen); its green is
 * a polygon walled all round, with more walls, round bumpers, sand (slows the ball) and water (back to
 * where you shot from, +1). Then what makes a hole its own: movers, spinners, pushes (wind, slopes), ice and pipes.
 *
 * Fixed 1/240 s steps, so the same shot from the same spot (and the same blocker phase) plays out the
 * same on every phone. Phones' own Math.sin, cos, pow and hypot may differ in the last digit, and one turn of a
 * windmill makes that a different shot: everything in here uses only + - * / and Math.sqrt, which can't.
 */

export const WIDTH = 1
export const LENGTH = 1.6
/** ball radius */
export const R = 0.024
/** cup radius (a touch bigger than real) */
export const CUP = 0.042
/** half the thickness of a wall */
export const WALL = 0.012
/** half the thickness of the moving bar */
export const BAR = 0.016

export const MAX_SPEED = 2.6
const DRAG = 1.0
const SAND_DRAG = 5.5
const ICE_DRAG = 0.3
/** seconds a ball spends in a pipe, and how fast it can come out */
const PIPE_TIME = 0.55
const PIPE_OUT: [number, number] = [0.5, 1.05]
const WALL_BOUNCE = 0.78
const BUMPER_BOUNCE = 1.0
/** extra speed a bumper gives the ball, away from it */
const BUMPER_KICK = 0.25
/** slower than this over the cup and it drops */
const CAPTURE = 0.45
/** faster than that, the lip still takes some of the pace */
const LIP = 0.85

const STEP = 1 / 240
/** frames are kept at 60 a second for the screen */
export const FRAME_DT = 1 / 60
const STEPS_PER_FRAME = 4
const MAX_TIME = 14

const QUARTER = Math.PI / 2
/** Math.sin, but the same to the last digit on every phone */
export function sin(x: number) {
  const k = Math.round(x / QUARTER)
  const r = x - k * QUARTER
  const q = r * r
  const turn = ((k % 4) + 4) % 4
  const v =
    turn % 2
      ? 1 - (q / 2) * (1 - (q / 12) * (1 - (q / 30) * (1 - (q / 56) * (1 - (q / 90) * (1 - q / 132)))))
      : r * (1 - (q / 6) * (1 - (q / 20) * (1 - (q / 42) * (1 - (q / 72) * (1 - (q / 110) * (1 - q / 156))))))
  return turn > 1 ? -v : v
}
export const cos = (x: number) => sin(x + QUARTER)
const dist = (x: number, y: number) => Math.sqrt(x * x + y * y)

export type Pt = [number, number]
/** [x, y, w, h] is a rectangle, [x, y, r] a circle */
export type Area = [number, number, number, number] | [number, number, number]

export interface Mover {
  /** the bar's middle slides between a and b and back */
  a: Pt
  b: Pt
  /** its length, and its angle (0 = across) */
  len: number
  angle?: number
  /** seconds there and back */
  period: number
  /** where in its swing it starts (seconds) */
  offset?: number
  /** half its thickness, if not BAR; with a len of 0 it's a round thing this big */
  half?: number
  /** drives from a to b at a steady speed, then starts again from a (both ends out of sight) */
  oneWay?: boolean
  /** what it looks like */
  skin?: 'bar' | 'crab' | 'devil' | 'trotro' | 'wall' | 'keeper' | 'snowball'
}

/** arms turning about a middle */
export interface Spinner {
  at: Pt
  /** tip to tip */
  len: number
  /** how many bars cross at the middle */
  arms: 1 | 2
  /** seconds a turn; negative turns the other way */
  period: number
  half?: number
  skin?: 'windmill' | 'flipper' | 'log'
}

/** ground that carries the ball along: a slope, or wind that comes in gusts */
export interface Push {
  area: Area
  /** course widths a second, each second; more than 1 moves a ball that has stopped */
  by: Pt
  /** seconds from one gust to the next (it blows half the time); none = always */
  gust?: number
}

/** in at one end, out at the other */
export interface Pipe {
  from: Pt
  to: Pt
  /** the way it comes out */
  out: number
  r: number
}

export interface Hole {
  id: string
  /** where it is (places.ts) */
  place: string
  name: string
  par: number
  /** 1 easy, 2 middling, 3 hard */
  tier: 1 | 2 | 3
  green: Pt[]
  tee: Pt
  cup: Pt
  /** [x1, y1, x2, y2] */
  walls?: [number, number, number, number][]
  /** [x, y, r] */
  bumpers?: [number, number, number][]
  sand?: Area[]
  water?: Area[]
  movers?: Mover[]
  spinners?: Spinner[]
  pushes?: Push[]
  ice?: Area[]
  pipes?: Pipe[]
}

export interface Shot {
  angle: number
  /** 0–1 */
  power: number
  /** where the moving blocker was in its swing when the ball was struck (seconds) */
  phase: number
}

export type Ev =
  | { t: number; k: 'wall'; speed: number }
  | { t: number; k: 'bump'; speed: number }
  | { t: number; k: 'lip' }
  | { t: number; k: 'in' }
  | { t: number; k: 'splash' }
  /** into a pipe, and when it comes out */
  | { t: number; k: 'pipe'; until: number }

export interface Outcome {
  /** the ball's x, y at each screen frame */
  frames: Pt[]
  end: Pt
  events: Ev[]
  holed: boolean
  /** into the water: the ball goes back to where it was struck from */
  wet: boolean
}

export const speedOf = (power: number) => {
  const p = Math.max(0, Math.min(1, power))
  return MAX_SPEED * p * Math.sqrt(Math.sqrt(p)) // p to the 1.25
}

/** The blocker's two ends at time t. */
export function barAt(m: Mover, t: number): [Pt, Pt, Pt] {
  const k = 0.5 - 0.5 * cos((2 * Math.PI * t) / m.period)
  const cx = m.a[0] + (m.b[0] - m.a[0]) * k
  const cy = m.a[1] + (m.b[1] - m.a[1]) * k
  const a = m.angle ?? 0
  const hx = (cos(a) * m.len) / 2
  const hy = (sin(a) * m.len) / 2
  return [[cx - hx, cy - hy], [cx + hx, cy + hy], [cx, cy]]
}
/** how fast the blocker moves at time t */
function barVel(m: Mover, t: number): Pt {
  const w = (2 * Math.PI) / m.period
  const dk = 0.5 * w * sin(w * t)
  return [(m.b[0] - m.a[0]) * dk, (m.b[1] - m.a[1]) * dk]
}

/** Where a mover's bar is at time t, one-way ones included. */
export function moverAt(m: Mover, t: number): [Pt, Pt, Pt] {
  const at = t + (m.offset ?? 0)
  if (!m.oneWay) return barAt(m, at)
  const k = (((at / m.period) % 1) + 1) % 1
  const cx = m.a[0] + (m.b[0] - m.a[0]) * k
  const cy = m.a[1] + (m.b[1] - m.a[1]) * k
  const hx = (cos(m.angle ?? 0) * m.len) / 2
  const hy = (sin(m.angle ?? 0) * m.len) / 2
  return [[cx - hx, cy - hy], [cx + hx, cy + hy], [cx, cy]]
}
const moverVel = (m: Mover, t: number): Pt => (m.oneWay ? [(m.b[0] - m.a[0]) / m.period, (m.b[1] - m.a[1]) / m.period] : barVel(m, t + (m.offset ?? 0)))
export const spinAt = (s: Spinner, t: number) => (2 * Math.PI * t) / s.period
/** how hard a push blows at time t, 0–1 */
export const gustAt = (p: Push, t: number) => (p.gust ? Math.max(0, sin((2 * Math.PI * t) / p.gust)) : 1)

export const inArea = (a: Area, x: number, y: number, grow = 0) =>
  a.length === 4 ? x > a[0] - grow && x < a[0] + a[2] + grow && y > a[1] - grow && y < a[1] + a[3] + grow : dist(x - a[0], y - a[1]) < a[2] + grow

export function inPoly(poly: Pt[], x: number, y: number) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Every wall of a hole as a segment: the green's edges and the walls on it. */
export function wallsOf(h: Hole): [number, number, number, number][] {
  const out: [number, number, number, number][] = []
  for (let i = 0; i < h.green.length; i++) {
    const a = h.green[i]
    const b = h.green[(i + 1) % h.green.length]
    out.push([a[0], a[1], b[0], b[1]])
  }
  return out.concat(h.walls ?? [])
}

/** the nearest point to (x, y) on a segment */
export function nearest(s: readonly number[], x: number, y: number): Pt {
  const dx = s[2] - s[0]
  const dy = s[3] - s[1]
  const l2 = dx * dx + dy * dy
  const k = l2 ? Math.max(0, Math.min(1, ((x - s[0]) * dx + (y - s[1]) * dy) / l2)) : 0
  return [s[0] + dx * k, s[1] + dy * k]
}

const round = (v: number) => Math.round(v * 1e5) / 1e5

/** a wall, and the box a ball has to be in to touch it */
type Seg = [x1: number, y1: number, x2: number, y2: number, l: number, t: number, r: number, b: number]
const segCache = new WeakMap<Hole, Seg[]>()
const segsOf = (h: Hole) => {
  let s = segCache.get(h)
  const m = R + WALL
  if (!s) segCache.set(h, (s = wallsOf(h).map(([a, b, c, d]) => [a, b, c, d, Math.min(a, c) - m, Math.min(b, d) - m, Math.max(a, c) + m, Math.max(b, d) + m])))
  return s
}

/** somewhere a mover or a spinner will come by: a ball can't stop there for good */
const inTheWay = (h: Hole, x: number, y: number) =>
  (h.movers ?? []).some((m) => {
    const [hx, hy] = [(cos(m.angle ?? 0) * m.len) / 2, (sin(m.angle ?? 0) * m.len) / 2]
    const [a, b] = [m.a, m.b]
    // the edges of all the ground its bar passes over
    const edges = [[a[0] - hx, a[1] - hy, b[0] - hx, b[1] - hy], [a[0] + hx, a[1] + hy, b[0] + hx, b[1] + hy], [a[0] - hx, a[1] - hy, a[0] + hx, a[1] + hy], [b[0] - hx, b[1] - hy, b[0] + hx, b[1] + hy]]
    return edges.some((e) => dist(...sub(nearest(e, x, y), x, y)) < R + (m.half ?? BAR))
  }) ||
  (h.spinners ?? []).some((s) => dist(x - s.at[0], y - s.at[1]) < s.len / 2 + R + (s.half ?? BAR))
const sub = (p: Pt, x: number, y: number): Pt => [p[0] - x, p[1] - y]

/** Play a shot out from `from`. */
export function simulate(h: Hole, from: Pt, shot: Shot, keepFrames = true): Outcome {
  let [x, y] = from
  const sp = speedOf(shot.power)
  let vx = cos(shot.angle) * sp
  let vy = sin(shot.angle) * sp
  const segs = segsOf(h)
  const frames: Pt[] = [[x, y]]
  const events: Ev[] = []
  let holed = false
  let wet = false
  let t = 0
  let n = 0
  let overCup = false
  const alive = !!(h.movers || h.spinners || h.pushes || h.ice || h.pipes)

  while (t < MAX_TIME) {
    t += STEP
    n++
    if (alive)
      for (const p of h.pushes ?? [])
        if (inArea(p.area, x, y)) {
          const k = gustAt(p, shot.phase + t) * STEP
          vx += p.by[0] * k
          vy += p.by[1] * k
        }
    const s = dist(vx, vy)
    if (s === 0 && !(alive && inTheWay(h, x, y))) break
    if (s > 0) {
      const sandy = h.sand?.some((a) => inArea(a, x, y)) ?? false
      const icy = alive && !sandy && (h.ice?.some((a) => inArea(a, x, y)) ?? false)
      const ns = Math.max(0, s - (sandy ? SAND_DRAG : icy ? ICE_DRAG : DRAG) * STEP)
      vx *= ns / s
      vy *= ns / s
    }
    x += vx * STEP
    y += vy * STEP

    // walls
    for (const w of segs) {
      if (x <= w[4] || x >= w[6] || y <= w[5] || y >= w[7]) continue
      const [qx, qy] = nearest(w, x, y)
      const dx = x - qx
      const dy = y - qy
      const min = R + WALL
      if (Math.abs(dx) >= min || Math.abs(dy) >= min) continue
      const d = dist(dx, dy)
      if (d >= min || d === 0) continue
      const nx = dx / d
      const ny = dy / d
      x = qx + nx * min
      y = qy + ny * min
      const into = vx * nx + vy * ny
      if (into < 0) {
        events.push({ t, k: 'wall', speed: -into })
        vx -= (1 + WALL_BOUNCE) * into * nx
        vy -= (1 + WALL_BOUNCE) * into * ny
      }
    }
    // bumpers
    for (const [bx, by, br] of h.bumpers ?? []) {
      const dx = x - bx
      const dy = y - by
      const d = dist(dx, dy)
      const min = R + br
      if (d >= min || d === 0) continue
      const nx = dx / d
      const ny = dy / d
      x = bx + nx * min
      y = by + ny * min
      const into = vx * nx + vy * ny
      if (into < 0) {
        events.push({ t, k: 'bump', speed: -into })
        vx -= (1 + BUMPER_BOUNCE) * into * nx - BUMPER_KICK * nx
        vy -= (1 + BUMPER_BOUNCE) * into * ny - BUMPER_KICK * ny
        const v = dist(vx, vy)
        if (v > MAX_SPEED) (vx *= MAX_SPEED / v), (vy *= MAX_SPEED / v)
      }
    }
    if (alive) {
      // what moves: a bar, and how fast the bit of it that was touched is going
      const hit = (a: Pt, b: Pt, half: number, vel: (q: Pt) => Pt, along: Pt | null) => {
        const [qx, qy] = nearest([a[0], a[1], b[0], b[1]], x, y)
        const dx = x - qx
        const dy = y - qy
        const d = dist(dx, dy)
        const min = R + half
        if (d >= min || d === 0) return
        const [ox, oy] = [x, y]
        let nx = dx / d
        let ny = dy / d
        x = qx + nx * min
        y = qy + ny * min
        if (along && segs.some((w) => dist(...sub(nearest(w, x, y), x, y)) < R + WALL - 0.002)) {
          // caught between it and a wall: it squirts out sideways
          const side = dx * -along[1] + dy * along[0] < 0 ? -1 : 1
          nx = -along[1] * side
          ny = along[0] * side
          const k = min - ((ox - qx) * nx + (oy - qy) * ny)
          x = ox + nx * k
          y = oy + ny * k
        }
        const [wx, wy] = vel([qx, qy])
        const into = (vx - wx) * nx + (vy - wy) * ny
        if (into >= 0) return
        events.push({ t, k: 'wall', speed: -into })
        vx -= (1 + WALL_BOUNCE) * into * nx
        vy -= (1 + WALL_BOUNCE) * into * ny
        const v = dist(vx, vy)
        if (v > MAX_SPEED) (vx *= MAX_SPEED / v), (vy *= MAX_SPEED / v)
      }
      const pt = shot.phase + t
      for (const m of h.movers ?? []) {
        const [a, b, c] = moverAt(m, pt)
        const far = m.len / 2 + (m.half ?? BAR) + R
        if (Math.abs(x - c[0]) > far || Math.abs(y - c[1]) > far) continue
        const l = dist(m.b[0] - m.a[0], m.b[1] - m.a[1]) || 1
        hit(a, b, m.half ?? BAR, () => moverVel(m, pt), [(m.b[0] - m.a[0]) / l, (m.b[1] - m.a[1]) / l])
      }
      for (const sp of h.spinners ?? []) {
        const far = sp.len / 2 + (sp.half ?? BAR) + R
        if (Math.abs(x - sp.at[0]) > far || Math.abs(y - sp.at[1]) > far) continue
        const w = (2 * Math.PI) / sp.period
        for (let i = 0; i < sp.arms; i++) {
          const a = spinAt(sp, pt) + (i * Math.PI) / 2
          const [ex, ey] = [(cos(a) * sp.len) / 2, (sin(a) * sp.len) / 2]
          hit([sp.at[0] - ex, sp.at[1] - ey], [sp.at[0] + ex, sp.at[1] + ey], sp.half ?? BAR, (q) => [-w * (q[1] - sp.at[1]), w * (q[0] - sp.at[0])], null)
        }
      }
      const pipe = h.pipes?.find((p) => dist(x - p.from[0], y - p.from[1]) < p.r)
      if (pipe) {
        const v = Math.max(PIPE_OUT[0], Math.min(PIPE_OUT[1], dist(vx, vy) * 0.6))
        events.push({ t, k: 'pipe', until: t + PIPE_TIME })
        const steps = Math.round(PIPE_TIME / STEP)
        for (let i = 1; i <= steps; i++) {
          n++
          if (keepFrames && n % STEPS_PER_FRAME === 0) frames.push([x + ((pipe.to[0] - x) * i) / steps, y + ((pipe.to[1] - y) * i) / steps])
        }
        t += steps * STEP
        ;[x, y] = pipe.to
        vx = cos(pipe.out) * v
        vy = sin(pipe.out) * v
      }
    }
    // water: back where it came from
    if (h.water?.some((a) => inArea(a, x, y))) {
      events.push({ t, k: 'splash' })
      wet = true
      if (keepFrames) frames.push([x, y])
      break
    }
    // the cup
    const dc = dist(x - h.cup[0], y - h.cup[1])
    if (dc < CUP) {
      const v = dist(vx, vy)
      if (v < CAPTURE) {
        holed = true
        events.push({ t, k: 'in' })
        x = h.cup[0]
        y = h.cup[1]
        if (keepFrames) frames.push([x, y])
        break
      }
      if (!overCup) {
        overCup = true
        events.push({ t, k: 'lip' })
        vx *= LIP
        vy *= LIP
      }
    } else overCup = false

    if (keepFrames && n % STEPS_PER_FRAME === 0) frames.push([x, y])
  }
  if (keepFrames) frames.push([x, y])
  const end: Pt = wet ? [from[0], from[1]] : [round(x), round(y)]
  return { frames, end, events, holed, wet }
}
