/** a seat at the table, 0–3 (two players use 0 and 1) */
export type Seat = number

/**
 * Ludo, as the classic Lash vs Seven version played it.
 *
 * Positions per token: 0 = in the yard, 1–51 = round the outer track counted from that colour's exit
 * square, 52–56 = its home column, 57 = home. (Each colour skips the one track square just before
 * its own exit and turns into its home column instead. A back kick can still put a token there: that's
 * BEHIND, -1, and it comes past its exit and goes all the way round from there.)
 *
 *  - Roll a 6 to bring a token out onto your exit square. Only an opponent's blockade there stops it.
 *  - Every 6 earns another roll, which may be taken straight away: the dice rolled so far are held
 *    (`hand`) and spent one by one, or added together for one token. Nothing left to do with them, and
 *    no roll owed, ends the turn. (House rule, 2026-12-26; before, a 6 had to be moved first, and a 6
 *    with no move ended the turn.)
 *  - Two tokens of one colour on a track square are a blockade: nothing can pass or land on it,
 *    and it can't be captured.
 *  - Land on an opponent's lone token: it goes back to its yard.
 *  - Line kick: after landing, if an opponent's lone token sits on the square directly across the
 *    arm (the parallel lane), it goes back to its yard and your token jumps to its square. A token of
 *    any colour in the home column between the two squares blocks it. (House rule, 2026-12-26.)
 *  - Back kick: when going *backwards* by the roll would capture (directly or by line kick), you may
 *    choose that instead of moving forward. But never onto a square the same token has already counted
 *    over this turn (`went`): with a 6 and a 1, you can't go six, past a token five ahead, then one
 *    back to kick it. Another of your tokens still may. (House rule, 2026-12-26.) The one square a colour
 *    never visits, just behind its exit, can be kicked too: the token stands there (BEHIND) and still has
 *    its whole lap to go. (For a few hours on 2026-12-28 it went on into its home column, nearly home.)
 *  - Counting on to an opponent's token always kicks it. A line kick or a back kick is a choice: the
 *    token can stay where it lands, facing theirs across the arm. (House rule, 2026-12-26.)
 *  - A 6 by itself only kicks (any of the three ways) if you have another token out on the board to use the
 *    bonus roll on. Otherwise the token just lands next to the opponent's and both stay there, so
 *    you can't kick a token just because it was in your way. (House rule, added 2026-10-08.)
 *  - A token that has kicked is done for the turn (`done`): any dice left, and any roll still to come, are for
 *    other tokens. So with some left, it can only kick if you have another token to use them on; if not, it
 *    lands beside theirs, or counts on past it. (House rule, 2026-12-26.)
 *  - The home column needs an exact roll. First to bring every token home wins.
 *  - Quick: one colour each (diagonal opposites). Full: two colours each, eight tokens.
 *  - Three or four players: one colour each, round the board clockwise from player 1's, and turns go
 *    round the board the same way. Everyone else's tokens are fair game. First home wins.
 */
export type Color = 'red' | 'blue' | 'green' | 'yellow'
export const COLORS: Color[] = ['red', 'blue', 'green', 'yellow']
export const OFFSET: Record<Color, number> = { red: 0, blue: 13, green: 26, yellow: 39 }
export const OPPOSITE: Record<Color, Color> = { red: 'green', green: 'red', blue: 'yellow', yellow: 'blue' }
export const HOME = 57
/** on the square just behind its own exit, put there by a back kick, with the whole lap to go */
export const BEHIND = -1
/** squares counted so far: none yet from BEHIND, so a 1 brings it onto its exit */
const along = (pos: number) => Math.max(0, pos)
const COLUMN = 52

/* ── Board geometry: a 15×15 grid, [col, row] ───────────────────────── */

/** the 52 outer squares, clockwise from red's exit */
export const TRACK: [number, number][] = [
  [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  [7, 0], [8, 0],
  [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
  [14, 7], [14, 8],
  [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  [7, 14], [6, 14],
  [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  [0, 7], [0, 6],
]

export const HOME_COL: Record<Color, [number, number][]> = {
  red: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  blue: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  green: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
}

/** top-left cell of each colour's 6×6 yard: red top-left, blue top-right, green bottom-right, yellow bottom-left */
export const YARD: Record<Color, [number, number]> = { red: [0, 0], blue: [9, 0], green: [9, 9], yellow: [0, 9] }

/** The square directly across the arm (the other outer lane, same distance out), or -1. */
const PARTNER: number[] = TRACK.map(([c, r]) => {
  const find = (cc: number, rr: number) => TRACK.findIndex(([x, y]) => x === cc && y === rr)
  if ((r === 6 || r === 8) && (c <= 5 || c >= 9)) return find(c, r === 6 ? 8 : 6)
  if ((c === 6 || c === 8) && (r <= 5 || r >= 9)) return find(c === 6 ? 8 : 6, r)
  return -1
})
export const partnerOf = (abs: number) => PARTNER[abs]
/** the home-column square between a track square and the one across the arm, as "col,row" ('' where there's none) */
const BETWEEN: string[] = TRACK.map(([c, r], k) => {
  if (PARTNER[k] < 0) return ''
  const [pc, pr] = TRACK[PARTNER[k]]
  const mid = `${(c + pc) / 2},${(r + pr) / 2}`
  return COLORS.some((col) => HOME_COL[col].some((h) => h.join() === mid)) ? mid : ''
})

/** Where a token is, as a board cell (centre at +0.5); null in the yard or home (drawn specially). */
export function cellOf(color: Color, pos: number): [number, number] | null {
  if (pos >= COLUMN && pos < HOME) return HOME_COL[color][pos - COLUMN]
  return TRACK[absOf(color, pos)] ?? null
}

/* ── State ──────────────────────────────────────────────────────────── */

export interface Kick {
  c: Color
  i: number
  /** where the victim was, so the screen can show it there until the move lands */
  from: number
}

/** The last move, so both screens can animate it. */
export interface LastMove {
  n: number
  c: Color
  i: number
  /** each square the token passes through, in order (its own position numbers) */
  path: number[]
  back?: boolean
  kicks?: Kick[]
  /** a line kick moved the token on to the victim's square */
  jump?: number
}

export interface Live {
  mode: 'quick' | 'full'
  /** each seat's colours (a seat that's empty or has left has none) */
  colors: Color[][]
  /** the seats still playing, in turn order (round the board) */
  order?: Seat[]
  tokens: Partial<Record<Color, number[]>>
  turn: Seat
  /** the player on turn holds dice they can move with */
  rolled: boolean
  /** the dice they've rolled and not used yet: any number of sixes, and at most one other */
  hand?: number[]
  /** their last roll was a 6 and the roll it earned hasn't been taken: they may roll, even with dice in hand */
  again?: boolean
  /** the track squares each token has counted forward over this turn, where it set off from included (see `mark`): it can't back kick onto them */
  went?: string[]
  /** the tokens that have kicked this turn (colour and number): they can't move again in it */
  done?: string[]
  /** the die on show: value, who rolled it, a counter (so a repeat roll still animates), and whether it had no move */
  die?: { v: number; s: Seat; n: number; none?: boolean }
  last?: LastMove
  /** captures (direct + line kicks) by seat */
  caps: number[]
  /** what the feats need (a game saved before feats has none — treated as nothing yet) */
  fx?: Fx
  winner?: Seat
}

/**
 * Feat tracking, updated by `move` the same way on every phone.
 *  - `hit`: bitmask of the seats that have had a token kicked back to the yard this game.
 *  - `owe`: per seat, the seat that last kicked one of its tokens, if it hasn't kicked anyone since (-1 none).
 *  - `rev`: bitmask of the seats that earned Revenge.
 * Revenge, exactly: when you kick (any of the three ways) and among the tokens kicked by that move is
 * one of `owe[you]` — the last player to kick you — you earn it. Your next kick of anyone clears
 * `owe[you]` whatever it hits, so it has to be the very next time you kick. If someone else kicks you
 * first, they become the one you owe; if the same player kicks you again it stays them.
 */
export interface Fx {
  hit?: number
  owe?: number[]
  rev?: number
}
const NO_OWE = [-1, -1, -1, -1]

/** the other player, in a two-player game (Ops' brain) */
export const other = (s: Seat) => (1 - s) as Seat

/**
 * A new game for the players in `seats` (seat numbers, in seat order). Two players: player 1 takes
 * `p1` (and, with two colours each, the colour diagonally across); the other player the rest.
 * Three or four: one colour each, round the board clockwise from `p1`. `start` picks who rolls
 * first, counted along the turn order (it wraps).
 */
export function freshLive(mode: 'quick' | 'full', p1: Color, start: number, seats: Seat[] = [0, 1]): Live {
  const colors: Color[][] = []
  let order = [...seats]
  if (seats.length <= 2) {
    const [a, b] = [seats[0] ?? 0, seats[1] ?? 1]
    const pair: Color[] = [p1, OPPOSITE[p1]]
    colors[a] = mode === 'full' ? pair : [p1]
    colors[b] = mode === 'full' ? COLORS.filter((c) => !pair.includes(c)) : [OPPOSITE[p1]]
  } else {
    mode = 'quick'
    const from = COLORS.indexOf(p1)
    seats.forEach((s, k) => (colors[s] = [COLORS[(from + k) % 4]]))
    order = [...seats]
  }
  for (let s = 0; s < colors.length; s++) colors[s] ??= []
  const tokens: Partial<Record<Color, number[]>> = {}
  for (const c of colors.flat()) tokens[c] = [0, 0, 0, 0]
  return { mode, colors, order, tokens, turn: order[((start % order.length) + order.length) % order.length], rolled: false, caps: [0, 0, 0, 0], fx: { hit: 0, owe: [...NO_OWE], rev: 0 } }
}

const toks = (live: Live, c: Color) => live.tokens[c] ?? []
export const colorsOf = (live: Live, s: Seat) => live.colors[s] ?? []
/** every colour in play (the database can hand back a gap for a seat with none) */
export const allColors = (live: Live) => live.colors.flatMap((cs) => cs ?? [])
/** the seats still playing, in turn order (a game saved before 3–4 players: whoever has colours) */
export const orderOf = (live: Live): Seat[] => live.order ?? live.colors.flatMap((cs, s) => (cs?.length ? [s] : []))
export const seatOf = (live: Live, c: Color): Seat => live.colors.findIndex((cs) => cs?.includes(c))
const active = allColors
/** whose turn it is after `seat`'s */
export function nextSeat(live: Live, seat: Seat): Seat {
  const order = orderOf(live)
  const k = order.indexOf(seat)
  return order[(k + 1) % order.length] ?? seat
}
/** everyone else's colours, from `seat`'s side */
const enemyColors = (live: Live, seat: Seat) => orderOf(live).flatMap((s) => (s === seat ? [] : colorsOf(live, s)))

/** absolute track square of a token, or -1 off the outer track */
export function absOf(color: Color, pos: number) {
  if (pos === BEHIND) return (OFFSET[color] + 51) % 52
  return pos >= 1 && pos < COLUMN ? (pos - 1 + OFFSET[color]) % 52 : -1
}
/** a colour's position number for an absolute track square (52 = the one square it never visits) */
const relOf = (color: Color, abs: number) => ((abs - OFFSET[color] + 52) % 52) + 1

/** where a token that has gone back to a track square is */
const backTo = (color: Color, abs: number) => (relOf(color, abs) === COLUMN ? BEHIND : relOf(color, abs))

function countAt(live: Live, color: Color, abs: number) {
  return toks(live, color).filter((p) => absOf(color, p) === abs).length
}
/** two of one colour on a square — any colour, yours included */
export function blockadeAt(live: Live, abs: number) {
  return active(live).some((c) => countAt(live, c, abs) >= 2)
}
function enemyBlockadeAt(live: Live, seat: Seat, abs: number) {
  return enemyColors(live, seat).some((c) => countAt(live, c, abs) >= 2)
}

/** Can this token move forward by `roll` (one die, or several added together)? */
export function canMove(live: Live, color: Color, i: number, roll: number): boolean {
  const pos = toks(live, color)[i]
  if (!roll || pos === undefined || pos === HOME || live.done?.includes(color + i)) return false
  if (pos === 0) return roll === 6 && !enemyBlockadeAt(live, seatOf(live, color), OFFSET[color])
  if (pos + roll > HOME) return false
  if (pos >= COLUMN) return true
  return clearAhead(live, color, along(pos), roll)
}
/** no blockade on the track squares this token would pass */
function clearAhead(live: Live, color: Color, pos: number, roll: number) {
  const end = Math.min(pos + roll, COLUMN - 1)
  for (let p = pos + 1; p <= end; p++) if (blockadeAt(live, absOf(color, p))) return false
  return true
}

type Victim = { c: Color; i: number }
/** The token's own colour is entering a square: which opponent tokens could it take there? */
function victimsAt(live: Live, seat: Seat, abs: number): Victim[] {
  const out: Victim[] = []
  if (abs < 0) return out
  for (const c of enemyColors(live, seat)) {
    if (countAt(live, c, abs) >= 2) continue // a blockade can't be taken
    toks(live, c).forEach((p, i) => absOf(c, p) === abs && out.push({ c, i }))
  }
  return out
}

/**
 * May this token kick with `roll`? It can't move again this turn if it does, so with dice left over or a roll
 * still owed there must be another token to use them on: one out on the board, or one in the yard that a 6 left
 * over brings out. A 6 by itself always needs another token out on the board.
 */
function mayKick(live: Live, color: Color, i: number, roll: number) {
  const seat = seatOf(live, color)
  const left = spend(handOf(live), roll) ?? []
  const owed = mayRollAgain(live)
  const rest = owed || left.length > 0
  if (roll !== 6 && !rest) return true
  const others = colorsOf(live, seat).flatMap((c) => toks(live, c).map((p, k) => ({ c, k, p }))).filter((t) => t.c !== color || t.k !== i)
  if (others.some((t) => t.p !== 0 && t.p < HOME && !(rest && live.done?.includes(t.c + t.k)))) return true
  return roll !== 6 && !owed && left.includes(6) && others.some((t) => canMove(live, t.c, t.k, 6))
}

/** Whom a token landing on a track square could kick: on the square itself, and across the arm from it. */
function targets(live: Live, color: Color, i: number, abs: number, roll: number): { hit: Victim[]; line: Victim[] } {
  if (abs < 0 || !mayKick(live, color, i, roll)) return { hit: [], line: [] }
  const seat = seatOf(live, color)
  const p = partnerOf(abs)
  const shut = !!BETWEEN[abs] && active(live).some((c) => toks(live, c).some((q) => q >= COLUMN && q < HOME && cellOf(c, q)!.join() === BETWEEN[abs]))
  return { hit: victimsAt(live, seat, abs), line: p >= 0 && !shut ? victimsAt(live, seat, p) : [] }
}

/** one token on one track square, as `went` keeps it */
const mark = (color: Color, i: number, abs: number) => `${color}${i}:${abs}`

/**
 * Back kick: going backwards by `roll` lands where it could capture — on an opponent or across the
 * arm from one. Returns the landing position, or null. (Like the classic game, a token near its exit
 * can go back past it onto the far end of its lap, or stop on the square just behind it, BEHIND; and
 * a blockade within the same distance ahead rules it out. So whoever can back kick can also go
 * forward with one of their dice.) Not onto a square this token went over earlier in the turn.
 */
export function backKick(live: Live, color: Color, i: number, roll: number): number | null {
  const pos = toks(live, color)[i]
  if (!roll || roll >= 52 || live.done?.includes(color + i) || pos === undefined || pos === 0 || pos >= COLUMN || !clearAhead(live, color, along(pos), roll)) return null
  const start = absOf(color, pos)
  const land = (start - roll + 52) % 52
  if (live.went?.includes(mark(color, i, land))) return null
  for (let s = 1; s <= roll; s++) if (blockadeAt(live, (start - s + 52) % 52)) return null
  const { hit, line } = targets(live, color, i, land, roll)
  return hit.length || line.length ? backTo(color, land) : null
}

/* ── The dice in hand ───────────────────────────────────────────────── */

/** the roll a 6 earned is still to come (a game saved before dice could be held: after moving the 6) */
export const mayRollAgain = (live: Live) => live.winner === undefined && (live.again ?? (live.rolled && live.die?.v === 6))
/** may the player on turn roll now? */
export const canRoll = (live: Live) => live.winner === undefined && (!live.rolled || mayRollAgain(live))
/** the dice the player on turn holds (an old game has just the one showing) */
export function handOf(live: Live): number[] {
  if (live.rolled) return live.hand?.length ? live.hand : live.die ? [live.die.v] : []
  return live.again ? (live.hand ?? []) : []
}
/**
 * Every total the dice in hand can make. There's at most one die that isn't a 6, so a total says
 * exactly which dice it's made of.
 */
export function totals(hand: number[]): number[] {
  const sixes = hand.filter((v) => v === 6).length
  const rest = hand.find((v) => v !== 6)
  const out: number[] = []
  for (let k = 0; k <= sixes; k++) {
    if (k) out.push(k * 6)
    if (rest) out.push(k * 6 + rest)
  }
  return out.sort((a, b) => a - b)
}
/** the hand with the dice that make `n` taken out, or undefined if they aren't there */
export function spend(hand: number[], n: number): number[] | undefined {
  const left = [...hand]
  for (const v of [...Array(Math.floor(n / 6)).fill(6), ...(n % 6 ? [n % 6] : [])]) {
    const k = left.indexOf(v)
    if (k < 0) return undefined
    left.splice(k, 1)
  }
  return left
}

/** One thing the player on turn can do with their dice. */
export interface Play {
  c: Color
  i: number
  /** how far: one die, or several added together */
  n: number
  back?: boolean
  /** 'hit': it lands on someone, who is kicked. 'line': kick across the arm and jump there (and whoever
   * is on the landing square goes too). None: there's nobody on the square it lands on. */
  kick?: 'hit' | 'line'
}

/** Everything the player on turn can do with the dice they hold. */
export function plays(live: Live): Play[] {
  if (!live.rolled || live.winner !== undefined) return []
  const out: Play[] = []
  for (const n of totals(handOf(live)))
    for (const c of colorsOf(live, live.turn))
      toks(live, c).forEach((pos, i) => {
        const land = (to: number, back: boolean) => {
          const { hit, line } = targets(live, c, i, absOf(c, to), n)
          if (!back && !hit.length) out.push({ c, i, n })
          if (hit.length) out.push({ c, i, n, back, kick: 'hit' })
          if (line.length) out.push({ c, i, n, back, kick: 'line' })
        }
        if (canMove(live, c, i, n)) land(pos === 0 ? 1 : along(pos) + n, false)
        const b = backKick(live, c, i, n)
        if (b !== null) land(b, true)
      })
  return out
}

/** can `seat` use any of these dice? (adding them up never opens a move that one of them alone doesn't) */
function anyMove(live: Live, seat: Seat, hand: number[]) {
  return hand.some((v) => colorsOf(live, seat).some((c) => toks(live, c).some((_, i) => canMove(live, c, i, v))))
}

/** Why tapping this token does nothing with `n` (the dice chosen, added up): it's yours and can't move, or theirs and can't be kicked. */
export function whyNot(live: Live, color: Color, i: number, n: number): string {
  const seat = live.turn
  const pos = toks(live, color)[i]
  if (colorsOf(live, seat).includes(color)) {
    if (pos === HOME) return 'That one’s home'
    if (live.done?.includes(color + i)) return 'It kicked, so it rests now'
    if (pos === 0) return handOf(live).includes(6) ? 'Two together block the way out' : 'It needs a six to come out'
    if (along(pos) + n > HOME) return `It needs ${HOME - pos} or less`
    return 'Two together block the way'
  }
  if (pos === 0) return 'That one’s still in its yard'
  if (pos >= COLUMN) return 'It’s safe there'
  const abs = absOf(color, pos)
  if (countAt(live, color, abs) >= 2) return 'Two together can’t be kicked'
  const across = partnerOf(abs)
  for (const c of colorsOf(live, seat))
    for (const [k, p] of toks(live, c).entries()) {
      if (p === HOME) continue
      const start = absOf(c, p)
      const back = start < 0 ? -1 : (start - n + 52) % 52
      const reach = (canMove({ ...live, done: [] }, c, k, n) ? [absOf(c, p === 0 ? 1 : along(p) + n)] : []).concat(back < 0 ? [] : [back])
      const land = reach.find((a) => a >= 0 && (a === abs || a === across))
      if (land === undefined) continue
      if (live.done?.includes(c + k)) return 'Your token has kicked already'
      if (!mayKick(live, c, k, n)) return n === 6 ? 'A lone six can’t kick' : 'You need another token to play too'
      if (land === back && live.went?.includes(mark(c, k, land))) return 'You passed them, so no going back'
      if (land !== abs) return 'Someone’s in between'
    }
  return `${n} doesn’t reach them`
}

/** A yard token can't come out on a 6 because an opponent's blockade sits on the exit. */
export function exitBlocked(live: Live, seat: Seat): boolean {
  return colorsOf(live, seat).some((c) => toks(live, c).includes(0) && enemyBlockadeAt(live, seat, OFFSET[c]))
}

/* ── Moves ──────────────────────────────────────────────────────────── */

export function roll(live: Live, seat: Seat, v: number): Live | undefined {
  if (live.turn !== seat || !canRoll(live) || !(v >= 1 && v <= 6)) return undefined
  const die = { v, s: seat, n: (live.die?.n ?? 0) + 1 }
  const hand = [...handOf(live), v]
  const again = v === 6
  if (anyMove(live, seat, hand)) return { ...live, die, hand, again, rolled: true }
  // a 6 always earns its roll, even with nothing to move yet
  if (again) return { ...live, die, hand, again, rolled: false }
  return { ...live, die: { ...die, none: true }, hand: [], again: false, went: [], done: [], rolled: false, turn: nextSeat(live, seat) }
}

export function move(live: Live, seat: Seat, { c: color, i, n: r, back, kick }: Play): Live | undefined {
  if (!live.rolled || live.turn !== seat || live.winner !== undefined || !colorsOf(live, seat).includes(color)) return undefined
  const hand = r > 0 ? spend(handOf(live), r) : undefined
  if (!hand) return undefined
  const from = toks(live, color)[i]
  let to: number
  let path: number[]
  if (back) {
    const b = backKick(live, color, i, r)
    // going back is only for kicking
    if (b === null || !kick) return undefined
    to = b
    path = []
    const start = absOf(color, from)
    for (let s = 1; s <= r; s++) {
      path.push(backTo(color, (start - s + 52) % 52))
    }
  } else if (!canMove(live, color, i, r)) {
    return undefined
  } else if (from === 0) {
    to = 1
    path = [1]
  } else {
    to = along(from) + r
    path = Array.from({ length: r }, (_, k) => along(from) + k + 1)
  }
  const land = absOf(color, to)
  const { hit, line } = targets(live, color, i, land, r)
  if (kick && !(kick === 'hit' ? hit : line).length) return undefined

  const tokens = { ...live.tokens }
  for (const c of active(live)) tokens[c] = [...toks(live, c)]
  const next: Live = { ...live, tokens, done: live.done ?? [] }
  tokens[color]![i] = to

  // capture where it lands, then a line kick from there if they chose to
  const kicks: Kick[] = []
  for (const v of kick === 'line' ? [...hit, ...line] : hit) {
    kicks.push({ ...v, from: tokens[v.c]![v.i] })
    tokens[v.c]![v.i] = 0
  }
  let jump: number | undefined
  if (kick === 'line') {
    // the mover jumps across to the victim's square. If that's the one square this colour never visits: a token
    // at the end of its lap goes straight into its home column (52); one that went back past its exit stands there
    const over = partnerOf(land)
    jump = back && along(from) <= r ? backTo(color, over) : relOf(color, over)
    tokens[color]![i] = jump
  }

  if (kicks.length) next.done = [...next.done!, color + i]

  const caps = [0, 1, 2, 3].map((k) => live.caps?.[k] ?? 0)
  caps[seat] += kicks.length
  let fx = live.fx
  if (kicks.length) {
    const owe = [0, 1, 2, 3].map((k) => live.fx?.owe?.[k] ?? -1)
    let hit = live.fx?.hit ?? 0
    let rev = live.fx?.rev ?? 0
    const victims = [...new Set(kicks.map((k) => seatOf(live, k.c)))]
    if (owe[seat] >= 0 && victims.includes(owe[seat])) rev |= 1 << seat
    owe[seat] = -1
    for (const v of victims) {
      hit |= 1 << v
      owe[v] = seat
    }
    fx = { hit, owe, rev }
  }
  const last: LastMove = { n: (live.last?.n ?? 0) + 1, c: color, i, path }
  if (back) last.back = true
  if (kicks.length) last.kicks = kicks
  if (jump !== undefined) last.jump = jump

  const won = colorsOf(live, seat).every((c) => tokens[c]!.every((q) => q === HOME))
  // dice still in hand that can move something, or a roll still owed, keep the turn
  const more = !won && anyMove(next, seat, hand)
  const again = !won && mayRollAgain(live)
  const stay = more || again
  const over = back ? [] : [from, ...path].map((p) => absOf(color, p)).filter((a) => a >= 0)
  return {
    ...next,
    caps,
    ...(fx ? { fx } : {}),
    last,
    rolled: more,
    hand: stay ? hand : [],
    again,
    went: stay ? [...new Set([...(live.went ?? []), ...over.map((a) => mark(color, i, a))])] : [],
    done: stay ? next.done : [],
    turn: won || stay ? seat : nextSeat(live, seat),
    ...(won ? { winner: seat } : {}),
  }
}

/**
 * `seat` has left the game: their tokens come off the board and play goes on round the others. If
 * it was their turn, it passes on.
 */
export function drop(live: Live, seat: Seat): Live | undefined {
  const order = orderOf(live)
  if (!order.includes(seat) || live.winner !== undefined) return undefined
  const after = nextSeat(live, seat)
  const tokens = { ...live.tokens }
  for (const c of colorsOf(live, seat)) delete tokens[c]
  const colors = live.colors.map((cs, s) => (s === seat ? [] : (cs ?? [])))
  const left = order.filter((s) => s !== seat)
  // their dice go with them; anyone else keeps theirs
  if (live.turn === seat) return { ...live, colors, tokens, order: left, turn: after, rolled: false, hand: [], again: false, went: [], done: [] }
  return { ...live, colors, tokens, order: left }
}

/* ── Read-outs ──────────────────────────────────────────────────────── */

export function homeCount(live: Live, seat: Seat) {
  return colorsOf(live, seat).reduce((n, c) => n + toks(live, c).filter((p) => p === HOME).length, 0)
}
export const tokenTotal = (live: Live, seat: Seat) => colorsOf(live, seat).length * 4

/** How far along a seat is overall (0–1), for the HUD and results. */
export function progress(live: Live, seat: Seat) {
  const all = colorsOf(live, seat).flatMap((c) => toks(live, c))
  return all.reduce((n, p) => n + along(p), 0) / (all.length * HOME || 1)
}
