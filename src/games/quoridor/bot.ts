import { BOT_SEAT, pick, squash, type Brain, type Level, type OpsSense } from '../../match/bot'
import type { Seat } from '../../lobby/rooms'
import { blocked, blocksOf, distances, goalRow, legalMoves, move, other, overlaps, pawnMoves, placeWall, rowOf, sideOf, steps, type Live } from './engine'
import type { QuoridorState } from './QuoridorMatch'

/**
 * Ops at Quoridor. Everything turns on one number: how many steps each pawn still needs, walls
 * counted. She likes positions where yours is long and hers is short, and keeps a few walls in hand.
 * The walls she considers are the ones that would cut across your shortest way home (on her own
 * side of the search, yours across hers), so she isn't weighing every spot every time.
 *
 * Hard looks ahead with alpha-beta, deepening while it has time (140ms). Medium looks two moves
 * ahead (her move and your answer). Easy only looks at her own move, and slips now and then.
 */
const DEPTH: Record<Level, number> = { easy: 1, medium: 2, hard: 6 }
const SLIP: Record<Level, number> = { easy: 0.25, medium: 0.05, hard: 0 }
const BUDGET_MS = 140
const WIN = 10000

type Action = { to: number } | { down: boolean; at: number }

function apply(live: Live, a: Action): Live | undefined {
  return 'to' in a ? move(live, live.turn, a.to) : placeWall(live, live.turn, a.down, a.at)
}

/** How good the board is for `seat`: the other's steps left minus mine, plus a little for walls in hand. */
function judge(live: Live, seat: Seat): number {
  const b = blocksOf(live)
  const mine = distances(b, seat)[live.pos[seat]]
  const theirs = distances(b, other(seat))[live.pos[other(seat)]]
  // it's worth about half a step to be the one moving
  const tempo = live.turn === seat ? 0.5 : -0.5
  return (theirs - mine + tempo) * 10 + (live.left[seat] - live.left[other(seat)]) * 1.5
}

/** The anchors of walls that would block a step from `a` to its neighbour `b`. */
function wallsAcross(a: number, b: number, n: number): { down: boolean; at: number }[] {
  const lo = Math.min(a, b)
  const g = n - 1
  const r = Math.floor(lo / n)
  const c = lo % n
  const out: { down: boolean; at: number }[] = []
  if (Math.abs(a - b) === n) {
    // a step up or down: a horizontal wall under row r, covering column c (anchored at c or c-1)
    for (const cc of [c - 1, c]) if (cc >= 0 && cc < g && r < g) out.push({ down: false, at: r * g + cc })
  } else {
    // a step sideways: a vertical wall right of column c, covering row r
    for (const rr of [r - 1, r]) if (rr >= 0 && rr < g && c < g) out.push({ down: true, at: rr * g + c })
  }
  return out
}

/** What the player on turn might do: pawn moves first, then walls across the other's shortest ways home. */
function actions(live: Live): Action[] {
  const seat = live.turn
  const b = blocksOf(live)
  // pawn steps first, the ones heading home before the rest
  const home = distances(b, seat)
  const out: Action[] = pawnMoves(live.pos, seat, b)
    .sort((x, y) => home[x] - home[y])
    .map((to) => ({ to }))
  if (live.left[seat] <= 0) return out
  const foe = other(seat)
  const dist = distances(b, foe)
  // every step on any shortest way home, from where their pawn stands
  const seen = new Set<string>()
  const frontier = [live.pos[foe]]
  const visited = new Set(frontier)
  while (frontier.length) {
    const i = frontier.shift()!
    for (const j of steps(i, b.n)) {
      if (blocked(b, i, j) || dist[j] !== dist[i] - 1) continue
      for (const w of wallsAcross(i, j, b.n)) {
        const k = `${w.down}:${w.at}`
        if (seen.has(k)) continue
        seen.add(k)
        // (one that would seal someone in is weeded out when it's tried)
        if (!overlaps(live, w.down, w.at)) out.push(w)
      }
      if (!visited.has(j)) {
        visited.add(j)
        frontier.push(j)
      }
    }
  }
  return out
}

class OutOfTime extends Error {}

function search(live: Live, seat: Seat, depth: number, alpha: number, beta: number, deadline: number): number {
  if (live.result) return live.result.winner === seat ? WIN + depth : -WIN - depth
  if (depth <= 0) return judge(live, seat)
  if (performance.now() > deadline) throw new OutOfTime()
  const maxing = live.turn === seat
  let best = maxing ? -Infinity : Infinity
  for (const a of actions(live)) {
    const next = apply(live, a)
    if (!next) continue
    const v = search(next, seat, depth - 1, alpha, beta, deadline)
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

/** The actions that score best for the player on turn, looking `depth` moves ahead. */
function bestAt(live: Live, depth: number, deadline: number): Action[] {
  const seat = live.turn
  let top = -Infinity
  let best: Action[] = []
  for (const a of actions(live)) {
    const next = apply(live, a)
    if (!next) continue
    const v = search(next, seat, depth - 1, -Infinity, Infinity, deadline)
    if (v > top) {
      top = v
      best = [a]
    } else if (v === top) best.push(a)
  }
  return best
}

export function choose(live: Live, level: Level): Action {
  const moves = legalMoves(live)
  if (Math.random() < SLIP[level]) {
    // a slip: any step at all
    return { to: pick(moves) }
  }
  // one step from home: take it
  const n = sideOf(live)
  const home = moves.find((to) => rowOf(to, n) === goalRow(live.turn, n))
  if (home !== undefined) return { to: home }
  if (level !== 'hard') return pick(bestAt(live, DEPTH[level], Infinity))
  const deadline = performance.now() + BUDGET_MS
  let best = bestAt(live, 1, Infinity)
  for (let d = 2; d <= DEPTH.hard; d++) {
    try {
      best = bestAt(live, d, deadline)
    } catch (e) {
      if (e instanceof OutOfTime) break
      throw e
    }
  }
  // among equals, a pawn step beats spending a wall
  const steps = best.filter((a) => 'to' in a)
  return pick(steps.length ? steps : best)
}

export const quoridorBrain: Brain = (state, level) => {
  const live = (state as unknown as QuoridorState).live
  if (!live || live.result || live.turn !== BOT_SEAT) return null
  const a = choose(live, level)
  return (cur: Live) => apply(cur, a)
}


/** How the race looks to Ops, for her reactions: the same steps-to-go count she plays by. */
export const quoridorSense: OpsSense = {
  turn: (state) => {
    const live = (state as unknown as QuoridorState).live
    return !live || live.result ? null : live.turn
  },
  standing: (state) => {
    const live = (state as unknown as QuoridorState).live
    return !live || live.result ? null : squash(judge(live, BOT_SEAT), 40)
  },
  ended: (state) => {
    const r = (state as unknown as QuoridorState).live?.result
    return r ? { winner: r.winner, final: true } : null
  },
}
