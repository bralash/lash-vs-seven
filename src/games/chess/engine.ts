import type { Seat } from '../../lobby/rooms'

/**
 * Chess, full rules: castling, en passant, promotion to any piece, check and checkmate, and draws by
 * stalemate, the same position three times, 50 moves each without a capture or a pawn move, or too
 * few pieces left to mate. A player can also resign, and the two can agree a draw.
 *
 * Whoever starts the match has the white pieces. Board: 64-char string, row by row from Black's back rank
 * (a8 = 0, h1 = 63). '.' empty · 'PNBRQK' White's · 'pnbrqk' Black's.
 */
export const N = 8
export const RESULT_MS = 2600
/** …longer when a king falls: the view comes down beside it */
export const FALL_MS = 4600
/** turns in a row (both players') without a capture or a pawn move before it's a draw */
export const QUIET_LIMIT = 100

export const START = 'rnbqkbnr' + 'pppppppp' + '.'.repeat(32) + 'PPPPPPPP' + 'RNBQKBNR'

export type Kind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k'
export type Promo = 'q' | 'r' | 'b' | 'n'
export const POINTS: Record<Kind, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
export const KIND_NAME: Record<Kind, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }

export const squareName = (i: number) => `${'abcdefgh'[i % N]}${N - (i >> 3)}`
export const kindOf = (v: string) => v.toLowerCase() as Kind

/* ── The position, in a form that's quick to search (bot.ts uses it too) ──────────── */

/** Piece codes: 1–6 = pawn, knight, bishop, rook, queen, king; White's positive, Black's negative. */
const CODE: Record<string, number> = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6 }
const LETTER = '.pnbrqk'

export interface Pos {
  b: Int8Array
  /** 1 = White to move, -1 = Black */
  side: 1 | -1
  /** bits: 1 White short, 2 White long, 4 Black short, 8 Black long */
  castle: number
  /** the square a pawn just skipped over (where en passant lands), or -1 */
  ep: number
  kings: [number, number]
}

/** A move packed in a number: from | to<<6 | promotion code<<12 | en passant<<15 | castling<<16 */
export type Move = number
const EP = 1 << 15
const CASTLE = 1 << 16
export const fromOf = (m: Move) => m & 63
export const toOf = (m: Move) => (m >> 6) & 63
export const promoOf = (m: Move) => (m >> 12) & 7

// where each kind of piece can go from each square, worked out once
const inside = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8
const hops = (deltas: number[][]) =>
  Array.from({ length: 64 }, (_, i) => deltas.map(([dr, dc]) => [(i >> 3) + dr, (i & 7) + dc]).filter(([r, c]) => inside(r, c)).map(([r, c]) => r * 8 + c))
const rays = (dirs: number[][]) =>
  Array.from({ length: 64 }, (_, i) =>
    dirs.map(([dr, dc]) => {
      const ray: number[] = []
      for (let r = (i >> 3) + dr, c = (i & 7) + dc; inside(r, c); r += dr, c += dc) ray.push(r * 8 + c)
      return ray
    }),
  )
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]]
const LINE = [[-1, 0], [1, 0], [0, -1], [0, 1]]
const KNIGHT = hops([[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]])
const KING = hops([...DIAG, ...LINE])
const DIAG_RAYS = rays(DIAG)
const LINE_RAYS = rays(LINE)
/** squares a White (0) or Black (1) pawn attacks */
const PAWN = [hops([[-1, -1], [-1, 1]]), hops([[1, -1], [1, 1]])]

/** castling rights lost when anything leaves or lands on a corner or a king's square */
const RIGHTS = new Uint8Array(64).fill(15)
RIGHTS[63] = 14
RIGHTS[56] = 13
RIGHTS[60] = 12
RIGHTS[7] = 11
RIGHTS[0] = 7
RIGHTS[4] = 3

/** The squares holding `by`'s pieces that attack square `i`. Stops at the first when `any`. */
function attackersOf(b: Int8Array, i: number, by: 1 | -1, any: boolean): number[] {
  const out: number[] = []
  // a White pawn attacks upwards, so it stands where a Black pawn on `i` would attack
  for (const s of PAWN[by === 1 ? 1 : 0][i]) if (b[s] === by) out.push(s)
  if (any && out.length) return out
  for (const s of KNIGHT[i]) if (b[s] === 2 * by) out.push(s)
  if (any && out.length) return out
  for (const s of KING[i]) if (b[s] === 6 * by) out.push(s)
  if (any && out.length) return out
  for (const [set, slider] of [[DIAG_RAYS[i], 3], [LINE_RAYS[i], 4]] as const)
    for (const ray of set)
      for (const s of ray) {
        const v = b[s]
        if (!v) continue
        if (v === slider * by || v === 5 * by) {
          out.push(s)
          if (any) return out
        }
        break
      }
  return out
}

/** the same question, yes or no, without building a list (the search asks it constantly) */
export function attacked(b: Int8Array, i: number, by: 1 | -1): boolean {
  const pawns = PAWN[by === 1 ? 1 : 0][i]
  for (let k = 0; k < pawns.length; k++) if (b[pawns[k]] === by) return true
  const kn = KNIGHT[i]
  for (let k = 0; k < kn.length; k++) if (b[kn[k]] === 2 * by) return true
  const ki = KING[i]
  for (let k = 0; k < ki.length; k++) if (b[ki[k]] === 6 * by) return true
  for (let kind = 0; kind < 2; kind++) {
    const set = kind ? LINE_RAYS[i] : DIAG_RAYS[i]
    const slider = (kind ? 4 : 3) * by
    for (let d = 0; d < 4; d++) {
      const ray = set[d]
      for (let k = 0; k < ray.length; k++) {
        const v = b[ray[k]]
        if (!v) continue
        if (v === slider || v === 5 * by) return true
        break
      }
    }
  }
  return false
}

export const inCheck = (p: Pos, side = p.side) => attacked(p.b, p.kings[side === 1 ? 0 : 1], -side as 1 | -1)

/** Every move the pieces can make, before asking whether it leaves the king in check. */
export function pseudoMoves(p: Pos, capturesOnly = false): Move[] {
  const { b, side } = p
  const out: Move[] = []
  for (let i = 0; i < 64; i++) {
    const v = b[i] * side
    if (v <= 0) continue
    if (v === 1) {
      const last = side === 1 ? 0 : 7
      const push = (to: number, flag = 0) => {
        if (to >> 3 === last) for (let q = 5; q >= 2; q--) out.push(i | (to << 6) | (q << 12))
        else out.push(i | (to << 6) | flag)
      }
      const one = i - 8 * side
      if (!b[one] && (!capturesOnly || one >> 3 === last)) {
        push(one)
        const two = one - 8 * side
        if (i >> 3 === (side === 1 ? 6 : 1) && !b[two]) out.push(i | (two << 6))
      }
      const hits = PAWN[side === 1 ? 0 : 1][i]
      for (let k = 0; k < hits.length; k++) {
        const to = hits[k]
        if (b[to] * side < 0) push(to)
        else if (to === p.ep) out.push(i | (to << 6) | EP)
      }
    } else if (v === 2 || v === 6) {
      const tos = v === 2 ? KNIGHT[i] : KING[i]
      for (let k = 0; k < tos.length; k++) {
        const t = b[tos[k]] * side
        if (t < 0 || (!t && !capturesOnly)) out.push(i | (tos[k] << 6))
      }
      if (v === 6 && !capturesOnly) {
        const short = side === 1 ? 1 : 4
        const them = -side as 1 | -1
        if (p.castle & short && !b[i + 1] && !b[i + 2] && !attacked(b, i, them) && !attacked(b, i + 1, them)) out.push(i | ((i + 2) << 6) | CASTLE)
        if (p.castle & (short * 2) && !b[i - 1] && !b[i - 2] && !b[i - 3] && !attacked(b, i, them) && !attacked(b, i - 1, them)) out.push(i | ((i - 2) << 6) | CASTLE)
      }
    } else {
      for (let kind = v === 4 ? 1 : 0; kind < (v === 3 ? 1 : 2); kind++) {
        const set = kind ? LINE_RAYS[i] : DIAG_RAYS[i]
        for (let d = 0; d < 4; d++) {
          const ray = set[d]
          for (let k = 0; k < ray.length; k++) {
            const t = b[ray[k]] * side
            if (t > 0) break
            if (t < 0) {
              out.push(i | (ray[k] << 6))
              break
            }
            if (!capturesOnly) out.push(i | (ray[k] << 6))
          }
        }
      }
    }
  }
  return out
}

/** What `make` changed, for `unmake` to put back. */
export interface Undo {
  taken: number
  castle: number
  ep: number
}

export function make(p: Pos, m: Move): Undo {
  const { b, side } = p
  const from = m & 63
  const to = (m >> 6) & 63
  const piece = b[from]
  const undo: Undo = { taken: b[to], castle: p.castle, ep: p.ep }
  const promo = (m >> 12) & 7
  b[from] = 0
  b[to] = promo ? promo * side : piece
  if (m & EP) {
    undo.taken = -side
    b[to + 8 * side] = 0
  } else if (m & CASTLE) {
    const short = to > from
    b[short ? to + 1 : to - 2] = 0
    b[short ? to - 1 : to + 1] = 4 * side
  }
  if (piece === 6 * side) p.kings[side === 1 ? 0 : 1] = to
  p.castle &= RIGHTS[from] & RIGHTS[to]
  p.ep = piece === side && Math.abs(to - from) === 16 ? (from + to) >> 1 : -1
  p.side = -side as 1 | -1
  return undo
}

export function unmake(p: Pos, m: Move, u: Undo) {
  const side = -p.side as 1 | -1
  const { b } = p
  const from = m & 63
  const to = (m >> 6) & 63
  const piece = (m >> 12) & 7 ? side : b[to]
  b[from] = piece
  if (m & EP) {
    b[to] = 0
    b[to + 8 * side] = u.taken
  } else {
    b[to] = u.taken
    if (m & CASTLE) {
      const short = to > from
      b[short ? to + 1 : to - 2] = 4 * side
      b[short ? to - 1 : to + 1] = 0
    }
  }
  if (piece === 6 * side) p.kings[side === 1 ? 0 : 1] = from
  p.castle = u.castle
  p.ep = u.ep
  p.side = side
}

export function legalMoves(p: Pos): Move[] {
  const side = p.side
  return pseudoMoves(p).filter((m) => {
    const u = make(p, m)
    const ok = !inCheck(p, side)
    unmake(p, m, u)
    return ok
  })
}

/* ── The match, as it's kept in the room ──────────────────────────────────────────── */

export type How = 'checkmate' | 'resign' | 'stalemate' | 'repeat' | 'quiet' | 'material' | 'agreed'

export interface Last {
  from: number
  to: number
  /** what it took, and the square that stood on (not always `to`: en passant) */
  took?: string
  tookAt?: number
  /** castling: the rook's own hop */
  rook?: [number, number]
  /** a pawn became this piece */
  promo?: Promo
}

export interface Live {
  board: string
  turn: Seat
  /** plays White's side */
  starter: Seat
  /** which castles are still allowed, e.g. "KQkq"; "-" for none */
  castle: string
  /** the square a pawn just skipped, for en passant (missing: none) */
  ep?: number
  /** turns in a row without a capture or a pawn move */
  quiet: number
  /** turns played */
  turns: number
  /** fingerprints of every position since the last capture or pawn move, this one included */
  seen: string[]
  /** what each seat has taken, in order ("-" first, so it's never empty) */
  taken: [string, string]
  last?: Last
  /** this seat is offering a draw */
  offer?: Seat
  result?: { winner: Seat | -1; how: How }
}

export const ownerOf = (live: Pick<Live, 'starter'>, v: string): Seat | null =>
  v === '.' ? null : ((v === v.toUpperCase() ? live.starter : 1 - live.starter) as Seat)

export function toPos(live: Pick<Live, 'board' | 'turn' | 'starter' | 'castle' | 'ep'>): Pos {
  const b = new Int8Array(64)
  const kings: [number, number] = [-1, -1]
  for (let i = 0; i < 64; i++) {
    const v = live.board[i]
    if (v === '.') continue
    const low = v.toLowerCase()
    b[i] = v === low ? -CODE[low] : CODE[low]
    if (low === 'k') kings[v === low ? 1 : 0] = i
  }
  const castle = [...'KQkq'].reduce((bits, c, k) => (live.castle.includes(c) ? bits | (1 << k) : bits), 0)
  return { b, side: live.turn === live.starter ? 1 : -1, castle, ep: live.ep ?? -1, kings }
}

const boardOf = (b: Int8Array) => Array.from(b, (v) => (v > 0 ? LETTER[v].toUpperCase() : LETTER[-v])).join('')
const castleOf = (bits: number) => [...'KQkq'].filter((_, k) => bits & (1 << k)).join('') || '-'

/** A short fingerprint of a position: pieces, who's to move, castling, and en passant if it's really on. */
export function fingerprint(p: Pos): string {
  // a skipped square only makes the position different when a pawn can actually take there
  const ep = p.ep >= 0 && legalMoves(p).some((m) => m & EP) ? p.ep : -1
  const s = `${boardOf(p.b)}${p.side}${p.castle}/${ep}`
  let a = 0xdeadbeef
  let b = 0x41c6ce57
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    a = Math.imul(a ^ c, 2654435761)
    b = Math.imul(b ^ c, 1597334677)
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909)
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}

/** Neither side has enough left to mate: bare kings, one knight or bishop, or only bishops on one colour. */
export function tooFew(b: Int8Array): boolean {
  let knights = 0
  const bishops = [0, 0]
  for (let i = 0; i < 64; i++) {
    const v = Math.abs(b[i])
    if (v === 1 || v === 4 || v === 5) return false
    if (v === 2) knights++
    if (v === 3) bishops[((i >> 3) + i) & 1]++
  }
  if (knights) return knights === 1 && !bishops[0] && !bishops[1]
  return !bishops[0] || !bishops[1]
}

export function freshLive(starter: Seat): Live {
  const live: Live = { board: START, turn: starter, starter, castle: 'KQkq', quiet: 0, turns: 0, seen: [], taken: ['-', '-'] }
  return { ...live, seen: [fingerprint(toPos(live))] }
}

export interface Step {
  from: number
  to: number
  /** a pawn reaching the far row: ask what it becomes */
  promo: boolean
  /** takes something (en passant included) */
  takes: boolean
}

/** Every legal move for whoever's turn it is (a promotion is listed once). */
export function legalSteps(live: Live): Step[] {
  if (live.result) return []
  return legalMoves(toPos(live))
    .filter((m) => !promoOf(m) || promoOf(m) === 5)
    .map((m) => ({ from: fromOf(m), to: toOf(m), promo: !!promoOf(m), takes: live.board[toOf(m)] !== '.' || !!(m & EP) }))
}

/** The king in check, if the player to move is in check, and the pieces giving it. */
export function checkOn(live: Live): { king: number; by: number[] } | null {
  const p = toPos(live)
  const king = p.kings[p.side === 1 ? 0 : 1]
  const by = attackersOf(p.b, king, -p.side as 1 | -1, false)
  return by.length ? { king, by } : null
}

/** Play one move — a pure function of the position, used inside the database transaction. */
export function play(live: Live, seat: Seat, from: number, to: number, promo: Promo = 'q'): Live | undefined {
  if (live.result || live.turn !== seat) return undefined
  const p = toPos(live)
  const m = legalMoves(p).find((x) => fromOf(x) === from && toOf(x) === to && (!promoOf(x) || promoOf(x) === CODE[promo]))
  if (m === undefined) return undefined

  const pawn = kindOf(live.board[from]) === 'p'
  const tookAt = m & EP ? to + 8 * p.side : to
  const took = live.board[tookAt]
  make(p, m)

  const last: Last = { from, to }
  if (took !== '.') {
    last.took = took
    last.tookAt = tookAt
  }
  if (m & CASTLE) last.rook = to > from ? [to + 1, to - 1] : [to - 2, to + 1]
  if (promoOf(m)) last.promo = promo

  // the database refuses undefined, so fields that don't apply are left out altogether
  const { ep: _e, offer: _o, last: _l, ...rest } = live
  const other = (1 - seat) as Seat
  const fresh = pawn || took !== '.'
  const mark = fingerprint(p)
  const taken: [string, string] = [...live.taken]
  if (took !== '.') taken[seat] += kindOf(took)
  const next: Live = {
    ...rest,
    board: boardOf(p.b),
    turn: other,
    castle: castleOf(p.castle),
    quiet: fresh ? 0 : live.quiet + 1,
    turns: live.turns + 1,
    seen: fresh ? [mark] : [...live.seen, mark],
    taken,
    last,
  }
  if (p.ep >= 0) next.ep = p.ep
  // your own offer stands while they think; their moving on turns yours down
  if (live.offer === seat) next.offer = seat

  if (!legalMoves(p).length) next.result = inCheck(p) ? { winner: seat, how: 'checkmate' } : { winner: -1, how: 'stalemate' }
  else if (tooFew(p.b)) next.result = { winner: -1, how: 'material' }
  else if (next.seen.filter((x) => x === mark).length >= 3) next.result = { winner: -1, how: 'repeat' }
  else if (next.quiet >= QUIET_LIMIT) next.result = { winner: -1, how: 'quiet' }
  if (next.result) delete next.offer
  return next
}

/** Give up: the other player wins. Allowed at any time, not only on your turn. */
export function resign(live: Live, seat: Seat): Live | undefined {
  if (live.result) return undefined
  const { offer: _o, ...rest } = live
  return { ...rest, result: { winner: (1 - seat) as Seat, how: 'resign' } }
}

/** Offer a draw, or accept the one the other player is offering. */
export function offerDraw(live: Live, seat: Seat): Live | undefined {
  if (live.result || live.offer === seat) return undefined
  if (live.offer === undefined) return { ...live, offer: seat }
  return agreeDraw(live)
}

export function agreeDraw(live: Live): Live | undefined {
  if (live.result) return undefined
  const { offer: _o, ...rest } = live
  return { ...rest, result: { winner: -1, how: 'agreed' } }
}

/** Turn down the other player's offer. */
export function declineDraw(live: Live, seat: Seat): Live | undefined {
  if (live.result || live.offer === undefined || live.offer === seat) return undefined
  const { offer: _o, ...rest } = live
  return rest
}

/** the pieces a seat has taken, most valuable first */
export const takenBy = (live: Live, seat: Seat): Kind[] =>
  ([...live.taken[seat]].filter((k) => k !== '-') as Kind[]).sort((a, b) => POINTS[b] - POINTS[a])
export const pointsOf = (live: Live, seat: Seat) => takenBy(live, seat).reduce((n, k) => n + POINTS[k], 0)
/** full moves played, counting a pair of turns as one */
export const movesPlayed = (live: Live) => Math.ceil(live.turns / 2)

export const HOW_LINE: Record<How, string> = {
  checkmate: 'Checkmate',
  resign: 'By resignation',
  stalemate: 'Stalemate: no legal move, not in check',
  repeat: 'The same position three times',
  quiet: '50 moves each with no capture or pawn move',
  material: 'Not enough pieces left to checkmate',
  agreed: 'Agreed between you',
}
