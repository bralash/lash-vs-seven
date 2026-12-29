import type { Level } from '../../match/bot'

/*
 * Hoops, a race against one clock. Hold to crouch and jump, let go near the top of the jump to shoot. Both players
 * shoot at the same hoop for 45 seconds, each on their own phone and their own half, from the same spots in the same
 * order: a basket moves you on to the next spot, a miss leaves you where you are.
 *
 * A run is nothing but its seed and its shots (when each was started, and how long it was held), so either phone can
 * replay either run: online each shot is sent as it leaves the hands, and the other phone works out the rest.
 */

export type Seat = 0 | 1

/** how long a game lasts (ms). A ball in the air at the buzzer still counts */
export const LEN = 45_000
/** from the hands to the hoop */
export const FLIGHT = 760
/** from letting go to the next ball: after a basket (you run to the next spot), and after a miss */
export const FREE_IN = 1250
export const FREE_OUT = 900
/** a tap shorter than this isn't a shot */
export const MIN_HOLD = 120
/** held this long past the best moment, the ball goes anyway */
export const OVER = 240
/** this many baskets in a row and you're on fire: every basket's worth one more, until you miss */
export const FIRE = 3

/* ── the spots ── */

export interface Spot {
  /** metres from the middle (to your own side), from the hoop back towards the camera, and to the hoop */
  x: number
  z: number
  far: number
  pts: 1 | 2 | 3
  /** how far off the best moment still goes in, and still goes in clean (ms) */
  good: number
  clean: number
}

const RANGES = [
  { pts: 1, far: 2.5, good: 95, clean: 34 },
  { pts: 2, far: 3.8, good: 78, clean: 29 },
  { pts: 3, far: 5.1, good: 62, clean: 25 },
] as const

/** a small seeded random (mulberry32) */
function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const made = new Map<string, Spot[]>()
/** The spot after `k` baskets. They come in threes, one of each distance; the first is always close in. */
export function spotAt(seed: number, k: number): Spot {
  const set = Math.floor(k / 3)
  const key = `${seed}:${set}`
  let three = made.get(key)
  if (!three) {
    const r = rng(seed ^ Math.imul(set + 1, 0x9e3779b1))
    const order = [0, 1, 2]
    if (set) for (let i = 2; i > 0; i--) {
      const j = Math.floor(r() * (i + 1))
      ;[order[i], order[j]] = [order[j], order[i]]
    }
    three = order.map((i) => {
      const { far, ...rest } = RANGES[i]
      const x = 0.85 + r() * 0.9
      return { ...rest, far, x, z: Math.sqrt(far * far - x * x) }
    })
    if (made.size > 200) made.clear()
    made.set(key, three)
  }
  return three[k % 3]
}

/** the hotter you are, the quicker you go up */
export const pace = (streak: number) => 1 - 0.035 * Math.min(8, streak)
/** how long to hold from here (ms): longer from further out */
export const bestHold = (s: Spot, streak: number) => (300 + 88 * s.far) * pace(streak)

/* ── a run ── */

/** started, and let go (ms into the run) */
export interface Shot {
  d: number
  u: number
}
export type Out = 'clean' | 'in' | 'rim' | 'short' | 'long'
export interface Took extends Shot {
  spot: Spot
  /** the spot it moves you on to */
  next: Spot
  /** the best moment, and how far off it (− early, + late) */
  best: number
  off: number
  out: Out
  pts: number
  /** on fire as it left the hands */
  hot: boolean
  /** baskets in a row, with this one */
  row: number
  /** when the next ball's ready */
  free: number
}
export const went = (o: Out) => o === 'clean' || o === 'in'

export interface Run {
  /** what's gone through the hoop by now */
  score: number
  took: Took[]
  baskets: number
  clean: number
  /** in a row now (as far as the shots already taken go), and the most */
  row: number
  bestRow: number
  /** where you stand, and from when you can shoot */
  spot: Spot
  free: number
  /** how long the shot now on its way up has been held, if there is one */
  hold: number | null
}

/** A run replayed from its shots, up to `until` ms into it. */
export function simulate(seed: number, shots: readonly Shot[], until: number): Run {
  const run: Run = { score: 0, took: [], baskets: 0, clean: 0, row: 0, bestRow: 0, spot: spotAt(seed, 0), free: 0, hold: null }
  let k = 0
  for (const s of shots) {
    if (s.d < run.free || s.d >= LEN) continue
    if (s.d > until) break
    const { spot } = run
    const best = bestHold(spot, run.row)
    const hold = Math.min(s.u - s.d, best + OVER)
    const u = s.d + hold
    if (u > until) {
      run.hold = until - s.d
      break
    }
    if (hold < MIN_HOLD || u > LEN) continue
    const off = hold - best
    const p = pace(run.row)
    const miss = Math.abs(off)
    const out: Out = miss <= spot.clean * p ? 'clean' : miss <= spot.good * p ? 'in' : miss <= (spot.good + 45) * p ? 'rim' : off < 0 ? 'short' : 'long'
    const hot = run.row >= FIRE
    const ok = went(out)
    const pts = ok ? spot.pts + (out === 'clean' ? 1 : 0) + (hot ? 1 : 0) : 0
    run.row = ok ? run.row + 1 : 0
    if (ok) run.spot = spotAt(seed, ++k)
    run.free = u + (ok ? FREE_IN : FREE_OUT)
    run.took.push({ d: s.d, u, spot, next: run.spot, best, off, out, pts, hot, row: run.row, free: run.free })
    if (u + FLIGHT > until) continue
    run.score += pts
    if (ok) run.baskets++
    if (out === 'clean') run.clean++
    run.bestRow = Math.max(run.bestRow, run.row)
  }
  return run
}

/** Who takes the game once every ball has landed: more points, then more clean ones. Level on both is played again (-1). */
export function decide(a: Run, b: Run): Seat | -1 {
  const d = a.score - b.score || a.clean - b.clean
  return d === 0 ? -1 : d > 0 ? 0 : 1
}

/** a shot as one number, the way it's sent */
export const pack = (s: Shot) => Math.round(s.d) * 2000 + Math.min(1999, Math.round(s.u - s.d))
export const unpack = (n: number): Shot => ({ d: Math.floor(n / 2000), u: Math.floor(n / 2000) + (n % 2000) })

/* ── the match ── */

export interface HoopsLive {
  /** the game in play, from 1 */
  g: number
  seed: number
  /** server time it starts (0 = not yet set) */
  start: number
  wins: [number, number]
  /** shots per game and seat: runs/g3/s1/k12 (written by each phone as it shoots) */
  runs?: Record<string, Partial<Record<'s0' | 's1', Record<string, number>>>>
  /** the game just played */
  last?: { g: number; scores: [number, number]; clean: [number, number]; winner: Seat | -1 } | null
  /** across the match: best score, most in a row, most clean ones in a game, per seat (for feats and the card) */
  top?: [number, number]
  chain?: [number, number]
  nets?: [number, number]
  result?: { winner: Seat } | null
}

/** between a game's end and the next start, and before the very first */
export const BREAK_MS = 4200
export const FIRST_MS = 3000

const newSeed = () => Math.floor(Math.random() * 2 ** 31)

export function freshLive(): HoopsLive {
  return { g: 1, seed: newSeed(), start: 0, wins: [0, 0], runs: {}, last: null, top: [0, 0], chain: [0, 0], nets: [0, 0], result: null }
}

/** a seat's shots for a game, from the state */
export function shotsOf(l: HoopsLive, g: number, seat: Seat): Shot[] {
  const m = l.runs?.[`g${g}`]?.[seat ? 's1' : 's0']
  return m ? Object.values(m).sort((x, y) => x - y).map(unpack) : []
}

/** a game settled: the score, the next game (or the match) */
export function settle(l: HoopsLive, g: number, runs: [Run, Run], need: number, now: number): HoopsLive | undefined {
  if (l.result || l.g !== g) return undefined
  const winner = decide(...runs)
  const wins: [number, number] = [...l.wins]
  if (winner !== -1) wins[winner]++
  const most = (was: [number, number] | undefined, of: (r: Run) => number) => [0, 1].map((i) => Math.max(was?.[i] ?? 0, of(runs[i]))) as [number, number]
  const done = winner !== -1 && wins[winner] >= need
  return {
    g: g + 1,
    seed: newSeed(),
    start: done ? 0 : now + BREAK_MS,
    wins,
    runs: {},
    last: { g, scores: [runs[0].score, runs[1].score], clean: [runs[0].clean, runs[1].clean], winner },
    top: most(l.top, (r) => r.score),
    chain: most(l.chain, (r) => r.bestRow),
    nets: most(l.nets, (r) => r.clean),
    result: done ? { winner: winner as Seat } : null,
  }
}

/* ── Ops ── */

/** how far off her timing tends to be, and how long she takes to get going (ms) */
export const OPS: Record<Level, { off: number; wait: number }> = { easy: { off: 92, wait: 620 }, medium: { off: 60, wait: 360 }, hard: { off: 36, wait: 190 } }

/** Ops' shots for a whole game, worked out at the start. */
export function opsShots(seed: number, level: Level, rand: () => number = Math.random): Shot[] {
  const { off, wait } = OPS[level]
  const shots: Shot[] = []
  for (;;) {
    const r = simulate(seed, shots, Infinity)
    const d = Math.round(Math.max(r.free, 250) + wait * (0.5 + rand()))
    const slip = Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand()) * off
    const u = Math.round(d + Math.max(MIN_HOLD + 40, bestHold(r.spot, r.row) + slip))
    if (u > LEN) return shots
    shots.push({ d, u })
  }
}
