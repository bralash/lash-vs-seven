import type { Level } from '../../match/bot'

/*
 * Table tennis, seen from above. The table runs from your end (y = 0) to Ops' end (y = 1), net at
 * 0.5; x runs from -1 (left edge) to 1 (right edge). Every shot is a flight planned the moment it's
 * hit: from the racket to a bounce on the far half, then on to the other racket's line. Nothing is
 * simulated frame by frame, so the same shot plays out the same on any phone (that's what will let
 * it go online later: a shot is one message).
 *
 * The match state only changes at the end of a point: the rally itself lives on the screen.
 */

export type Side = 0 | 1
export const NET_Y = 0.5
/** where each racket meets the ball, just past each end of the table */
export const HIT_Y: Record<Side, number> = { 0: -0.04, 1: 1.04 }
/** points to win a game (win by 2) */
export const POINTS = 11
/** a finished game stays on screen this long before the next one */
export const RESULT_MS = 2200

export interface Live {
  points: [number, number]
  games: [number, number]
  /** the game in play, from 1 */
  game: number
  /** who served the first point of this game */
  starter: Side
  /** the point just played, for the banner */
  last?: { winner: Side; why: Why; n: number } | null
  /** set when a game ends: who took it, and whether that settles the match */
  result?: { winner: Side; final: boolean } | null
  /** the final score of each finished game */
  history?: [number, number][]
  /** the longest rally (hits, serve included) each side has won this match; missing in older rooms */
  rally?: [number, number]
}

export type Why = 'miss' | 'net' | 'long' | 'wide' | 'winner'

export function freshLive(starter: Side, game = 1, games: [number, number] = [0, 0], history: [number, number][] = []): Live {
  return { points: [0, 0], games, game, starter, last: null, result: null, history }
}

/** serves in a row before it passes over, the way it's played at home */
const SERVES = 5

/** Who serves now: five points each (however they go), then one each from Ace (10–10). */
export function serverOf(l: Live): Side {
  const [a, b] = l.points
  const total = a + b
  const deuce = 2 * (POINTS - 1) // 10–10
  const turns = a >= POINTS - 1 && b >= POINTS - 1 ? deuce / SERVES + (total - deuce) : Math.floor(total / SERVES)
  return ((l.starter + turns) % 2) as Side
}

/**
 * How the score is called once someone's on 10: "Down 6" (the other player's score) while one
 * point from the game, "Ace" at 10–10 (and every level score after), "Down ace" one ahead from
 * there. Before 10, and once the game's won, there's nothing to call.
 */
export function callOf(points: [number, number]): string | null {
  const [a, b] = points
  const hi = Math.max(a, b)
  const lo = Math.min(a, b)
  if (hi < POINTS - 1 || (hi - lo >= 2 && hi >= POINTS)) return null
  if (lo >= POINTS - 1) return a === b ? 'Ace' : 'Down ace'
  return `Down ${lo}`
}

/** The point goes to `winner` after a rally of `hits` shots; ends the game (and maybe the match, at `target` games) when it's won. */
export function awardPoint(l: Live, winner: Side, why: Why, target: number, hits = 0): Live {
  if (l.result) return l
  const rally: [number, number] = [...(l.rally ?? [0, 0])]
  rally[winner] = Math.max(rally[winner], hits)
  const points: [number, number] = [...l.points]
  points[winner]++
  const [a, b] = points
  const won = (a >= POINTS || b >= POINTS) && Math.abs(a - b) >= 2
  const n = (l.last?.n ?? 0) + 1
  if (!won) return { ...l, points, rally, last: { winner, why, n } }
  const games: [number, number] = [...l.games]
  games[winner]++
  return { ...l, points, games, rally, last: { winner, why, n }, result: { winner, final: games[winner] >= target }, history: [...(l.history ?? []), points] }
}

/** The next game, after `finished`: the other player starts serving. */
export function nextGame(l: Live, finished: number): Live | undefined {
  if (!l.result || l.result.final || l.game !== finished) return undefined
  return { ...freshLive((1 - l.starter) as Side, l.game + 1, l.games, l.history), ...(l.rally ? { rally: l.rally } : {}) }
}

/* ── shots ── */

export interface Flight {
  by: Side
  from: { x: number; y: number }
  bounce: { x: number; y: number }
  to: { x: number; y: number }
  /** clock times (ms): hit, bounce, reaching the other racket's line */
  t0: number
  tb: number
  t1: number
  /** sidespin (-1…1, in the table's x): curls it in the air */
  curl: number
  /** topspin (+) or backspin (−), -1…1: topspin dips it and kicks it on off the bounce, backspin floats it and checks up */
  top: number
  /** how high it climbs before the bounce, and how high it hops after */
  arc: number
  hop: number
  /** what went wrong with it, if anything: it never reaches the other racket */
  fault?: 'net' | 'long' | 'wide'
  /** a smash: flat, fast, hardly a hop */
  smash?: boolean
  /** how high the bat met it */
  z0?: number
  /** how long the hop off the table lasts, as a share of the bounce-to-racket time (missing on a shot from a phone still on the old version, which is drawn the old way) */
  hang?: number
}

export interface Shot {
  /** where along the far half it lands, -1…1 across */
  aim: number
  /** 0 a soft push, 1 a smash */
  power: number
  /** sidespin, -1…1: curls in the air and kicks off the bounce */
  curl: number
  /** topspin (+) / backspin (−), -1…1 */
  top: number
  /** how far off a clean hit it was, 0 (sweet) … 1 (the very edge of the bat) */
  err: number
  /** Ops clipping a ball she couldn't really reach: it goes out this way */
  force?: 'net' | 'long' | 'wide'
  /** a high ball put away: flat and fast, and a sitter is easy to place, so it strays less */
  smash?: boolean
  /** a weak return that pops up high: there for the taking */
  lob?: boolean
}

/** a smash still takes this long end to end, so there's always time to see it (and, online, for the message) */
export const MIN_FLIGHT_MS = 620
const MAX_FLIGHT_MS = 1350
/** how high a racket meets the ball, when nothing says */
const HIT_Z = 0.25
/** the net's height: 15 cm, to the same scale as the table's width */
export const NET_Z = 0.46

/*
 * The flight. One gravity for every shot (slowed down, so a rally can be played with a thumb): how
 * long the ball is in the air decides how high it climbs, and how hard it comes down decides how
 * high it hops. A fast flat ball only clears the net if it was met up high, or topspin brings it
 * down, just as on a real table.
 */
const GRAVITY = 8.9e-6
/** the air slows it: how much quicker than even it covers the first half */
const DRAG = 0.12
/** speed kept off the table: up, and along */
const BOUNCE_UP = 0.8
const BOUNCE_ON = 0.82
/** how much daylight a clean shot leaves over the net */
const NET_GAP = 0.09
/** the time in the air to the bounce, for a shot the length of the table: a soft one, a hard one, a smash and a pop-up */
const AIR = { soft: 800, hard: 480, smash: 430, lob: 1050 }
/** how far along it is at time share `u`, and the other way round */
const along = (u: number) => u + DRAG * u * (1 - u)
const when = (p: number) => (1 + DRAG - Math.sqrt((1 + DRAG) ** 2 - 4 * DRAG * p)) / (2 * DRAG)

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/**
 * Plans the flight of a shot hit by `by` from (`fromX`, `fromY`), `fromZ` up, at clock time `t0`.
 * Nothing's left to chance: a clean hit always clears the net and lands where it was aimed. Only a
 * ball caught near the edge of the bat strays, further the harder it was hit. (`rand`, 0…1, only
 * says how far out Ops' own mistakes go.)
 */
export function plan(by: Side, fromX: number, s: Shot, t0: number, rand: () => number = Math.random, fromY = HIT_Y[by], fromZ = HIT_Z): Flight {
  const far = (d: number) => (by === 0 ? d : 1 - d) // a depth on the far half, measured from the hitter
  const at = far(fromY)
  const z0 = clamp(fromZ, 0.05, 1)
  // off the edge of the bat, and hit hard with it
  const stray = clamp((s.err - 0.35) / 0.65, 0, 1) * (0.35 + s.power) * (s.smash ? 0.6 : 1)
  let bx = s.aim * 0.87 * (1 + 0.45 * stray) + s.curl * 0.06
  // topspin brings it down sooner, backspin carries a little further
  let depth = lerp(0.7, 0.86, s.power) - s.top * 0.03 + stray * s.power * 0.16
  if (!s.force && stray < 0.3) {
    bx = clamp(bx, -0.94, 0.94)
    depth = Math.min(depth, 0.95)
  }
  if (s.force === 'wide') bx = (s.aim >= 0 ? 1 : -1) * (1.08 + rand() * 0.25)
  if (s.force === 'long') depth = 1.04 + rand() * 0.08
  if (s.force === 'net') depth = NET_Y
  const fault = s.force === 'net' ? 'net' : depth > 1 ? 'long' : Math.abs(bx) > 1 ? 'wide' : undefined

  // topspin pulls it down harder, backspin holds it up
  const g = GRAVITY * (1 + 0.35 * s.top)
  const run = Math.max(0.1, depth - at)
  let pre = (s.lob ? AIR.lob : s.smash ? AIR.smash : lerp(AIR.soft, AIR.hard, s.power)) * clamp(run / 0.85, 0.6, 1.25)
  if (fault !== 'net') {
    // it has to get over the net: too low for that much pace, and it goes up and over a little slower
    const u = when(clamp((NET_Y - at) / run, 0.02, 0.98))
    pre = Math.max(pre, Math.sqrt((2 * Math.max(0, NET_Z + NET_GAP - z0 * (1 - u))) / (u * (1 - u) * g)))
  }
  // off the bounce: topspin kicks on, backspin checks up, sidespin sends it sideways
  const on = 1.04 - depth
  const kept = BOUNCE_ON * (1 + 0.3 * s.top)
  const postOf = (ms: number) => (Math.max(on, 0.05) / ((run / ms) * (1 - DRAG))) / kept
  if (pre + postOf(pre) < MIN_FLIGHT_MS) pre *= MIN_FLIGHT_MS / (pre + postOf(pre))
  const post = postOf(pre)
  const down = (g * pre) / 2 + z0 / pre // how fast it's falling as it lands
  // it always carries off the end of the table: no second bounce on it
  const up = Math.max(down * BOUNCE_UP * (1 - 0.12 * s.top), (g * post) / 2 + 0.16 / post)
  return {
    by,
    from: { x: fromX, y: fromY },
    bounce: { x: bx, y: far(depth) },
    to: { x: clamp(bx + ((bx - fromX) * Math.max(on, 0.05)) / run + s.curl * 0.3, -1.6, 1.6), y: HIT_Y[(1 - by) as Side] },
    t0,
    tb: t0 + pre,
    t1: t0 + pre + post,
    curl: s.curl * (by === 0 ? 1 : -1),
    top: s.top,
    arc: (g * pre * pre) / 8,
    hop: (up * up) / (2 * g),
    fault,
    smash: s.smash,
    z0,
    hang: (2 * up) / g / post,
  }
}

/**
 * Where the ball is at clock time `t`: x, y on the table and z, its height (0 = on the table).
 * Like a real ball, its height follows a parabola: it slows as it climbs, hangs at the top, then
 * drops faster into the bounce and pops up off it. Past the end of the table it drops to the floor.
 */
export function ballAt(f: Flight, t: number): { x: number; y: number; z: number } {
  if (f.hang === undefined) return oldBallAt(f, t)
  const u = Math.max(0, (t - f.t0) / (f.tb - f.t0))
  if (f.fault === 'net') {
    // into the mesh, then down
    if (u < 1) return { x: lerp(f.from.x, f.bounce.x, u), y: lerp(f.from.y, f.bounce.y, along(u)), z: lerp(f.z0 ?? HIT_Z, NET_Z * 0.6, u) + f.arc * 2 * u * (1 - u) }
    const v = Math.min(1, (t - f.tb) / 300)
    return { x: f.bounce.x, y: NET_Y + (f.by === 0 ? -0.02 : 0.02), z: NET_Z * 0.6 * (1 - v * v) }
  }
  if (u <= 1 || f.fault) {
    // (one that misses the table just keeps falling past it)
    const p = u <= 1 ? along(u) : 1 + (u - 1) * (1 - DRAG)
    return {
      x: lerp(f.from.x, f.bounce.x, p) + f.curl * 0.16 * Math.sin(Math.PI * Math.min(u, 1)),
      y: lerp(f.from.y, f.bounce.y, p),
      z: Math.max(FLOOR_Z, (f.z0 ?? HIT_Z) * (1 - u) + f.arc * 4 * u * (1 - u)),
    }
  }
  const v = (t - f.tb) / (f.t1 - f.tb)
  const w = v / f.hang
  return { x: lerp(f.bounce.x, f.to.x, v), y: lerp(f.bounce.y, f.to.y, v), z: Math.max(FLOOR_Z, f.hop * 4 * w * (1 - w)) }
}

/** how far below the table top the floor is */
export const FLOOR_Z = -1.4

/** A shot from a phone that hasn't got the new flight yet, the way that phone draws it. */
function oldBallAt(f: Flight, t: number): { x: number; y: number; z: number } {
  if (f.fault === 'net' && t >= f.tb) {
    // it hits the tape and drops
    const v = Math.min(1, (t - f.tb) / 300)
    return { x: f.bounce.x, y: NET_Y + (f.by === 0 ? -0.02 : 0.02), z: 0.25 * (1 - v) * (1 - v) }
  }
  if (t <= f.tb) {
    const u = clamp((t - f.t0) / (f.tb - f.t0), 0, 1)
    // topspin pulls it down late in the flight
    const lift = f.arc * 4 * u * (1 - u) * (1 - f.top * 0.35 * u)
    return {
      x: lerp(f.from.x, f.bounce.x, u) + f.curl * 0.16 * Math.sin(Math.PI * u),
      y: lerp(f.from.y, f.bounce.y, u),
      z: HIT_Z * (1 - u) + lift,
    }
  }
  // after the bounce it carries on past the racket's line if nobody hits it
  const v = (t - f.tb) / (f.t1 - f.tb)
  // the hop peaks a little after the racket's line and falls away past it
  const w = Math.min(v / 1.35, 1)
  return {
    x: lerp(f.bounce.x, f.to.x, v),
    y: lerp(f.bounce.y, f.to.y, v),
    z: f.hop * 4 * w * (1 - w) + HIT_Z * 0.35 * Math.min(v, 1),
  }
}

/* ── your swipe ── */

export interface Swipe {
  /** pointer path in screen px, with times (ms) */
  points: { x: number; y: number; t: number }[]
}

/** How far a path bows away from its straight line, as a share of its length (signed): a curved stroke puts spin on it. */
function bowOf(p: Swipe['points'], dx: number, dy: number) {
  const a = p[0]
  const len = Math.hypot(dx, dy)
  if (!len) return 0
  let bow = 0
  for (const q of p) {
    const d = ((q.x - a.x) * -dy - (q.y - a.y) * dx) / len // signed distance from the chord (up is -y on screen)
    if (Math.abs(d) > Math.abs(bow)) bow = d
  }
  return bow / len
}

/** a push straight up goes back mostly on the side it came from; an angled one goes the way it was pushed */
const SAME_SIDE = 0.55

/** How a serve's flick reads as a shot, or null if it wasn't a swing (too short, or not upwards). */
export function readSwipe(sw: Swipe, err: number, fromX = 0): Shot | null {
  const p = sw.points
  if (p.length < 2) return null
  const a = p[0]
  const b = p[p.length - 1]
  const dx = b.x - a.x
  const dy = a.y - b.y // up is positive
  const ms = Math.max(16, b.t - a.t)
  if (dy < 28) return null
  const speed = Math.hypot(dx, dy) / ms // px per ms
  return {
    aim: clamp(fromX * SAME_SIDE + (dx / dy) * 1.1, -1, 1),
    power: clamp((speed - 0.35) / 2.2, 0, 1),
    curl: clamp(-bowOf(p, dx, dy) * 4, -1, 1),
    // a fast stroke rolls over the ball (topspin), a slow push chops under it (backspin)
    top: clamp((speed - 1.1) / 1.4, -0.7, 1),
    err,
  }
}

/**
 * The bat meets the ball: `p` is the thumb's path over the last moment. Pushing up hits it (a fast
 * push is a drive, a slow one a block, the angle aims, a curve spins it); a still bat just blocks it
 * back off its face, wherever on the bat it struck (`off`, table x units from the middle). `fromX` is where across the
 * table that was.
 */
export function readStroke(p: Swipe['points'], err: number, off: number, fromX = 0): Shot {
  const a = p[0]
  const b = p[p.length - 1]
  const dx = a && b ? b.x - a.x : 0
  const dy = a && b ? a.y - b.y : 0
  // how hard: the thumb's speed up the screen right at the end (the ball usually meets the bat early in the push)
  const from = p.find((q) => b.t - q.t <= 60) ?? a
  const prev = p[p.length - 2]
  // (or its very last movement, when the bat meets the ball on the first stretch of a push)
  const up = from && b ? Math.max((from.y - b.y) / Math.max(16, b.t - from.t), prev ? (prev.y - b.y) / Math.max(10, b.t - prev.t) : 0) : 0
  if (dy < 8 || up < 0.12) return { aim: clamp(fromX * SAME_SIDE + off * 0.8, -0.9, 0.9), power: 0.15, curl: 0, top: -0.1, err }
  return {
    aim: clamp(fromX * SAME_SIDE + (dx / dy) * 1.1 + off * 0.3, -1, 1),
    power: clamp((up - 0.2) / 1.6, 0, 1),
    curl: clamp(-bowOf(p, dx, dy) * 4, -1, 1),
    top: clamp((up - 0.9) / 1.2, -0.6, 1),
    err,
  }
}

/**
 * Meeting the ball `v` of the way from its bounce to your end line (0 just off the table, 1 at your
 * end, more past it). Early, rising off the bounce, it goes back sharper; late, dropping away behind
 * the table, there's time but it comes back softer, and a long way back it's a stretch.
 */
export function contact(v: number) {
  const early = clamp(1 - v / 0.35, 0, 1)
  const late = clamp((v - 1) / 0.8, 0, 1)
  return { err: Math.pow(late, 1.5) * 0.45, power: (p: number) => clamp(p * (1 - 0.5 * late) + 0.2 * early, 0, 1) }
}

/** how far from the middle of your bat the ball can be and still be hit (table x units) */
export const BAT_REACH = 0.32
/** Off the middle of the bat the shot goes astray: 0 dead centre … 1 the very edge. */
export function batErr(dx: number) {
  return clamp((Math.abs(dx) - 0.12) / (BAT_REACH - 0.12), 0, 1)
}
/** a ball this high off the bounce can be smashed (a normal ball hops to about 0.45; a pop-up to about 1) */
export const SMASH_Z = 0.6
/** and the push has to be at least this hard (0…1) */
export const SMASH_PUSH = 0.45

/** where your bat can go: across, and from well back off your end (min) to a step in over the table (max), never so far that a ball bounces behind it */
export const BAT_X = 1.4
export const BAT_Y = { min: -0.24, max: 0.24 }
/** serving, you stand behind your end line */
export const SERVE_Y = -0.03
/** past here the ball's gone by you */
export const GONE_Y = BAT_Y.min - 0.12

/* ── Ops ── */

/** keep: how often she gets it back; pop: how often a hard ball makes her pop it up; smash: how often she punishes a high one */
const SKILL: Record<Level, { keep: number; aim: number; power: [number, number]; curl: number; err: number; pop: number; smash: number }> = {
  easy: { keep: 0.82, aim: 0.45, power: [0.1, 0.45], curl: 0.1, err: 0.5, pop: 1.3, smash: 0.25 },
  medium: { keep: 0.94, aim: 0.8, power: [0.3, 0.8], curl: 0.35, err: 0.38, pop: 0.8, smash: 0.5 },
  hard: { keep: 1.03, aim: 1, power: [0.5, 1], curl: 0.6, err: 0.26, pop: 0.45, smash: 0.8 },
}

/**
 * Ops meets the ball. How likely she is to get it back depends on her level and how hard the shot
 * was (fast, spinning, near an edge). Returns her shot; when she can't really get to it, either a
 * shot that clips it out (wide, long or into the net), or 'late': she lunges and it's past her.
 */
export function opsReturn(level: Level, incoming: Flight, rand: () => number = Math.random): Shot | 'late' {
  const k = SKILL[level]
  const pace = (MAX_FLIGHT_MS - (incoming.t1 - incoming.t0)) / (MAX_FLIGHT_MS - MIN_FLIGHT_MS)
  const edge = Math.max(0, Math.abs(incoming.bounce.x) - 0.6)
  const keep = k.keep - pace * 0.2 - Math.abs(incoming.curl) * 0.08 - Math.abs(incoming.top) * 0.06 - edge * 0.25 - (incoming.smash ? 0.45 : 0)
  const shot: Shot = {
    aim: (rand() * 2 - 1) * k.aim,
    power: lerp(k.power[0], k.power[1], rand()),
    curl: (rand() * 2 - 1) * k.curl,
    top: (rand() * 2 - 1) * k.curl,
    // now and then she mistimes one herself (it may still go in)
    err: rand() * k.err,
  }
  if (rand() <= keep) {
    // a ball sitting up high: she puts it away
    if (!incoming.smash && incoming.hop >= 0.55 && rand() < k.smash) return { ...shot, aim: (rand() < 0.5 ? -1 : 1) * lerp(0.6, 0.95, rand()), power: 1, top: 0.6, curl: 0, err: rand() * 0.15, smash: true }
    // under pressure (pace, spin) she gets it back, but pops it up
    if (rand() < (0.08 + pace * 0.25 + Math.abs(incoming.top) * 0.1) * k.pop) return { ...shot, aim: shot.aim * 0.6, power: 0.1, top: -0.3, lob: true }
    return shot
  }
  // she couldn't get there: a fast or wide ball gets past her, anything else she clips out
  if (rand() < 0.3 + pace * 0.4 + edge) return 'late'
  const r = rand()
  return { ...shot, force: r < 0.45 ? 'wide' : r < 0.8 ? 'long' : 'net' }
}

/** Ops' serve: steady, a little sharper on Hard. */
export function opsServe(level: Level, rand: () => number = Math.random): Shot {
  const k = SKILL[level]
  return { aim: (rand() * 2 - 1) * k.aim * 0.8, power: lerp(0.15, k.power[1] * 0.7, rand()), curl: (rand() * 2 - 1) * k.curl * 0.6, top: (rand() * 2 - 1) * k.curl * 0.6, err: rand() * 0.08 }
}

/* ── online: one message per shot ── */

/**
 * The same flight seen from the other end of the table. Each phone draws its own player at the near
 * end, so a shot crossing to the other phone is turned round: across and along both flip, and so
 * does the curl (top and backspin look the same from either end).
 */
export function mirror(f: Flight): Flight {
  const m = (p: { x: number; y: number }) => ({ x: -p.x, y: 1 - p.y })
  return { ...f, by: (1 - f.by) as Side, from: m(f.from), bounce: m(f.bounce), to: m(f.to), curl: -f.curl }
}

/** A shot as it goes over the wire: the flight with its times counted from the hit, and when (server clock) it was hit. */
export interface ShotMsg {
  id: string
  /** the seat that hit it */
  by: Side
  /** server time of the hit */
  at: number
  /** which point it belongs to, so a stray shot from the last rally is never played */
  pt: string
  f: Flight
}

/** Which point of the match is being played: a shot for any other point is ignored. */
export const pointKey = (l: Live) => `${l.game}.${l.points[0] + l.points[1]}`

/**
 * A shot that arrived `late` ms after it was hit, rebased onto this phone's clock at `now`. It keeps
 * its bounce and arrival on schedule by flying the first stretch a little quicker (never quicker than
 * a blink), and it starts from wherever the ball is showing here, so it never jumps.
 */
export function rebase(f: Flight, now: number, late: number, from: { x: number; y: number }): Flight {
  const pre = Math.max(140, f.tb - f.t0 - late)
  const post = f.t1 - f.tb
  return { ...f, from, t0: now, tb: now + pre, t1: now + pre + post }
}
