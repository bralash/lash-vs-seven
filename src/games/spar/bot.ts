import { BOT_SEAT, pick, squash, type Brain, type Level, type OpsSense } from '../../match/bot'
import { SWAP_MS, TRICKS, canDrop, canSwap, drawFive, noTen, swap, swapsOf, catcher, dropAll, dropOrder, matchOver, play, playable, playsOf, remaining, scoreRound, suitOf, trickWinner, type Live, type Play, type Round } from './engine'
import type { SparState } from './SparMatch'
import { packWithout } from './deal'

/** Ops only plays one-on-one, so there are always two seats: 0 (you) and 1 (her). */
type Seat = number
const other = (s: Seat) => 1 - s

/**
 * Ops at Spar. She only ever looks at her own hand and the cards on the table — never yours. To
 * choose, she guesses your hand many times over (any cards she hasn't seen or doesn't remember going earlier in the pack, minus suits you've shown
 * you're out of), plays each guess out perfectly, and takes the card that does best on average.
 */
const SLIP: Record<Level, number> = { easy: 0.4, medium: 0.1, hard: 0 }
/** guesses per decision; Hard keeps guessing until its time is up */
const GUESSES: Record<Level, number> = { easy: 4, medium: 24, hard: 400 }
const BUDGET_MS = 140

/** Points from `seat`'s side once all five tricks are down: theirs if they took it, minus the other's. */
function value(plays: Play[], seat: Seat): number {
  const { winner, points } = scoreRound(plays, 2)
  return winner === seat ? points : -points
}

/** Play the rest of the round out perfectly, both hands known (alpha-beta, it's tiny). */
function solve(hands: number[][], plays: Play[], turn: Seat, seat: Seat, alpha: number, beta: number): number {
  if (plays.length === TRICKS * 2) return value(plays, seat)
  const maxing = turn === seat
  let best = maxing ? -Infinity : Infinity
  for (const c of playable(hands[turn], plays, 2)) {
    const next = [...plays, { s: turn, c }]
    const h = hands.map((x, s) => (s === turn ? x.filter((y) => y !== c) : x))
    const nextTurn = next.length % 2 === 1 ? other(turn) : trickWinner(next.slice(-2))
    const v = solve(h, next, nextTurn, seat, alpha, beta)
    if (maxing) {
      best = Math.max(best, v)
      alpha = Math.max(alpha, v)
    } else {
      best = Math.min(best, v)
      beta = Math.min(beta, v)
    }
    if (alpha >= beta) break
  }
  return best
}

/** Suits the other player can't have: they didn't follow when one was led. */
function voids(plays: Play[], them: Seat): Set<number> {
  const out = new Set<number>()
  for (let t = 0; t * 2 + 1 < plays.length; t++) {
    const [lead, reply] = plays.slice(t * 2, t * 2 + 2)
    if (reply.s === them && suitOf(reply.c) !== suitOf(lead.c)) out.add(suitOf(lead.c))
  }
  return out
}

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** how many in ten of this pack's earlier cards she still remembers */
const MEMORY: Record<Level, number> = { easy: 2, medium: 6, hard: 10 }
/** The cards she remembers going in this pack's earlier rounds: only ones that were laid down, and the same ones all through the pack. */
export function recalls(r: Round, level: Level): number[] {
  const gone = r.gone ?? []
  return gone.filter((k) => !r.hid?.includes(k) && (k * 7 + gone[0] * 3 + Math.floor(k / 9)) % 10 < MEMORY[level])
}

/** Every card she knows the other player can't be holding: the ones she remembers, and any shown for a No 10 this round. */
const ruledOut = (r: Round, level: Level) => [...recalls(r, level), ...swapsOf(r).flatMap((w) => w.old)]

/** A hand the other player could be holding, given everything `seat` has seen and remembers. */
function guess(dealt: number[], plays: Play[], seat: Seat, known: number[]): number[] {
  const them = other(seat)
  const seen = new Set([...dealt, ...plays.map((p) => p.c)])
  const unseen = packWithout(known).filter((k) => !seen.has(k))
  const n = TRICKS - plays.filter((p) => p.s === them).length
  const out = voids(plays, them)
  const fits = unseen.filter((k) => !out.has(suitOf(k)))
  return shuffle(fits.length >= n ? fits : unseen).slice(0, n)
}

/** The cards that score best on average over the guesses, and what that average is. */
function weigh(dealt: number[], plays: Play[], seat: Seat, level: Level, known: number[]): { cards: number[]; worth: number } {
  const mine = remaining(dealt, plays, seat)
  const options = playable(mine, plays, 2)
  const totals = options.map(() => 0)
  const deadline = performance.now() + BUDGET_MS
  let g = 0
  for (; g < GUESSES[level] && (g < 4 || performance.now() < deadline); g++) {
    const theirs = guess(dealt, plays, seat, known)
    options.forEach((c, i) => {
      const next = [...plays, { s: seat, c }]
      const hands: number[][] = []
      hands[seat] = mine.filter((x) => x !== c)
      hands[other(seat)] = theirs
      const turn = next.length % 2 === 1 ? other(seat) : trickWinner(next.slice(-2))
      totals[i] += solve(hands, next, turn, seat, -Infinity, Infinity)
    })
  }
  const top = Math.max(...totals)
  return { cards: options.filter((_, i) => totals[i] === top), worth: top / g }
}
export const bestCards = (dealt: number[], plays: Play[], seat: Seat, level: Level, known: number[] = []) => weigh(dealt, plays, seat, level, known).cards

/**
 * How often she takes the No 10 swap. Played out, a low hand loses about 1.2 points a round and a fresh one breaks
 * even, however many 6s are in it, so only Easy ever forgets.
 */
const SWAPS: Record<Level, number> = { easy: 0.5, medium: 1, hard: 1 }

/** How sure she has to be that nobody can stop her before she lays everything down. */
const NERVE: Record<Level, number> = { easy: 0.55, medium: 0.8, hard: 0.6 }

/**
 * Should she drop all? She counts how often a hand you could be holding would catch her. Easy goes for it
 * on a hunch (and gets caught); Hard only when it's worth more than playing the round out.
 */
export function dares(live: Live, dealt: number[], level: Level): boolean {
  const plays = playsOf(live.cur)
  const mine = remaining(dealt, plays, BOT_SEAT)
  if (!canDrop(live, BOT_SEAT, mine.length) || (level === 'easy' && Math.random() < 0.5)) return false
  const known = ruledOut(live.cur, level)
  let safe = 0
  const tries = 80
  for (let k = 0; k < tries; k++) if (catcher(mine, guess(dealt, plays, BOT_SEAT, known)) === null) safe++
  const p = safe / tries
  if (p < NERVE[level]) return false
  if (level !== 'hard') return true
  const win = p * dropOrder(mine).points - (1 - p) * (1 + Math.min(3, live.scores[BOT_SEAT] ?? 0))
  return win >= weigh(dealt, plays, BOT_SEAT, level, known).worth - 0.05
}

export const sparBrain: Brain = (state, level) => {
  const live = (state as unknown as SparState).live
  if (!live || live.phase !== 'play' || live.turn !== BOT_SEAT) return null
  const dealt = live.cur.hands?.[BOT_SEAT]
  if (!dealt) return null
  const plays = playsOf(live.cur)
  const options = playable(remaining(dealt, plays, BOT_SEAT), plays, 2)
  if (!options.length) return null
  if (noTen(dealt) && canSwap(live, BOT_SEAT) === true && Math.random() < SWAPS[level]) return Object.assign((cur: Live) => swap(cur, BOT_SEAT, dealt, drawFive(cur.cur)), { wait: plays.length ? 0 : 1800 }) // (not while the cards are still being dealt)
  // someone's five low cards are still on the table: let everyone see them, and the new ones arrive
  const wait = swapsOf(live.cur).some((w) => !plays.some((p) => p.s === w.s)) ? SWAP_MS + 900 : 0
  // her cards against the hand you really hold are settled by the rules (engine), not by her
  if (dares(live, dealt, level)) return Object.assign((cur: Live) => dropAll(cur, BOT_SEAT, remaining(dealt, playsOf(cur.cur), BOT_SEAT), dealt, cur.cur.hands), { wait })
  const c = Math.random() < SLIP[level] ? pick(options) : pick(bestCards(dealt, plays, BOT_SEAT, level, ruledOut(live.cur, level)))
  return Object.assign((cur: Live) => play(cur, BOT_SEAT, c, dealt), { wait })
}

/**
 * How the match looks to Ops, for her reactions. She never reads your hand, so mid-round she goes by
 * the points table only; a round won or lost is what she reacts to.
 */
export const sparSense: OpsSense = {
  turn: (state) => {
    const live = (state as unknown as SparState).live
    return !live || live.phase !== 'play' ? null : (live.turn as 0 | 1)
  },
  standing: (state) => {
    const live = (state as unknown as SparState).live
    if (!live || live.phase === 'done') return null
    return squash((2 * (live.scores[BOT_SEAT] - live.scores[0])) / live.target, 1)
  },
  ended: (state) => {
    const live = (state as unknown as SparState).live
    if (!live || live.phase !== 'done' || live.cur.winner === undefined) return null
    return { winner: live.cur.winner as 0 | 1, final: matchOver(live) }
  },
}
