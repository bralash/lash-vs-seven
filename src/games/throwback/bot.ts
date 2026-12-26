import { squash, type Brain, type Level, type OpsSense } from '../../match/bot'
import { BR, CATCH, COLS, DT, PR, ROWS, blocked, cellAt, clearLine, doorShut, flyRang, pushOut, seen as canSee, type Input, type Rang, type Round, type Seat } from './engine'

/*
 * Ops plays live inside the match screen (opsThink every tick), so the turn-by-turn brain has
 * nothing to do.
 */
export const throwbackBrain: Brain = () => null

/**
 * How each level plays. look: how often she looks for a throw (s); angles: how many ways she tries;
 * err: how far off her aim can be (radians); notice: the chance she sees a boomerang coming at her;
 * react: how late she moves (s); traps: whether she sees the plate trick (a door shutting on you).
 */
const LEVELS: Record<Level, { look: number; angles: number; err: number; notice: number; react: number; traps: boolean; hold: number }> = {
  easy: { look: 0.65, angles: 12, err: 0.2, notice: 0.3, react: 0.22, traps: false, hold: 0.5 },
  medium: { look: 0.32, angles: 28, err: 0.08, notice: 0.62, react: 0.12, traps: true, hold: 0.25 },
  hard: { look: 0.16, angles: 48, err: 0.03, notice: 0.9, react: 0.05, traps: true, hold: 0.1 },
}

export interface OpsMind {
  nextLook: number
  /** a throw she's decided on, and when she lets go (her hand isn't instant) */
  aim: { a: number; at: number } | null
  /** boomerangs she's already judged (by throw number), and the way she's stepping out of one */
  judged: number
  dodge: { a: number; until: number; dash: boolean } | null
  wander: number
  wanderA: number
}
export const freshMind = (): OpsMind => ({ nextLook: 0.6, aim: null, judged: 0, dodge: null, wander: 0, wanderA: 0 })

/** cells you can walk to from a cell, nearest first: the next cell to step into on the way to a goal */
function nextStep(round: Round, from: { x: number; y: number }, goal: (c: number, r: number) => boolean): { x: number; y: number } | null {
  const sc = Math.floor(from.x)
  const sr = Math.floor(from.y)
  const prev = new Int16Array(COLS * ROWS).fill(-1)
  const q = [sr * COLS + sc]
  prev[q[0]] = q[0]
  for (let h = 0; h < q.length; h++) {
    const i = q[h]
    const c = i % COLS
    const r = (i - c) / COLS
    if (h > 0 && goal(c, r)) {
      // walk back to the first step
      let j = i
      while (prev[j] !== q[0]) j = prev[j]
      const jc = j % COLS
      return { x: jc + 0.5, y: (j - jc) / COLS + 0.5 }
    }
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc
      const nr = r + dr
      if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue
      const k = nr * COLS + nc
      if (prev[k] >= 0 || blocked(round, nc, nr)) continue
      prev[k] = i
      q.push(k)
    }
  }
  return null
}

const toward = (from: { x: number; y: number }, to: { x: number; y: number }) => {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const d = Math.hypot(dx, dy) || 1
  return { mx: dx / d, my: dy / d }
}

/** standing in a door cell that the next swap would shut? */
function inClosingDoor(round: Round, p: { x: number; y: number }) {
  for (let cy = Math.floor(p.y - PR * 0.7); cy <= Math.floor(p.y + PR * 0.7); cy++)
    for (let cx = Math.floor(p.x - PR * 0.7); cx <= Math.floor(p.x + PR * 0.7); cx++) {
      const ch = cellAt(round.arena, cx, cy)
      if ((ch === 'D' || ch === 'd') && !doorShut(round, ch)) return true
    }
  return false
}

/**
 * Tries a throw by flying a copy of it through the real arena against where the other is heading.
 * Returns when it would get them (seconds), or null.
 */
function tryThrow(round: Round, me: { x: number; y: number }, foe: { x: number; y: number; vx: number; vy: number }, a: number, traps: boolean): number | null {
  const g: Rang = { x: me.x + Math.cos(a) * 0.3, y: me.y + Math.sin(a) * 0.3, vx: Math.cos(a) * 12, vy: Math.sin(a) * 12, t: 0, state: 'out', onPlate: true, n: 0 }
  pushOut(round, g, BR)
  const trapped = traps && inClosingDoor(round, foe)
  for (let i = 0; i < 1.6 / DT; i += 2) {
    flyRang(round, g, me, DT)
    flyRang(round, g, me, DT)
    if (g.state === 'down') return null
    const t = g.t
    // she leads them a little, not all the way (they can change their mind)
    const fx = foe.x + foe.vx * t * 0.6
    const fy = foe.y + foe.vy * t * 0.6
    if (Math.hypot(fx - g.x, fy - g.y) < PR + BR - 0.06) return t
    // over the plate while they stand where a door would shut
    if (trapped && cellAt(round.arena, Math.floor(g.x), Math.floor(g.y)) === 'S') return t + 0.1
    // back near her without having got them
    if (g.state === 'back' && Math.hypot(g.x - me.x, g.y - me.y) < CATCH) return null
  }
  return null
}

/**
 * A tap on the throw stick: straight at the other if there's a clear line, else the quickest way
 * round a wall that would get them where they stand, else straight at them anyway.
 */
export function autoAim(round: Round, seat: Seat): number {
  const me = round.players[seat]
  // (where you last saw them: a tap doesn't find someone hiding in a bush)
  const foe = { ...round.players[1 - seat], ...round.seenAt[seat] }
  const base = Math.atan2(foe.y - me.y, foe.x - me.x)
  if (!foe.alive || clearLine(round, me.x, me.y, foe.x, foe.y, 0.15)) return base
  let pick: { a: number; when: number } | null = null
  for (let i = 0; i < 48; i++) {
    const k = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2)
    const a = base + (k * Math.PI * 2) / 48
    const when = tryThrow(round, me, { x: foe.x, y: foe.y, vx: 0, vy: 0 }, a, false)
    if (when !== null && (!pick || when < pick.when)) pick = { a, when }
  }
  return pick?.a ?? base
}

/**
 * One tick of Ops: where she moves, whether she dashes or throws. `foeV` is how the other's been
 * moving lately (cells a second).
 */
export function opsThink(round: Round, seat: Seat, level: Level, mind: OpsMind, foeV: { vx: number; vy: number }): Input {
  const L = LEVELS[level]
  const me = round.players[seat]
  // she only knows where you are if she can see you (in a bush, it's where she last saw you)
  const hidden = !canSee(round, seat, (1 - seat) as Seat)
  const foe = { ...round.players[1 - seat], ...round.seenAt[seat] }
  if (hidden) foeV = { vx: 0, vy: 0 }
  const mine = round.rangs[seat]
  const theirs = round.rangs[1 - seat]
  const t = round.t
  const out: Input = { mx: 0, my: 0 }
  if (!me.alive || round.winner !== null) return out

  // 1. their boomerang coming at her: step (or dash) out of its way, if she sees it
  const flying = theirs.state === 'out' || theirs.state === 'back'
  if (flying && mind.judged !== theirs.n * 10 + (theirs.state === 'back' ? 1 : 0)) {
    // where it passes closest over the next half second, as if it flew straight
    let best = 99
    let when = 0
    for (let s = 0; s <= 0.5; s += 0.025) {
      const d = Math.hypot(theirs.x + theirs.vx * s - me.x, theirs.y + theirs.vy * s - me.y)
      if (d < best) {
        best = d
        when = s
      }
    }
    if (best < PR + BR + 0.25 && when < 0.45) {
      mind.judged = theirs.n * 10 + (theirs.state === 'back' ? 1 : 0)
      if (Math.random() < L.notice) {
        // out to the side of its line, whichever side is open
        const along = Math.atan2(theirs.vy, theirs.vx)
        const sides = [along + Math.PI / 2, along - Math.PI / 2]
        const open = sides.find((a) => !blocked(round, Math.floor(me.x + Math.cos(a) * 0.9), Math.floor(me.y + Math.sin(a) * 0.9))) ?? sides[0]
        mind.dodge = { a: open, until: t + L.react + 0.3, dash: when < 0.3 }
        mind.wander = t + L.react
      }
    }
  }
  if (mind.dodge && t < mind.dodge.until) {
    if (t >= mind.wander) {
      out.mx = Math.cos(mind.dodge.a)
      out.my = Math.sin(mind.dodge.a)
      if (mind.dodge.dash && me.cd <= 0) {
        out.dash = true
        mind.dodge.dash = false
      }
    }
    return out
  }
  mind.dodge = null

  // 2. holding her boomerang: look for a throw that gets them, now and then
  if (me.armed && foe.alive) {
    if (mind.aim && t >= mind.aim.at) {
      out.throwA = mind.aim.a
      mind.aim = null
      mind.nextLook = t + L.look
    } else if (!mind.aim && t >= mind.nextLook) {
      mind.nextLook = t + L.look
      const foeM = { x: foe.x, y: foe.y, vx: foeV.vx, vy: foeV.vy }
      let pick: { a: number; when: number } | null = null
      const base = Math.atan2(foe.y - me.y, foe.x - me.x)
      for (let i = 0; i < L.angles; i++) {
        // straight at them first, then fanning out round (bank shots)
        const k = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2)
        const a = base + (k * Math.PI * 2) / L.angles
        const when = tryThrow(round, me, foeM, a, L.traps)
        if (when !== null && (!pick || when < pick.when)) pick = { a, when }
      }
      if (pick) mind.aim = { a: pick.a + (Math.random() * 2 - 1) * L.err, at: t + L.hold * Math.random() }
    }
  }

  // 3. moving
  let goal: { x: number; y: number } | null = null
  if (me.armed) {
    // close in on them till she has a clear line, then keep a little away
    const d = Math.hypot(foe.x - me.x, foe.y - me.y)
    const seen = clearLine(round, me.x, me.y, foe.x, foe.y, 0.2)
    if (!seen || d > 5)
      goal = nextStep(round, me, (c, r) => Math.floor(foe.x) === c && Math.floor(foe.y) === r)
    else if (d < 2.5) goal = { x: me.x - (foe.x - me.x), y: me.y - (foe.y - me.y) }
  } else if (mine.state === 'down') {
    goal = Math.hypot(mine.x - me.x, mine.y - me.y) < 1.2 ? mine : nextStep(round, me, (c, r) => Math.floor(mine.x) === c && Math.floor(mine.y) === r)
  } else if (foe.armed) {
    // no boomerang and they've got theirs: get out of their sight
    if (clearLine(round, foe.x, foe.y, me.x, me.y) && cellAt(round.arena, Math.floor(me.x), Math.floor(me.y)) !== 'b')
      goal = nextStep(round, me, (c, r) => (!clearLine(round, foe.x, foe.y, c + 0.5, r + 0.5) || cellAt(round.arena, c, r) === 'b') && Math.hypot(c + 0.5 - foe.x, r + 0.5 - foe.y) > 2)
  } else if (mine.state === 'back') {
    goal = mine
  }
  if (goal) Object.assign(out, toward(me, goal))
  else {
    // drift a little so she isn't a sitting duck
    if (t > mind.wander) {
      mind.wander = t + 0.5 + Math.random()
      mind.wanderA = Math.random() * Math.PI * 2
    }
    out.mx = Math.cos(mind.wanderA) * 0.5
    out.my = Math.sin(mind.wanderA) * 0.5
  }
  return out
}

/* ── how Ops reads a match, for her reactions ── */

export interface ThrowLive {
  g: number
  wins: [number, number]
  arenas: number[]
  start?: number
  last?: { g: number; winner: Seat | -1; how: string }
  result?: { winner: Seat }
}
const live = (s: Record<string, unknown>) => (s as { live?: ThrowLive }).live

export const throwbackSense: OpsSense = {
  key: (s) => {
    const l = live(s)
    return l ? `${(s as { match?: number }).match}:${l.g}:${l.wins.join('-')}` : ''
  },
  turn: () => null,
  standing: (s) => {
    const l = live(s)
    if (!l || l.result) return null
    return squash(l.wins[1] - l.wins[0], 1.5)
  },
  ended: (s) => {
    const l = live(s)
    if (l?.result) return { winner: l.result.winner, final: true, tag: `g${l.last?.g ?? l.g}` }
    if (l?.last && l.last.winner !== -1) return { winner: l.last.winner, final: false, tag: `g${l.last.g}` }
    return null
  },
}
