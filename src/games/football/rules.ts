import type { Seat } from '../../lobby/rooms'
import { BALL, BODIES, BR, LENGTH, MOUTH, R, WIDTH, kickoff, simulate, teamOf, type Flick, type Pos } from './physics'

/*
 * Flick football. One flick a turn, turn about. Put the ball in the other end and it's a goal; the
 * ball in your own end counts for the other side. After a goal everyone lines up again and the side
 * that let it in kicks off. First to the target wins. Two discs side by side would shut a goal for good,
 * so only one may rest in front of its own: any more are moved out when the flick is over.
 *
 * The match only changes when a flick is played. The flick (which disc, its angle and power, and
 * the position it was played from) is kept so every screen can replay it, then sits at `pos`.
 */

export const GOAL_MS = 1800

export interface PlayedFlick extends Flick {
  /** counts up through the match, so a screen knows a new flick has come in */
  n: number
  by: Seat
  from: Pos
}

export interface Goal {
  /** who it counts for */
  for: Seat
  /** who flicked it in (the other side, for an own goal) */
  by: Seat
  /** the score after it */
  score: [number, number]
  /** the ball was in the scorer's own half when it was flicked */
  long?: boolean
}

export interface Live {
  turn: Seat
  pos: Pos
  scores: { s0: number; s1: number }
  shot?: PlayedFlick | null
  /** who kicked off this match */
  first: Seat
  /** every goal so far (missing until the first: the database drops empty lists) */
  goals?: Goal[]
  result?: { winner: Seat } | null
  /** in a cup, shots lost to the clock so far (so every phone knows a new turn has begun) */
  lost?: number
}

/** in a cup: how long you have for a shot */
export const SHOT_MS = 30_000

export const other = (s: Seat) => (s === 0 ? 1 : 0) as Seat

export function freshLive(first: Seat): Live {
  return { turn: first, pos: kickoff(), scores: { s0: 0, s1: 0 }, shot: null, first, goals: [], result: null }
}

/** Is the ball in `seat`'s own half? (Seat 0 defends the bottom.) */
export const inOwnHalf = (pos: Pos, seat: Seat) => (seat === 0 ? pos[BALL * 2 + 1] > LENGTH / 2 : pos[BALL * 2 + 1] < LENGTH / 2)

/** `by` ran out of time on the turn that began after shot `n` with `lost` turns gone: it passes to the other side. */
export function loseTurn(l: Live, by: Seat, n: number, lost: number): Live | undefined {
  if (l.result || l.turn !== by || (l.shot?.n ?? 0) !== n || (l.lost ?? 0) !== lost) return undefined
  return { ...l, turn: other(by), lost: lost + 1 }
}

/** in front of its own goal, close enough to help shut it */
const guards = (x: number, y: number, seat: Seat) => Math.abs(x - 0.5) < MOUTH / 2 + R / 2 && (seat === 0 ? LENGTH - y : y) < R * 2.6

/** One keeper each: of the discs resting in front of their own goal the one nearest its middle stays, and the others go to the nearest free spot outside. */
export function oneKeeper(end: Pos): Pos {
  const pos = end.slice()
  for (const seat of [0, 1] as Seat[]) {
    const discs = [0, 1, 2, 3, 4].map((d) => d + seat * 5).filter((d) => guards(pos[d * 2], pos[d * 2 + 1], seat))
    discs.sort((a, b) => Math.abs(pos[a * 2] - 0.5) - Math.abs(pos[b * 2] - 0.5) || a - b)
    for (const d of discs.slice(1)) {
      const [x0, y0] = [pos[d * 2], pos[d * 2 + 1]]
      const free = (x: number, y: number) => {
        if (x < R || x > WIDTH - R || y < R || y > LENGTH - R || guards(x, y, seat)) return false
        for (let i = 0; i < BODIES; i++) if (i !== d && Math.hypot(pos[i * 2] - x, pos[i * 2 + 1] - y) < (i === BALL ? BR : R) + R + 0.004) return false
        return true
      }
      out: for (let far = 0.02; far < 1; far += 0.02)
        for (let k = 0; k < 24; k++) {
          // round from straight out to its own side, so it never crosses the goal
          const a = (Math.ceil(k / 2) * (k % 2 ? 1 : -1) * Math.PI) / 12
          const x = x0 + Math.cos(a) * far * (x0 < 0.5 ? -1 : 1)
          const y = y0 + Math.sin(a) * far
          if (!free(x, y)) continue
          pos[d * 2] = Math.round(x * 1e5) / 1e5
          pos[d * 2 + 1] = Math.round(y * 1e5) / 1e5
          break out
        }
    }
  }
  return pos
}

/** `by` flicks. Returns the next state, or undefined when it isn't theirs to play. `golden`: the next goal wins, whatever the score. */
export function playFlick(l: Live, by: Seat, flick: Flick, target: number, golden = false): Live | undefined {
  if (l.result || l.turn !== by || teamOf(flick.disc) !== by) return undefined
  const from = l.pos
  const out = simulate(from, flick)
  const shot: PlayedFlick = { ...flick, n: (l.shot?.n ?? 0) + 1, by, from }
  if (!out.goal) return { ...l, pos: oneKeeper(out.end), shot, turn: other(by) }

  const scorer: Seat = out.goal === 'top' ? 0 : 1
  const scores = { ...l.scores, [`s${scorer}`]: l.scores[`s${scorer}`] + 1 } as Live['scores']
  const goal: Goal = { for: scorer, by, score: [scores.s0, scores.s1], ...(scorer === by && inOwnHalf(from, by) ? { long: true } : {}) }
  const won = golden || scores[`s${scorer}`] >= target
  return {
    ...l,
    pos: won ? out.end : kickoff(),
    shot,
    scores,
    goals: [...(l.goals ?? []), goal],
    turn: other(scorer),
    result: won ? { winner: scorer } : null,
  }
}
