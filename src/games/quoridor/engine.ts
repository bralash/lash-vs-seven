import type { Seat } from '../../lobby/rooms'

/**
 * Quoridor, on the full 9×9 board (10 walls each) or a quick 7×7 one (5 each), which takes about half as long. Orange (seat 0) starts in the middle of the bottom row and races for
 * the top row; blue starts at the top and races for the bottom. On your turn, either move your pawn
 * one square or place one of your walls. A wall is two squares long, sits in the grooves
 * between squares, can't cross or overlap another, and may never cut a player off from their goal.
 *
 * Squares are numbered row by row (0 = top left). A wall is named by the square at its top-left
 * end (counted along the grooves, one fewer than the squares) and which way it runs: a horizontal wall runs along the bottom of that
 * square and the one to its right; a vertical one down the right side of that square and the one
 * below it.
 */
export type Size = 'quick' | 'full'
export const SIZES: Record<Size, { n: number; walls: number }> = { quick: { n: 7, walls: 5 }, full: { n: 9, walls: 10 } }
export const RESULT_MS = 2200

/** A placed wall: owner, which way it runs, and its anchor (0–63). Kept as one number for the database. */
export interface Wall {
  seat: Seat
  down: boolean
  at: number
}
export const wallCode = (w: Wall) => w.seat * 128 + (w.down ? 64 : 0) + w.at
export const wallOf = (code: number): Wall => ({ seat: (code >= 128 ? 1 : 0) as Seat, down: code % 128 >= 64, at: code % 64 })

export interface Live {
  starter: Seat
  /** squares along a side (matches from before there was a choice don't say: 9) */
  n?: number
  turn: Seat
  /** each pawn's square, by seat */
  pos: [number, number]
  /** walls each player has left */
  left: [number, number]
  /** every wall on the board, as wallCode (the database drops empty arrays — read with `?? []`) */
  walls?: number[]
  /** pawn moves made, by seat */
  moves: [number, number]
  /** the last thing done, for the board to show */
  last?: { seat: Seat; from?: number; to?: number; wall?: number }
  result?: { winner: Seat }
}

export function freshLive(starter: Seat, size: Size = 'full'): Live {
  const { n, walls } = SIZES[size]
  const mid = (n - 1) / 2
  return { starter, n, turn: starter, pos: [(n - 1) * n + mid, mid], left: [walls, walls], moves: [0, 0] }
}

export const other = (s: Seat) => (1 - s) as Seat
export const sideOf = (live: Pick<Live, 'n'>) => live.n ?? 9
export const sizeOf = (live: Pick<Live, 'n'>): Size => (sideOf(live) === SIZES.quick.n ? 'quick' : 'full')
export const rowOf = (i: number, n: number) => Math.floor(i / n)
export const colOf = (i: number, n: number) => i % n
export const goalRow = (s: Seat, n: number) => (s === 0 ? 0 : n - 1)

/* ── Walls ──────────────────────────────────────────────────────────── */

/**
 * Which moves the walls block, as two sets of squares: `south` holds square i when the step from i
 * down to i + n is blocked; `east` when the step from i right to i + 1 is.
 */
export interface Blocks {
  n: number
  south: Uint8Array
  east: Uint8Array
}

export function blocksOf(live: Pick<Live, 'n' | 'walls'>): Blocks {
  const n = sideOf(live)
  const b: Blocks = { n, south: new Uint8Array(n * n), east: new Uint8Array(n * n) }
  for (const code of live.walls ?? []) addBlock(b, wallOf(code))
  return b
}

function addBlock(b: Blocks, w: Wall) {
  const g = b.n - 1
  const i = Math.floor(w.at / g) * b.n + (w.at % g)
  if (w.down) {
    b.east[i] = 1
    b.east[i + b.n] = 1
  } else {
    b.south[i] = 1
    b.south[i + 1] = 1
  }
}

/** Is the step between two neighbouring squares blocked by a wall? */
export function blocked(b: Blocks, from: number, to: number): boolean {
  const d = to - from
  if (d === b.n) return !!b.south[from]
  if (d === -b.n) return !!b.south[to]
  if (d === 1) return !!b.east[from]
  if (d === -1) return !!b.east[to]
  return true
}

const neighbours = (n: number): readonly (readonly number[])[] =>
  Array.from({ length: n * n }, (_, i) => {
    const r = rowOf(i, n)
    const c = colOf(i, n)
    const out: number[] = []
    if (r > 0) out.push(i - n)
    if (r < n - 1) out.push(i + n)
    if (c > 0) out.push(i - 1)
    if (c < n - 1) out.push(i + 1)
    return out
  })
const NEIGHBOURS: Record<number, readonly (readonly number[])[]> = { 7: neighbours(7), 9: neighbours(9) }
/** The squares one step from i, inside the board. */
export const steps = (i: number, n: number): readonly number[] => NEIGHBOURS[n][i]

/** How many steps every square is from a goal row, walls counted, pawns ignored (-1: no way there). */
export function distances(b: Blocks, seat: Seat): Int16Array {
  const { n } = b
  const dist = new Int16Array(n * n).fill(-1)
  const queue = new Int16Array(n * n)
  let head = 0
  let tail = 0
  const g = goalRow(seat, n) * n
  for (let c = 0; c < n; c++) {
    dist[g + c] = 0
    queue[tail++] = g + c
  }
  while (head < tail) {
    const i = queue[head++]
    for (const j of steps(i, n)) {
      if (dist[j] !== -1 || blocked(b, i, j)) continue
      dist[j] = dist[i] + 1
      queue[tail++] = j
    }
  }
  return dist
}

/** Why a wall can't go here, or null if it can. */
export function wallProblem(live: Live, seat: Seat, down: boolean, at: number): 'none left' | 'off' | 'overlap' | 'sealed' | null {
  if (live.left[seat] <= 0) return 'none left'
  if (!Number.isInteger(at) || at < 0 || at >= (sideOf(live) - 1) ** 2) return 'off'
  if (overlaps(live, down, at)) return 'overlap'
  const b = blocksOf(live)
  addBlock(b, { seat, down, at })
  for (const s of [0, 1] as Seat[]) if (distances(b, s)[live.pos[s]] === -1) return 'sealed'
  return null
}

/** Would a wall here cross or overlap one already down? */
export function overlaps(live: Pick<Live, 'n' | 'walls'>, down: boolean, at: number): boolean {
  const g = sideOf(live) - 1
  for (const code of live.walls ?? []) {
    const w = wallOf(code)
    if (w.at === at) return true // the same spot either way, or crossing at the middle
    if (w.down === down) {
      // two squares long: the same line one square along overlaps too
      const r = Math.floor(at / g)
      const c = at % g
      const wr = Math.floor(w.at / g)
      const wc = w.at % g
      if (down ? wc === c && Math.abs(wr - r) === 1 : wr === r && Math.abs(wc - c) === 1) return true
    }
  }
  return false
}

/* ── Pawns ──────────────────────────────────────────────────────────── */

/**
 * Where the pawn on turn can go: one step any way a wall allows. Facing the other pawn, it jumps
 * straight over; if a wall or the edge stops that, it may go to either side of the other pawn.
 */
export function pawnMoves(pos: [number, number], seat: Seat, b: Blocks): number[] {
  const me = pos[seat]
  const them = pos[other(seat)]
  const out: number[] = []
  for (const j of steps(me, b.n)) {
    if (blocked(b, me, j)) continue
    if (j !== them) {
      out.push(j)
      continue
    }
    const d = j - me
    const beyond = j + d
    const straight = steps(j, b.n).includes(beyond) && !blocked(b, j, beyond)
    if (straight) out.push(beyond)
    else {
      for (const k of steps(j, b.n)) {
        if (k === me || k === beyond || blocked(b, j, k)) continue
        out.push(k)
      }
    }
  }
  return out
}

export const legalMoves = (live: Live) => pawnMoves(live.pos, live.turn, blocksOf(live))

/* ── Moves ──────────────────────────────────────────────────────────── */

export function move(live: Live, seat: Seat, to: number): Live | undefined {
  if (live.result || live.turn !== seat || !legalMoves(live).includes(to)) return undefined
  const pos = [...live.pos] as [number, number]
  const from = pos[seat]
  pos[seat] = to
  const moves = [...(live.moves ?? [0, 0])] as [number, number]
  moves[seat]++
  const next: Live = { ...live, pos, moves, turn: other(seat), last: { seat, from, to } }
  if (rowOf(to, sideOf(live)) === goalRow(seat, sideOf(live))) next.result = { winner: seat }
  return next
}

export function placeWall(live: Live, seat: Seat, down: boolean, at: number): Live | undefined {
  if (live.result || live.turn !== seat || wallProblem(live, seat, down, at)) return undefined
  const code = wallCode({ seat, down, at })
  const left = [...live.left] as [number, number]
  left[seat]--
  return { ...live, walls: [...(live.walls ?? []), code], left, turn: other(seat), last: { seat, wall: code } }
}

/** Steps a pawn still needs to reach its goal, walls counted. */
export function pathLeft(live: Live, seat: Seat): number {
  return distances(blocksOf(live), seat)[live.pos[seat]]
}

/** The squares of one shortest way home for a pawn (not counting where it stands). */
export function pathOf(live: Live, seat: Seat): number[] {
  const b = blocksOf(live)
  const dist = distances(b, seat)
  const out: number[] = []
  let i = live.pos[seat]
  while (dist[i] > 0) {
    const next = steps(i, b.n).find((j) => !blocked(b, i, j) && dist[j] === dist[i] - 1)
    if (next === undefined) break
    out.push(next)
    i = next
  }
  return out
}

export const wallsUsed = (live: Live, s: Seat) => (live.walls ?? []).filter((w) => wallOf(w).seat === s).length
