import { backKick, colorsOf, movable, move, type Color, type Live, type Seat } from './engine'

/* What the table shows of a position, for the 3D board and the flat one. No three.js in here: it's loaded on its own. */

export const PAINT: Record<Color, string> = { red: '#e23a2c', blue: '#2458f0', green: '#1c9a52', yellow: '#ffbf1a' }

/** a move the player on turn may make with the roll on the table */
export interface Way {
  c: Color
  i: number
  back: boolean
  /** the squares it passes, as its own position numbers, and where it ends up */
  path: number[]
  end: number
  kicks: { c: Color; i: number }[]
}

/** everything the player on turn can do with the roll, by trying each with the real rules */
export function waysOf(live: Live): Way[] {
  const v = live.die?.v ?? 0
  return movable(live).flatMap(({ c, i }) =>
    (backKick(live, c, i, v) !== null ? (['forward', 'back'] as const) : (['forward'] as const)).flatMap((dir) => {
      const m = move(live, live.turn, c, i, dir)?.last
      return m ? [{ c, i, back: dir === 'back', path: m.path, end: m.jump ?? m.path.at(-1)!, kicks: m.kicks ?? [] }] : []
    }),
  )
}

/** no real choice: one move, or the same one with any of several tokens standing together */
export const oneWay = (ways: Way[], live: Live) => new Set(ways.map((w) => `${w.c}${live.tokens[w.c]?.[w.i]}${w.back}`)).size === 1

/** what's on the table, in a word: the database sends the same position again whenever anything else in the room changes */
export const keyOf = (live: Live, match: number) =>
  [match, live.die?.n ?? 0, live.die?.v ?? 0, live.last?.n ?? 0, live.turn, live.rolled, live.winner ?? '', (['red', 'blue', 'green', 'yellow'] as Color[]).map((c) => live.tokens[c]?.join('') ?? '-')].join()

const CLOCKWISE: Color[] = ['red', 'blue', 'green', 'yellow']
/** how many quarter turns bring this colour's yard to the bottom left */
export const turnFor = (c: Color) => ({ yellow: 0, red: -1, blue: 2, green: 1 })[c]
/** the corner of the screen a yard is in, with `bottom` at the bottom left */
export const cornerOf = (c: Color, bottom: Color) => (['bl', 'tl', 'tr', 'br'] as const)[(CLOCKWISE.indexOf(c) - CLOCKWISE.indexOf(bottom) + 4) % 4]

/** the seat whose doing is on show: whoever is throwing, until what they rolled has been played out */
export const doing = (live: Live, shown: Live): Seat => (live.die && live.die.n !== shown.die?.n ? live.die.s : shown.turn)
export const homeOf = (live: Live, seat: Seat) => colorsOf(live, seat).map((c) => ({ c, n: (live.tokens[c] ?? []).filter((p) => p === 57).length }))
