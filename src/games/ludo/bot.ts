import { BOT_SEAT, pick, squash, type Brain, type Level, type Moment, type OpsSense, type Said } from '../../match/bot'
import type { Seat } from './engine'
import { HOME, colorsOf, handOf, homeCount, mayRollAgain, move, other, plays, roll, type Live, type Play } from './engine'
import type { LudoState } from './LudoMatch'

/** How often Ops just moves any token; whether she looks at what you could hit next. */
const SLIP: Record<Level, number> = { easy: 0.45, medium: 0.1, hard: 0 }
const CAREFUL: Record<Level, boolean> = { easy: false, medium: false, hard: true }
/** How often she takes a six's extra roll before moving. It never costs anything (the six keeps), so Hard always does. */
const HOLD: Record<Level, number> = { easy: 0.25, medium: 0.7, hard: 1 }
/** with several dice in hand: positions kept at each step of working out the turn, and how many are looked at closely */
const WIDE = 60
const CLOSE = 30

/** home column starts here (as in the engine): nobody can touch a token past it */
const COLUMN = 52

/** How far along `seat` is, in squares, plus extra for each token out of the yard (in self-play, getting
 * tokens out mattered most), safe in the column, or home. */
function worth(live: Live, seat: Seat): number {
  let n = 0
  for (const c of colorsOf(live, seat))
    for (const p of live.tokens[c] ?? []) n += Math.max(0, p) + (p === HOME ? 12 : p >= COLUMN ? 6 : p !== 0 ? 15 : 0)
  return n
}
/** the race from `seat`'s side: their lead over the other player */
const standing = (live: Live, seat: Seat) => worth(live, seat) - worth(live, other(seat))

/** `seat` about to move with just this one roll */
const with1 = (live: Live, seat: Seat, v: number): Live => ({ ...live, turn: seat, rolled: true, hand: [v], again: v === 6, die: { v, s: seat, n: 0 } })

/**
 * What the other player could take off `seat` on their next roll, on average: for each die value,
 * their best move (by how much of ours it sends home). Line kicks and back kicks included, since this
 * plays their moves with the real engine.
 */
function exposure(live: Live, seat: Seat): number {
  const them = other(seat)
  const base = worth(live, seat)
  let total = 0
  for (let v = 1; v <= 6; v++) {
    const rolled = with1(live, them, v)
    let worst = 0
    for (const p of plays(rolled)) {
      const after = move(rolled, them, p)
      if (after) worst = Math.max(worst, base - worth(after, seat))
    }
    total += worst
  }
  return total / 6
}

/** the same tokens in the same places with the same dice left (and the same squares gone over and tokens done, which rule out moves), whichever of them got there first */
const spotKey = (live: Live) => colorsOf(live, BOT_SEAT).concat(colorsOf(live, other(BOT_SEAT))).map((c) => [...(live.tokens[c] ?? [])].sort((a, b) => a - b).join()).join('/') + '|' + handOf(live).join() + live.turn + [...(live.went ?? []), ...(live.done ?? [])].sort().join()

/**
 * The best first move with the dice in hand, playing the whole hand out: which dice go to which token,
 * together or apart, and whether each kick is worth it (a line kick can cost her most of a lap).
 */
export function bestMoves(live: Live, seat: Seat, level: Level): Play[] {
  type Line = { first: Play; at: Live; s: number }
  let open: Line[] = [{ first: null as unknown as Play, at: live, s: 0 }]
  const done: Line[] = []
  while (open.length) {
    const next = new Map<string, Line>()
    for (const l of open)
      for (const p of plays(l.at)) {
        const at = move(l.at, seat, p)
        if (!at) continue
        const line = { first: l.first ?? p, at, s: standing(at, seat) }
        const key = spotKey(at)
        if (!next.has(key)) next.set(key, line)
      }
    open = []
    for (const l of [...next.values()].sort((a, b) => b.s - a.s).slice(0, WIDE)) (l.at.rolled && l.at.turn === seat && l.at.winner === undefined ? open : done).push(l)
  }
  if (CAREFUL[level]) {
    done.sort((a, b) => b.s - a.s)
    done.splice(CLOSE)
    // with a roll still to come she goes again, so danger only counts once the turn passes
    for (const l of done) if (l.at.turn !== seat && l.at.winner === undefined) l.s -= 1.5 * exposure(l.at, seat)
  }
  const top = Math.max(...done.map((l) => l.s))
  return done.filter((l) => l.s >= top - 1e-9).map((l) => l.first)
}

export const ludoBrain: Brain = (state, level) => {
  const live = (state as unknown as LudoState).live
  if (!live || live.winner !== undefined || live.turn !== BOT_SEAT) return null
  // a six's extra roll first, unless a move wins it now
  const wins = plays(live).find((p) => move(live, BOT_SEAT, p)?.winner === BOT_SEAT)
  if (!live.rolled || (!wins && mayRollAgain(live) && Math.random() < HOLD[level])) {
    const v = 1 + Math.floor(Math.random() * 6)
    return (cur: Live) => roll(cur, BOT_SEAT, v)
  }
  const opts = plays(live)
  if (!opts.length) return null
  const p = wins ?? (Math.random() < SLIP[level] ? pick(opts) : pick(bestMoves(live, BOT_SEAT, level)))
  return (cur: Live) => move(cur, BOT_SEAT, p)
}

/** How the race looks to Ops, for her reactions: the race standing she plays by, knocks home, and her rolls. */
export const ludoSense: OpsSense = {
  turn: (state) => {
    const live = (state as unknown as LudoState).live
    return !live || live.winner !== undefined ? null : (live.turn as 0 | 1)
  },
  standing: (state) => {
    const live = (state as unknown as LudoState).live
    return !live || live.winner !== undefined ? null : squash(standing(live, BOT_SEAT), 60)
  },
  ended: (state) => {
    const w = (state as unknown as LudoState).live?.winner
    return w === undefined ? null : { winner: w as 0 | 1, final: true }
  },
  moment: (prev, next) => {
    const a = (prev as unknown as LudoState).live
    const b = (next as unknown as LudoState).live
    if (!a || !b) return null
    if (b.caps[BOT_SEAT] > a.caps[BOT_SEAT]) return 'took'
    if (b.caps[0] > a.caps[0]) return 'lost'
    const die = b.die
    if (!die || die.n === a.die?.n) return null
    return rollMoment(a, die.s, die.v, !!die.none, die.n)
  },
}

/** What `seat`'s best move with a roll of `v` would do from `before` (a position waiting for their roll). */
function rollOutcome(before: Live, seat: Seat, v: number): { value: number; hit: boolean; home: boolean } {
  const rolled = with1(before, seat, v)
  let best = { value: standing(before, seat), hit: false, home: false }
  let first = true
  for (const p of plays(rolled)) {
    const after = move(rolled, seat, p)
    if (!after) continue
    const value = standing(after, seat)
    if (first || value > best.value)
      best = { value, hit: after.caps[seat] > before.caps[seat], home: homeCount(after, seat) > homeCount(before, seat) }
    first = false
  }
  return best
}

/** how far a roll must beat (or fall short of) an average roll, in race squares, to be worth a word */
const LUCK = 30
/** rolls so far (both players') when still being stuck in the yard at the start starts to sting: she says so once, around then */
const STUCK_ROLLS = [12, 17]

/**
 * Whether a roll is worth a word. A roll is lucky or unlucky against the average of all six: what the
 * best move with it does to the race, next to what the other numbers would have done. Small
 * differences are just Ludo; a roll that's a hit or a token home when most numbers aren't (or the
 * other way round) gets a reaction. Your lucky rolls get one too: "Rigged".
 */
function rollMoment(before: Live, seat: Seat, v: number, none: boolean, n: number): Moment | Said | null {
  const all = [1, 2, 3, 4, 5, 6].map((w) => rollOutcome(before, seat, w))
  const mean = all.reduce((t, o) => t + o.value, 0) / 6
  const got = all[v - 1]
  const luck = got.value - mean
  if (seat !== BOT_SEAT) return luck >= LUCK ? 'unlucky' : null

  const yard = colorsOf(before, BOT_SEAT).every((c) => (before.tokens[c] ?? []).every((p) => p === 0))
  if (yard) {
    if (v === 6 && !none) return { moment: 'lucky', said: 'Finally!' }
    return none && n >= STUCK_ROLLS[0] && n <= STUCK_ROLLS[1] ? { moment: 'unlucky', said: 'Six, please' } : null
  }
  if (luck >= LUCK) return { moment: 'lucky', said: got.hit ? `Ooh, a ${v}` : got.home ? 'Home time' : 'Yes!' }
  if (luck <= -LUCK) {
    // the number that would have done best, when it would have landed a hit
    const top = all.reduce((b, o, i) => (o.value > all[b].value ? i : b), 0)
    return { moment: 'unlucky', said: all[top].hit ? `Needed a ${top + 1}` : 'Rigged' }
  }
  return null
}
