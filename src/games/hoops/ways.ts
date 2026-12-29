import { FIRE, FLIGHT, OPEN, bestHold, golden, went, type Gold, type Guard, type Run, type Seat, type Took } from './engine'

/*
 * Where everybody and every ball is, worked out from the runs: the 3D court (board3d) and the flat one both draw this.
 * Metres. The hoop's over the middle (x 0, z 0), the players between it and you (+z); seat 0 has the left half.
 */

export const RIM = { y: 3, r: 0.42 }
/** the front of the board, its bottom and its top */
export const BOARD = { z: -0.56, y0: 2.82, y1: 4.2, w: 2.3 }
export const BALL = 0.2
/** the best jump, feet off the ground */
const JUMP = 0.62
/** how high over the feet the ball leaves the hands */
const HANDS = 1.86

export interface View {
  seed: number
  mine: Seat
  /** each player's own clock (theirs runs a little behind online), and their run so far */
  t: [number, number]
  runs: [Run, Run]
  /** who took the last game, while there's a break; null otherwise */
  cheer: Seat | -1 | null
  /** the golden balls so far */
  golds: Gold[]
}
export type V3 = [number, number, number]

export interface Act {
  at: [number, number]
  /** feet off the ground, and how far the knees are bent (0 to 1) */
  up: number
  dip: number
  kind: 'ready' | 'hold' | 'after' | 'run' | 'cheer' | 'sulk'
  /** how far through what they're doing */
  k: number
  /** the last shot, and how long ago it left their hands (ms) */
  last: Took | null
  since: number
  /** a ball in their hands (or bouncing beside them): how high, how far in front of them */
  held: { y: number; f: number } | null
  /** a ball on its way */
  ball: V3 | null
  hot: boolean
  /** the one in their hands, and the one on its way, are golden */
  gold: [boolean, boolean]
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a: number, b: number, u: number) => a + (b - a) * u
const soft = (u: number) => clamp(u) ** 2 * (3 - 2 * clamp(u))
export const sideOf = (s: Seat) => (s ? 1 : -1)

/** how far they've crouched, then risen, `h` ms into a hold that's best let go at `best` */
function rise(h: number, best: number) {
  const low = best * 0.32
  if (h < low) return { up: 0, dip: Math.sin((h / low) * Math.PI * 0.5) }
  const q = (h - low) / (best - low)
  return { up: q <= 1 ? JUMP * Math.sin((q * Math.PI) / 2) : JUMP * Math.max(0.1, 1 - ((q - 1) * 1.5) ** 2), dip: Math.max(0, 1 - q * 3) }
}

/** falling from `h` for `s` seconds, already going down at `v`, with bounces that die away */
function drop(h: number, s: number, v = 0) {
  const g = 9.8
  let e = h - BALL
  let q = s
  let v0 = -v
  for (let k = 0; k < 4; k++) {
    const dur = (v0 + Math.sqrt(v0 * v0 + 2 * g * Math.max(0, e))) / g
    if (q < dur) return BALL + e + v0 * q - (g * q * q) / 2
    q -= dur
    v0 = Math.abs(v0 - g * dur) * 0.62
    e = 0
  }
  return BALL
}

/** the ball `s` ms after it left the hands at `from` (x given as if on the right-hand side) */
function flight(k: Took, from: V3, s: number): V3 {
  const arc = 0.85 + 0.12 * k.spot.far
  const throwTo = (to: V3, u: number, high = arc): V3 => [lerp(from[0], to[0], u), lerp(from[1], to[1], u) + 4 * high * u * (1 - u), lerp(from[2], to[2], u)]
  const u = s / FLIGHT
  if (k.out === 'block') {
    // slapped down, out to their own side
    const hit: V3 = [from[0] - 0.05, from[1] + 0.3, from[2] - 0.5]
    if (s < 90) return throwTo(hit, s / 90, 0)
    const w = (s - 90) / 1000
    return [hit[0] + w * 2.6, drop(hit[1], w, 2.5), hit[2] + w * 1.1]
  }
  const after = (s - FLIGHT) / 1000
  if (went(k.out)) {
    if (after >= 0) return [0, drop(RIM.y, after, 2.2), after < 0.25 ? 0 : (after - 0.25) * 0.8]
    if (k.out === 'clean') return throwTo([0, RIM.y, 0], u)
    // a little early: up off the front of the rim and in. A little late: in off the board
    const hit: V3 = k.off < 0 ? [0.1, RIM.y + BALL, RIM.r] : [0.16, RIM.y + 0.5, BOARD.z + BALL]
    const at = 0.8
    if (u < at) return throwTo(hit, u / at)
    const w = (u - at) / (1 - at)
    return [lerp(hit[0], 0, w), lerp(hit[1], RIM.y, w) + (k.off < 0 ? 0.34 : 0.1) * 4 * w * (1 - w), lerp(hit[2], 0, w)]
  }
  if (k.out === 'short') {
    // falls away in front of the hoop: a wild one doesn't get near
    const to: V3 = [0.05, RIM.y - 0.35, clamp(-k.off / 160, 0.5, 1.5) + RIM.r]
    return u < 1 ? throwTo(to, u) : [to[0], drop(to[1], after, 3), to[2] - after * 0.5]
  }
  const front = k.off < 0
  const hit: V3 = k.out === 'long' ? [0.35, RIM.y + 0.95, BOARD.z + BALL] : front ? [0.12, RIM.y + BALL * 0.8, RIM.r] : [0.14, RIM.y + BALL * 0.8, -RIM.r]
  if (u < 1) return throwTo(hit, u)
  // off the iron, or the board, up and away to your own side
  const pop = k.out === 'long' ? 0.6 : 2.6
  return [hit[0] + after * 1.5, drop(hit[1], after, -pop), hit[2] + after * (k.out === 'long' ? 2.2 : front ? 1.5 : 0.9)]
}

/** One player at this moment. */
export function act(v: View, seat: Seat): Act {
  const run = v.runs[seat]
  const t = v.t[seat]
  const m = sideOf(seat)
  const last = run.took.at(-1) ?? null
  const since = last ? t - last.u : Infinity
  const a: Act = { at: [m * run.turn.home.x, run.turn.home.z], up: 0, dip: 0, kind: 'ready', k: 0, last, since, held: null, ball: null, hot: run.ride >= FIRE, gold: [golden(v.golds, t), !!last && golden(v.golds, last.u)] }
  if (v.cheer !== null) {
    a.kind = v.cheer === seat ? 'cheer' : v.cheer === -1 ? 'ready' : 'sulk'
    return a
  }
  // the ball already on its way
  if (last && since < 1700) {
    const r = rise(last.u - last.d, last.best)
    const b = flight(last, [last.spot.x - 0.1, HANDS + r.up, last.spot.z - 0.25], since)
    a.ball = [b[0] * m, b[1], b[2]]
    if (since < FLIGHT + 60) {
      a.kind = 'after'
      a.at = [m * last.spot.x, last.spot.z]
      a.up = Math.max(0, r.up * (1 - (since / 260) ** 2))
      a.k = since / FLIGHT
      return a
    }
    if (t < last.free) {
      // over to where the next one's from
      const u = (since - FLIGHT - 60) / (last.free - last.u - FLIGHT - 60)
      const e = soft(u)
      a.kind = 'run'
      a.k = u
      a.at = [m * lerp(last.spot.x, last.next.x, e), lerp(last.spot.z, last.next.z, e)]
      if (since > last.free - last.u - 260) a.held = { y: 1.15, f: 0.42 }
      return a
    }
  }
  if (run.hold !== null && run.spot) {
    const best = bestHold(run.spot, run.ride)
    // a step in, or a step back, as they crouch
    a.at[1] = lerp(run.turn.home.z, run.spot.z, soft(run.hold / (best * 0.4)))
    const r = rise(run.hold, best)
    a.kind = 'hold'
    a.k = run.hold / best
    a.up = r.up
    a.dip = r.dip
    // from the chest to over the head
    const lift = soft((a.k - 0.3) / 0.5)
    a.held = { y: lerp(1.05 - 0.2 * r.dip, HANDS, lift) + r.up, f: lerp(0.42, 0.25, lift) }
    return a
  }
  // bouncing it while they wait
  const wait = Math.max(0, t < 0 ? -t : t - (last?.free ?? 0))
  if (run.faked >= 0 && t - run.faked < 240) {
    // selling it: the ball goes up, and they don't
    a.held = { y: 1.62, f: 0.36 }
    return a
  }
  a.held = { y: 0.28 + 0.72 * Math.abs(Math.cos((wait / 330) * Math.PI * 0.5)) ** 0.7, f: 0.42 }
  return a
}

/** The defender on a player's side, if there is one. */
export interface Block {
  at: [number, number]
  up: number
  kind: 'run' | 'guard' | 'leap' | 'off'
  k: number
  /** where they're running (x, z), for the way they face */
  way: [number, number]
}
/** waiting under the hoop, off to the side */
const BENCH: [number, number] = [3.7, -0.9]
export function block(v: View, seat: Seat, a: Act): Block | null {
  if (v.cheer !== null) return null
  const run = v.runs[seat]
  const t = v.t[seat]
  const m = sideOf(seat)
  const { last } = a
  /** right in front of them, a little to the outside so you see both */
  const front = (x: number, z: number): [number, number] => {
    const d = Math.hypot(x, z)
    return [x - (x / d) * 0.8 + m * 0.88, z - (z / d) * 0.8]
  }
  const bench: [number, number] = [m * BENCH[0], BENCH[1]]
  const between = (p: [number, number], q: [number, number], u: number): [number, number] => [lerp(p[0], q[0], u), lerp(p[1], q[1], u)]
  /** fooled: up in the air and past them */
  const fooled = (g: Guard, at: [number, number]): Block => {
    const s = t - g.fell
    const past: [number, number] = [at[0] + m * 0.95, at[1] + 0.25]
    const back = soft((t - (g.open - 330)) / 330)
    return { at: between(between(at, past, soft(s / 380)), at, back), up: s < 620 ? 0.95 * Math.sin((s / 620) * Math.PI) : 0, kind: s < 620 ? 'leap' : back > 0 ? 'run' : 'off', k: s / OPEN, way: [-m, 0] }
  }
  // the one who's just had their go: a hand on it or not, then off
  const g0 = last?.guard
  if (last && g0 && last.u > g0.at - 200 && a.since < 1500) {
    const at = front(m * last.spot.x, last.spot.z)
    const leave = (a.since - 620) / 800
    if (leave < 0) return last.out === 'block' ? { at, up: 0.62 * Math.sin(clamp((a.since + 110) / 620) * Math.PI), kind: 'leap', k: 1, way: [0, 1] } : g0.fell >= 0 ? fooled({ ...g0, open: Infinity }, at) : { at, up: 0, kind: 'guard', k: 0, way: [0, 1] }
    return leave < 1 ? { at: between(at, bench, soft(leave)), up: 0, kind: 'run', k: leave * 1.6, way: [bench[0] - at[0], bench[1] - at[1]] } : null
  }
  const g = run.guard
  if (!g || t < 0) return null
  const at = front(...a.at)
  if (g.fell >= 0 && t < g.open) return fooled(g, at)
  // coming over, in plain sight, from the moment the last ball's gone through
  const from = last ? last.u + FLIGHT + 60 : 0
  const u = (t - from) / Math.max(1, g.at - from)
  if (u < 0) return null
  if (u < 1) return { at: between(bench, at, u), up: 0, kind: 'run', k: u * 1.6, way: [at[0] - bench[0], at[1] - bench[1]] }
  return { at, up: 0, kind: 'guard', k: 0, way: [0, 1] }
}

/* ── the flat court's camera (the 3D one stands in the same place) ── */
export const EYE = { y: 3.9, z: 12.2 }
export const LOOK_Y = 1.45
/** half of what has to fit across, this far in front of the camera; and the least it sees up and down */
const NEED = 2.55 / (EYE.z - 5.1)
/** the slope of half the view, up and down, for a place this shape */
export const half = (aspect: number) => Math.max(NEED / aspect, 0.35)
const TILT = Math.atan2(EYE.y - LOOK_Y, EYE.z)
/** where a spot is in the view, from −1 to 1 each way (y up), and how big a metre is there */
export function project(aspect: number, x: number, y: number, z: number) {
  const dz = EYE.z - z
  const dy = y - EYE.y
  const deep = dz * Math.cos(TILT) - dy * Math.sin(TILT)
  const h = half(aspect)
  return { x: x / deep / h / aspect, y: (dy * Math.cos(TILT) + dz * Math.sin(TILT)) / deep / h, m: 1 / deep / h }
}
