import { BOT_SEAT, pick, squash, type Brain, type Level, type OpsSense } from '../../match/bot'
import type { ChessState } from './ChessMatch'
import {
  fingerprint,
  fromOf,
  inCheck,
  legalMoves,
  make,
  play,
  promoOf,
  pseudoMoves,
  toOf,
  toPos,
  tooFew,
  unmake,
  type Live,
  type Move,
  type Pos,
  type Promo,
} from './engine'

/** Moves Ops looks ahead (then she follows captures until things settle, except on Easy), and how long she may think. */
const DEPTH: Record<Level, number> = { easy: 1, medium: 2, hard: 12 }
const BUDGET_MS = 140
/** how often she just plays anything legal */
const SLIP: Record<Level, number> = { easy: 0.25, medium: 0.05, hard: 0 }
/** early on, any move this close to the best will do (hundredths of a pawn), so games don't all start alike */
const VARIETY = 14
const OPENING_TURNS = 10

const MATE = 100000
const VALUE = [0, 100, 320, 330, 500, 900, 0]

// Where each piece likes to stand, from White's side (a8 first). Hundredths of a pawn.
const SPOTS = [
  [],
  [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
  [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
  [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
  [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
  [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
  [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
]
/** once the big pieces are off, the king belongs in the middle */
const KING_LATE = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50]

const middle = (i: number) => Math.max(3 - (i >> 3), (i >> 3) - 4) + Math.max(3 - (i & 7), (i & 7) - 4)
const apart = (a: number, b: number) => Math.abs((a >> 3) - (b >> 3)) + Math.abs((a & 7) - (b & 7))

/** The position in hundredths of a pawn, from the side of whoever's to move. */
export function judge(p: Pos): number {
  const { b, kings } = p
  let score = 0
  // pieces other than pawns, by side: how far into the endgame we are
  let whites = 0
  let blacks = 0
  let pawns = 0
  for (let i = 0; i < 64; i++) {
    const v = b[i]
    if (!v) continue
    if (v > 0) {
      if (v === 6) continue
      score += VALUE[v] + SPOTS[v][i]
      if (v > 1) whites += VALUE[v]
      else pawns++
    } else {
      if (v === -6) continue
      score -= VALUE[-v] + SPOTS[-v][i ^ 56]
      if (v < -1) blacks += VALUE[-v]
      else pawns++
    }
  }
  const late = whites + blacks <= 2600
  const table = late ? KING_LATE : SPOTS[6]
  score += table[kings[0]] - table[kings[1] ^ 56]
  // mating a bare king: drive it to the edge and bring your own king up
  if (!pawns && (whites === 0) !== (blacks === 0)) {
    const hunted = kings[whites ? 1 : 0]
    const push = middle(hunted) * 12 + (14 - apart(kings[0], kings[1])) * 5
    score += whites ? push : -push
  }
  return score * p.side
}

class OutOfTime extends Error {}

interface Hunt {
  deadline: number
  nodes: number
  /** quiet moves that caused a cut-off, by ply: tried early in sister positions */
  killers: Move[]
  history: Int32Array
}

/** Captures first (big victims, small takers), then moves that worked elsewhere. */
function order(p: Pos, moves: Move[], h: Hunt, ply: number): Move[] {
  const killer = h.killers[ply]
  const scores = moves.map((m) => {
    const victim = Math.abs(p.b[toOf(m)])
    const promo = promoOf(m)
    if (victim || promo) return 1e7 + victim * 100 - Math.abs(p.b[fromOf(m)]) + promo * 90
    return m === killer ? 9e6 : h.history[m & 4095]
  })
  return moves.map((_, i) => i).sort((a, b) => scores[b] - scores[a]).map((i) => moves[i])
}

const tick = (h: Hunt) => {
  if ((++h.nodes & 255) === 0 && performance.now() > h.deadline) throw new OutOfTime()
}

/** Follow the captures until things settle, so she never stops counting halfway through a swap. */
function settle(p: Pos, alpha: number, beta: number, h: Hunt, ply: number): number {
  tick(h)
  const still = judge(p)
  if (still >= beta) return still
  if (still > alpha) alpha = still
  let best = still
  const side = p.side
  for (const m of order(p, pseudoMoves(p, true), h, ply)) {
    // can't catch up even by winning this piece: don't bother
    if (!promoOf(m) && still + VALUE[Math.abs(p.b[toOf(m)]) || 1] + 200 < alpha) continue
    const u = make(p, m)
    if (inCheck(p, side)) {
      unmake(p, m, u)
      continue
    }
    const v = -settle(p, -beta, -alpha, h, ply + 1)
    unmake(p, m, u)
    if (v > best) best = v
    if (v > alpha) alpha = v
    if (alpha >= beta) break
  }
  return best
}

/** Value of the position for whoever's to move (alpha-beta). Sooner mates are worth more. */
function search(p: Pos, depth: number, alpha: number, beta: number, h: Hunt, ply: number, calm: boolean): number {
  tick(h)
  const check = inCheck(p)
  if (check && ply < 20) depth++ // never stop looking in the middle of a check
  if (depth <= 0) return calm ? settle(p, alpha, beta, h, ply) : judge(p)
  if (tooFew(p.b)) return 0
  const side = p.side
  let best = -Infinity
  for (const m of order(p, pseudoMoves(p), h, ply)) {
    const quiet = !p.b[toOf(m)] && !promoOf(m)
    const u = make(p, m)
    if (inCheck(p, side)) {
      unmake(p, m, u)
      continue
    }
    const v = -search(p, depth - 1, -beta, -alpha, h, ply + 1, calm)
    unmake(p, m, u)
    if (v > best) best = v
    if (v > alpha) alpha = v
    if (alpha >= beta) {
      if (quiet) {
        h.killers[ply] = m
        h.history[m & 4095] += depth * depth
      }
      break
    }
  }
  if (best === -Infinity) return check ? -MATE + ply : 0
  return best
}

/** Ops' choice for whoever's to move. */
export function bestMove(live: Live, level: Level, budget = BUDGET_MS): Move | null {
  const root = toPos(live)
  let moves = legalMoves(root)
  if (moves.length < 2) return moves[0] ?? null
  if (Math.random() < SLIP[level]) return pick(moves)

  const h: Hunt = { deadline: performance.now() + budget, nodes: 0, killers: [], history: new Int32Array(4096) }
  const calm = level !== 'easy'
  const spread = live.turns < OPENING_TURNS || level === 'easy' ? VARIETY : 0
  // going back to a position that's been on the board is a step towards a draw: count it as one
  const back = new Set(
    moves.filter((m) => {
      const u = make(root, m)
      const seen = live.seen.includes(fingerprint(root))
      unmake(root, m, u)
      return seen
    }),
  )
  moves = order(root, moves, h, 0)
  let choice = moves[0]
  for (let depth = 1; depth <= DEPTH[level]; depth++) {
    // a fresh copy each time: running out of time leaves the board halfway through a line
    const p = toPos(live)
    const scored: { m: Move; v: number }[] = []
    let top = -Infinity
    try {
      for (const m of moves) {
        const u = make(p, m)
        // the window reaches a little below the best, so near-equals get a true score
        const v = back.has(m) ? 0 : -search(p, depth - 1, -Infinity, -(top - spread - 1), h, 1, calm)
        unmake(p, m, u)
        scored.push({ m, v })
        if (v > top) top = v
      }
    } catch (e) {
      if (!(e instanceof OutOfTime)) throw e
      // the best of last time went first, so anything that beat it in a half-finished look is worth having
      const lead = scored.reduce<{ m: Move; v: number } | null>((a, x) => (!a || x.v > a.v ? x : a), null)
      if (lead) choice = lead.m
      break
    }
    scored.sort((a, b) => b.v - a.v)
    moves = scored.map((x) => x.m)
    choice = pick(scored.filter((x) => x.v >= top - (Math.abs(top) > MATE / 2 ? 0 : spread))).m
    if (Math.abs(top) > MATE / 2 && depth >= MATE - Math.abs(top)) break // a forced mate, found in full
  }
  return choice
}

const PROMO: Record<number, Promo> = { 5: 'q', 4: 'r', 3: 'b', 2: 'n' }

export const chessBrain: Brain = (state, level) => {
  const live = (state as unknown as ChessState).live
  if (!live || live.result || live.turn !== BOT_SEAT) return null
  const m = bestMove(live, level)
  if (m === null) return null
  return (cur: Live) => play(cur, BOT_SEAT, fromOf(m), toOf(m), PROMO[promoOf(m)])
}

const of = (state: Record<string, unknown>) => (state as unknown as ChessState).live as Live | undefined

/** How the game looks to Ops, for her reactions: the balance of the board, and pieces (not pawns) taken. */
export const chessSense: OpsSense = {
  turn: (state) => {
    const live = of(state)
    return !live || live.result ? null : live.turn
  },
  standing: (state) => {
    const live = of(state)
    if (!live || live.result) return null
    return squash(judge(toPos(live)) * (live.turn === BOT_SEAT ? 1 : -1), 450)
  },
  ended: (state) => {
    const r = of(state)?.result
    return r ? { winner: r.winner, final: true } : null
  },
  moment: (prev, next) => {
    const a = of(prev)
    const b = of(next)
    if (!a || !b || b.turns !== a.turns + 1 || !b.last?.took || b.last.took.toLowerCase() === 'p') return null
    return a.turn === BOT_SEAT ? 'took' : 'lost'
  },
}
