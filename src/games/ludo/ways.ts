import { absOf, colorsOf, handOf, landOf, move, plays, type Color, type Live, type Play, type Seat } from './engine'

/* What the table shows of a position, for the 3D board and the flat one. No three.js in here: it's loaded on its own. */

export const PAINT: Record<Color, string> = { red: '#e23a2c', blue: '#2458f0', green: '#1c9a52', yellow: '#ffbf1a' }

export interface Tok {
  c: Color
  i: number
}
/** a move the player on turn may make with the dice they hold */
export interface Way extends Play {
  /** the squares it passes, as its own position numbers, and where it ends up */
  path: number[]
  end: number
  kicks: Tok[]
  /** the token to tap for this kick: the one whose square it ends up on */
  aims: Tok[]
}

/** everything the player on turn can do with their dice, by trying each with the real rules */
export function waysOf(live: Live): Way[] {
  return plays(live).flatMap((p) => {
    const m = move(live, live.turn, p)?.last
    if (!m) return []
    const land = landOf(p.c, m.path.at(-1)!, p.back)
    const kicks = m.kicks ?? []
    const aims = kicks.filter((k) => (absOf(k.c, k.from) === land) === (p.kick !== 'line'))
    return [{ ...p, path: m.path, end: m.jump ?? m.path.at(-1)!, kicks, aims }]
  })
}

export const isTok = (a: Tok, b: Tok) => a.c === b.c && a.i === b.i
/** what tapping one of your own tokens does: on by the dice, staying where it lands. Line and back kicks are made by tapping the rival. */
export const onward = (its: Way[]): Way | undefined => its.find((w) => !w.back && w.kick !== 'line') ?? its[0]
/**
 * The ways to kick a rival, one for each square a token could do it from: tokens standing together are the same
 * move, and so are forward-and-across and straight back when both reach it (whichever kicks more).
 */
export function kicksOn(ways: Way[], rival: Tok, live: Live): Way[] {
  const out = new Map<string, Way>()
  for (const w of ways) {
    const from = `${w.c}${live.tokens[w.c]?.[w.i]}`
    if (w.aims.some((a) => isTok(a, rival)) && w.kicks.length > (out.get(from)?.kicks.length ?? 0)) out.set(from, w)
  }
  return [...out.values()]
}

/** no real choice: one move, or the same one with any of several tokens standing together */
export const oneWay = (ways: Way[], live: Live) => new Set(ways.map((w) => `${w.c}${live.tokens[w.c]?.[w.i]},${w.n},${!!w.back},${w.kick}`)).size === 1

/** what's on the table, in a word: the database sends the same position again whenever anything else in the room changes */
export const keyOf = (live: Live, match: number) =>
  [match, live.die?.n ?? 0, live.die?.v ?? 0, live.last?.n ?? 0, live.turn, live.rolled, handOf(live).join(''), live.winner ?? '', (['red', 'blue', 'green', 'yellow'] as Color[]).map((c) => live.tokens[c]?.join('') ?? '-')].join()

const CLOCKWISE: Color[] = ['red', 'blue', 'green', 'yellow']
/** how many quarter turns bring this colour's yard to the bottom left */
export const turnFor = (c: Color) => ({ yellow: 0, red: -1, blue: 2, green: 1 })[c]
/** the corner of the screen a yard is in, with `bottom` at the bottom left */
export const cornerOf = (c: Color, bottom: Color) => (['bl', 'tl', 'tr', 'br'] as const)[(CLOCKWISE.indexOf(c) - CLOCKWISE.indexOf(bottom) + 4) % 4]

/** the seat whose doing is on show: whoever is throwing, until what they rolled has been played out */
export const doing = (live: Live, shown: Live): Seat => (live.die && live.die.n !== shown.die?.n ? live.die.s : shown.turn)
export const homeOf = (live: Live, seat: Seat) => colorsOf(live, seat).map((c) => ({ c, n: (live.tokens[c] ?? []).filter((p) => p === 57).length }))
