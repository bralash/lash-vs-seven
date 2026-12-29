import { BOT_SEAT, pick, squash, type Brain, type Level, type OpsSense } from '../../match/bot'
import type { Seat } from '../../lobby/rooms'
import { N, legalMoves, play, type Live } from './engine'
import type { OthelloState } from './OthelloMatch'

/** Moves Ops looks ahead; with this few empty squares left it plays the ending out exactly. */
const DEPTH: Record<Level, number> = { easy: 1, medium: 3, hard: 4 }
const EXACT: Record<Level, number> = { easy: 0, medium: 6, hard: 9 }
/** the longest she thinks: a slow phone would freeze for any more */
const BUDGET_MS = 140
const SLIP: Record<Level, number> = { easy: 0.3, medium: 0.06, hard: 0 }

// how good each square is to own: corners can never be flipped back; the squares next to an empty
// corner hand it to the opponent
const W = [
  120, -20, 20, 5, 5, 20, -20, 120,
  -20, -40, -5, -5, -5, -5, -40, -20,
  20, -5, 15, 3, 3, 15, -5, 20,
  5, -5, 3, 3, 3, 3, -5, 5,
  5, -5, 3, 3, 3, 3, -5, 5,
  20, -5, 15, 3, 3, 15, -5, 20,
  -20, -40, -5, -5, -5, -5, -40, -20,
  120, -20, 20, 5, 5, 20, -20, 120,
]
// once a corner is taken, the squares beside it are no longer a liability
const NEAR: Record<number, number[]> = { 0: [1, 8, 9], 7: [6, 14, 15], 56: [48, 49, 57], 63: [54, 55, 62] }

/* The search plays on one array and takes its moves back, which is many times quicker than making new boards. */

/** for each square, the squares outward from it, line by line */
const LINES = Array.from({ length: N * N }, (_, i) => {
  const out: number[][] = []
  for (const [dr, dc] of [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]) {
    const line: number[] = []
    for (let r = Math.floor(i / N) + dr, c = (i % N) + dc; r >= 0 && r < N && c >= 0 && c < N; r += dr, c += dc) line.push(r * N + c)
    if (line.length > 1) out.push(line)
  }
  return out
})
/** corners first, so the cut-offs come early */
const ORDER = Array.from({ length: N * N }, (_, i) => i).sort((a, b) => W[b] - W[a])
const EMPTY = 2
type Grid = Uint8Array
const gridOf = (board: string): Grid => Uint8Array.from(board, (v) => (v === '.' ? EMPTY : Number(v)))

const canPlay = (g: Grid, seat: number, i: number) => {
  if (g[i] !== EMPTY) return false
  for (const line of LINES[i]) {
    let k = 0
    while (k < line.length && g[line[k]] === 1 - seat) k++
    if (k && k < line.length && g[line[k]] === seat) return true
  }
  return false
}
/** Plays it on the grid and returns what turned. */
function put(g: Grid, seat: number, i: number): number[] {
  const turned: number[] = []
  for (const line of LINES[i]) {
    let k = 0
    while (k < line.length && g[line[k]] === 1 - seat) k++
    if (k && k < line.length && g[line[k]] === seat) for (let j = 0; j < k; j++) turned.push(line[j])
  }
  g[i] = seat
  for (const j of turned) g[j] = seat
  return turned
}
function takeBack(g: Grid, seat: number, i: number, turned: number[]) {
  g[i] = EMPTY
  for (const j of turned) g[j] = 1 - seat
}
const movesOf = (g: Grid, seat: number) => ORDER.filter((i) => canPlay(g, seat, i))

/** A feel for the position from `seat`'s side: square values, plus having more moves than them. */
function judge(g: Grid, seat: Seat): number {
  let s = 0
  for (let i = 0; i < N * N; i++) if (g[i] !== EMPTY) s += g[i] === seat ? W[i] : -W[i]
  for (const [corner, near] of Object.entries(NEAR)) {
    if (g[Number(corner)] === EMPTY) continue
    for (const i of near) if (g[i] !== EMPTY) s += g[i] === seat ? 4 - W[i] : W[i] - 4
  }
  let more = 0
  for (let i = 0; i < N * N; i++) if (g[i] === EMPTY) more += (canPlay(g, seat, i) ? 1 : 0) - (canPlay(g, 1 - seat, i) ? 1 : 0)
  return s + 8 * more
}

class OutOfTime extends Error {}
let deadline = Infinity
let looked = 0

/** Value of the board for `seat` with `turn` to move (passes and the end handled like the real game). */
function search(g: Grid, turn: Seat, seat: Seat, depth: number, alpha: number, beta: number): number {
  if (!(++looked & 255) && performance.now() > deadline) throw new OutOfTime()
  const moves = movesOf(g, turn)
  if (!moves.length) {
    const other = (1 - turn) as Seat
    if (!movesOf(g, other).length) {
      let d = 0
      for (const v of g) if (v !== EMPTY) d += v === seat ? 1 : -1
      return d * 1000 // a finished game outweighs any judgement
    }
    return search(g, other, seat, depth, alpha, beta)
  }
  if (depth <= 0) return judge(g, seat)
  const maxing = turn === seat
  let best = maxing ? -Infinity : Infinity
  for (const i of moves) {
    const turned = put(g, turn, i)
    const v = search(g, (1 - turn) as Seat, seat, depth - 1, alpha, beta)
    takeBack(g, turn, i, turned)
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

/** The squares worth the most to `seat`: looks one move further each time, for as long as there's time, and keeps the last full look. */
export function bestSquares(board: string, seat: Seat, level: Level): number[] {
  const g = gridOf(board)
  const moves = movesOf(g, seat)
  const empty = g.filter((v) => v === EMPTY).length
  const deepest = empty <= EXACT[level] ? empty : DEPTH[level]
  deadline = performance.now() + BUDGET_MS
  let best = moves
  try {
    for (let depth = 1; depth <= deepest; depth++) {
      const scored = moves.map((i) => {
        // a fresh copy: running out of time leaves one half played
        const h = g.slice()
        put(h, seat, i)
        return { i, s: search(h, (1 - seat) as Seat, seat, depth - 1, -Infinity, Infinity) }
      })
      const top = Math.max(...scored.map((x) => x.s))
      best = scored.filter((x) => x.s === top).map((x) => x.i)
    }
  } catch (e) {
    if (!(e instanceof OutOfTime)) throw e
  } finally {
    deadline = Infinity
  }
  return best
}

export const othelloBrain: Brain = (state, level) => {
  const live = (state as unknown as OthelloState).live
  if (!live || live.result || live.turn !== BOT_SEAT) return null
  const moves = legalMoves(live.board, BOT_SEAT)
  if (!moves.length) return null
  const i = Math.random() < SLIP[level] ? pick(moves) : pick(bestSquares(live.board, BOT_SEAT, level))
  return (cur: Live) => play(cur, BOT_SEAT, i)
}

const CORNERS = [0, 7, 56, 63]

/** How the game looks to Ops, for her reactions: a two-move look at the board, and corners changing hands. */
export const othelloSense: OpsSense = {
  turn: (state) => {
    const live = (state as unknown as OthelloState).live
    return !live || live.result ? null : live.turn
  },
  standing: (state) => {
    const live = (state as unknown as OthelloState).live
    if (!live || live.result) return null
    const v = search(gridOf(live.board), live.turn, BOT_SEAT, 2, -Infinity, Infinity)
    return Math.abs(v) >= 1000 ? Math.sign(v) : squash(v, 150)
  },
  ended: (state) => {
    const r = (state as unknown as OthelloState).live?.result
    return r ? { winner: r.winner, final: true } : null
  },
  moment: (prev, next) => {
    const a = (prev as unknown as OthelloState).live
    const b = (next as unknown as OthelloState).live
    if (!a || !b || b.last === a.last || !CORNERS.includes(b.last)) return null
    return b.board[b.last] === String(BOT_SEAT) ? 'took' : 'lost'
  },
}
