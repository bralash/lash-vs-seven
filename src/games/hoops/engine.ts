import type { Level } from '../../match/bot'

/*
 * Hoops, a race against one clock. Hold to crouch and jump, let go near the top of the jump to shoot. Both players
 * shoot at the same hoop for 45 seconds, each on their own phone and their own half, with the same choices in the same
 * order.
 *
 * Every shot is a choice: step in close (easy, and it banks your pot), or step back (harder, and it only makes the pot
 * grow). A miss, a block or the buzzer and the pot's gone. Now and then a defender comes over: a quick tap fakes them
 * into jumping, and you shoot before they're back. A few times a game there's a golden ball, for whoever scores first.
 *
 * A run is nothing but its seed and its shots (when each was started, how long it was held, and from which side), so
 * either phone can replay either run: online each shot is sent as it leaves the hands, and the other phone works out
 * the rest. Only the golden ball needs both runs (`golds`).
 */

export type Seat = 0 | 1

/** how long a game lasts (ms). A ball in the air at the buzzer still counts */
export const LEN = 45_000
/** from the hands to the hoop */
export const FLIGHT = 760
/** from letting go to the next ball: after a basket (you run to the next spot), and after a miss */
export const FREE_IN = 1250
export const FREE_OUT = 1060
/** let go sooner than this and it's a tap: a fake, not a shot */
export const MIN_HOLD = 190
/** held this long past the best moment, the ball goes anyway */
export const OVER = 240
/** every far basket riding in the pot makes the next one worth one more, up to this many more; and with this many you're on fire */
export const MORE = 5
export const FIRE = 3
/** a defender who's jumped at a fake is out of the way this long */
export const OPEN = 1400
/** what a golden ball's worth (straight onto the score), and how long it waits for somebody */
export const GOLD = 5
export const GOLD_FOR = 8000

/* ── the spots ── */

export interface Spot {
  /** metres from the middle (to your own side), from the hoop back towards the camera, and to the hoop */
  x: number
  z: number
  far: number
  pts: number
  /** how far off the best moment still goes in, and still goes in clean (ms) */
  good: number
  clean: number
}
/** close in, which banks the pot, or from further out, which only adds to it */
export type Side = 'near' | 'far'
/** what's on offer after so many baskets: where you wait, the two places to shoot from, and the defender if there is one */
export interface Turn {
  home: { x: number; z: number }
  near: Spot
  far: Spot
  /** how long after the ball's ready the defender gets there (ms), or null for nobody */
  guard: number | null
}

const NEAR = [
  { pts: 1, far: 2.4, good: 95, clean: 34 },
  { pts: 2, far: 3, good: 80, clean: 30 },
] as const
const FAR = [
  { pts: 2, far: 4, good: 76, clean: 28 },
  { pts: 3, far: 4.7, good: 62, clean: 25 },
  { pts: 4, far: 5.3, good: 50, clean: 21 },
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

const made = new Map<string, Turn[]>()
/** What's on offer after `k` baskets. They come in fours, each with one defender (never among the first three). */
export function turnAt(seed: number, k: number): Turn {
  const set = Math.floor(k / 4)
  const key = `${seed}:${set}`
  let four = made.get(key)
  if (!four) {
    const r = rng(seed ^ Math.imul(set + 1, 0x9e3779b1))
    const guarded = set ? Math.floor(r() * 4) : 3
    four = [0, 1, 2, 3].map((i) => {
      const x = 0.85 + r() * 0.8
      const at = <T extends { far: number }>(p: T) => ({ ...p, x, z: Math.sqrt(p.far * p.far - x * x) })
      const near = at(NEAR[r() < 0.7 ? 0 : 1])
      const far = at(FAR[Math.floor(r() * 3)])
      // some are there as you are; some you can still beat, if you're quick
      const late = r() < 0.5 ? 0 : 420 + r() * 260
      return { home: { x, z: (near.z + far.z) / 2 }, near, far, guard: i === guarded ? Math.round(late) : null }
    })
    if (made.size > 200) made.clear()
    made.set(key, four)
  }
  return four[k % 4]
}

/** the more you've got riding, the quicker you go up */
export const pace = (ride: number) => 1 - 0.035 * Math.min(8, ride)
/** how long to hold from here (ms): longer from further out */
export const bestHold = (s: Spot, ride: number) => Math.round((300 + 88 * s.far) * pace(ride))

/** what a basket from here is worth with this much riding, before any swish */
export const worth = (s: Spot, side: Side, ride: number) => s.pts + (side === 'far' ? Math.min(MORE, ride) : 0)

/* ── a run ── */

/** started, and let go (ms into the run), and where from */
export interface Shot {
  d: number
  u: number
  side: Side
}
export type Out = 'clean' | 'in' | 'rim' | 'short' | 'long' | 'block'
/** the defender at this turn: when they get to you, when they last jumped at a fake, and until when that leaves you open */
export interface Guard {
  at: number
  fell: number
  open: number
}
export interface Took extends Shot {
  spot: Spot
  /** where you wait for the next ball */
  next: Turn['home']
  /** the best moment, and how far off it (− early, + late) */
  best: number
  off: number
  out: Out
  pts: number
  /** what it put on the score: the whole pot and itself, from close in */
  banked: number
  /** the pot after it, and what a miss threw away */
  pot: number
  lost: number
  /** on fire as it left the hands */
  hot: boolean
  /** baskets in a row, with this one; and the far ones riding in the pot before it */
  row: number
  ride: number
  /** the defender it was taken against */
  guard: Guard | null
  /** when the next ball's ready */
  free: number
}
export const went = (o: Out) => o === 'clean' || o === 'in'

export interface Run {
  /** what's been banked by now (golden balls aren't in it: see `tally`), and what's riding */
  score: number
  pot: number
  took: Took[]
  baskets: number
  clean: number
  /** in a row now (as far as the shots already taken go), and the most; and the far ones riding in the pot */
  row: number
  bestRow: number
  ride: number
  /** what's on offer, and from when you can shoot */
  turn: Turn
  free: number
  guard: Guard | null
  /** when you last faked */
  faked: number
  /** how long the shot now on its way up has been held, and from where, if there is one */
  hold: number | null
  spot: Spot | null
}

/** a shot let go now would be blocked */
export const covered = (g: Guard | null, t: number) => !!g && t >= g.at && t >= g.open

/** A run replayed from its shots, up to `until` ms into it. */
export function simulate(seed: number, shots: readonly Shot[], until: number): Run {
  let k = 0
  const come = (turn: Turn, free: number): Guard | null => (turn.guard === null ? null : { at: free + turn.guard, fell: -1, open: -1 })
  const run: Run = { score: 0, pot: 0, took: [], baskets: 0, clean: 0, row: 0, bestRow: 0, ride: 0, turn: turnAt(seed, 0), free: 0, guard: null, faked: -1, hold: null, spot: null }
  run.guard = come(run.turn, 0)
  let pot = 0
  for (const s of shots) {
    if (s.d < run.free || s.d >= LEN) continue
    if (s.d > until) break
    const { turn } = run
    const spot = turn[s.side]
    const { ride } = run
    const best = bestHold(spot, ride)
    const hold = Math.min(s.u - s.d, best + OVER)
    const u = s.d + hold
    if (u > until) {
      run.hold = until - s.d
      run.spot = spot
      break
    }
    if (hold < MIN_HOLD) {
      run.faked = u
      if (covered(run.guard, u)) run.guard = { ...run.guard!, fell: u, open: u + OPEN }
      continue
    }
    if (u > LEN) continue
    const off = hold - best
    const p = pace(ride)
    const miss = Math.abs(off)
    const out: Out = covered(run.guard, u) ? 'block' : miss <= spot.clean * p ? 'clean' : miss <= spot.good * p ? 'in' : miss <= (spot.good + 45) * p ? 'rim' : off < 0 ? 'short' : 'long'
    const hot = ride >= FIRE
    const ok = went(out)
    const pts = ok ? worth(spot, s.side, ride) + (out === 'clean' ? 1 : 0) : 0
    const banked = ok && s.side === 'near' ? pot + pts : 0
    const lost = ok ? 0 : pot
    pot = ok && !banked ? pot + pts : 0
    run.row = ok ? run.row + 1 : 0
    run.ride = ok && !banked ? ride + 1 : 0
    run.free = u + (ok ? FREE_IN : FREE_OUT)
    const { guard } = run
    // they've had their go, whatever came of it
    run.guard = null
    if (ok) {
      run.turn = turnAt(seed, ++k)
      run.guard = come(run.turn, run.free)
    }
    run.took.push({ d: s.d, u, side: s.side, spot, next: run.turn.home, best, off, out, pts, banked, pot, lost, hot, row: run.row, ride, guard, free: run.free })
    if (u + FLIGHT > until) continue
    run.score += banked
    run.pot = pot
    if (ok) run.baskets++
    if (out === 'clean') run.clean++
    run.bestRow = Math.max(run.bestRow, run.row)
  }
  return run
}

/* ── the golden ball ── */

export interface Gold {
  /** when it came, and when it was over: a golden shot landed, or nobody managed one */
  at: number
  end: number
  /** who got it (both, if they let go in the very same instant) */
  who: Seat[]
}

/** when the golden balls come: two or three a game, spread out, never right at the end */
export function goldTimes(seed: number): number[] {
  const r = rng(seed ^ 0x601db411)
  const all = [8500, 20_500, 32_500].map((t) => Math.round(t + r() * 3500))
  if (r() < 0.5) all.splice(Math.floor(r() * 3), 1)
  return all
}

/** The golden balls so far. Whoever lets a basket go first while one's on takes it, once it's landed. */
export function golds(seed: number, runs: readonly [Run, Run], until: number): Gold[] {
  return goldTimes(seed)
    .filter((at) => at <= until)
    .map((at) => {
      const first = runs.map((r) => r.took.find((k) => went(k.out) && k.u >= at && k.u < at + GOLD_FOR)?.u ?? Infinity)
      const u = Math.min(...first)
      if (u + FLIGHT > until) return { at, end: u === Infinity ? at + GOLD_FOR : u + FLIGHT, who: [] }
      return { at, end: u + FLIGHT, who: ([0, 1] as Seat[]).filter((s) => first[s] === u) }
    })
}
export const golden = (all: readonly Gold[], t: number) => all.some((g) => t >= g.at && t < g.end)
/** a seat's golden balls */
export const goldsOf = (all: readonly Gold[], seat: Seat) => all.filter((g) => g.who.includes(seat)).length

/** What each has on the board: what they've banked, and their golden balls. */
export function tally(seed: number, runs: readonly [Run, Run], until: number): [number, number] {
  const all = golds(seed, runs, until)
  return [runs[0].score + GOLD * goldsOf(all, 0), runs[1].score + GOLD * goldsOf(all, 1)]
}

/** Who takes the game once every ball has landed: more points, then more clean ones. Level on both is played again (-1). */
export function decide([a, b]: readonly [number, number], runs: readonly [Run, Run]): Seat | -1 {
  const d = a - b || runs[0].clean - runs[1].clean
  return d === 0 ? -1 : d > 0 ? 0 : 1
}

/** a shot as one number, the way it's sent */
export const pack = (s: Shot) => Math.round(s.d) * 4000 + (s.side === 'far' ? 2000 : 0) + Math.min(1999, Math.round(s.u - s.d))
export const unpack = (n: number): Shot => {
  const d = Math.floor(n / 4000)
  return { d, u: d + (n % 2000), side: n % 4000 >= 2000 ? 'far' : 'near' }
}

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
export const FIRST_MS = 4500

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
  const scores = tally(l.seed, runs, Infinity)
  const winner = decide(scores, runs)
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
    last: { g, scores, clean: [runs[0].clean, runs[1].clean], winner },
    top: [0, 1].map((i) => Math.max(l.top?.[i] ?? 0, scores[i])) as [number, number],
    chain: most(l.chain, (r) => r.bestRow),
    nets: most(l.nets, (r) => r.clean),
    result: done ? { winner: winner as Seat } : null,
  }
}

/* ── Ops ── */

/**
 * How far off her timing tends to be, how long she takes to get going (ms), how often she remembers to fake a defender,
 * how much she lets ride before she banks it, and how long before the buzzer she thinks of it.
 */
export const OPS: Record<Level, { off: number; wait: number; fakes: number; rides: number; late: number }> = {
  easy: { off: 78, wait: 620, fakes: 0.45, rides: 3, late: 3500 },
  medium: { off: 52, wait: 360, fakes: 0.8, rides: 6, late: 5000 },
  hard: { off: 35, wait: 200, fakes: 0.97, rides: 14, late: 6000 },
}

/** Ops' shots for a whole game, worked out at the start. */
export function opsShots(seed: number, level: Level, rand: () => number = Math.random): Shot[] {
  const { off, wait, fakes, rides, late } = OPS[level]
  const shots: Shot[] = []
  const gold = goldTimes(seed)
  for (;;) {
    const r = simulate(seed, shots, Infinity)
    let d = Math.round(Math.max(r.free, 250) + wait * (0.5 + rand()))
    // a defender: wait for them, fake, and go
    if (r.guard && rand() < fakes) {
      const f = Math.round(Math.max(d, r.guard.at + 60 + wait * 0.3))
      shots.push({ d: f, u: f + 110, side: 'near' })
      d = f + 110 + Math.round(90 + wait * 0.4 * rand())
    }
    // close in for a golden ball, for a pot worth having, and when time's nearly up
    const near = gold.some((g) => d >= g - 300 && d < g + 2600) || (r.pot > 0 && LEN - d < late) || r.pot >= rides * (0.7 + rand() * 0.7)
    const side: Side = near ? 'near' : 'far'
    const slip = Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand()) * off
    const u = Math.round(d + Math.max(MIN_HOLD + 40, bestHold(r.turn[side], r.ride) + slip))
    if (u > LEN) return shots
    shots.push({ d, u, side })
  }
}
