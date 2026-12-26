/**
 * Sudoku. Grids are 81-char strings, row by row: '1'–'9', or '.' for empty.
 * Puzzles are made on the host's device at start, always with exactly one solution and never needing a guess.
 * Whoever finishes a 3×3 box first keeps it; first to five of the nine wins.
 */

export type Difficulty = 'easy' | 'medium' | 'hard'
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' }
export const COUNTDOWN_MS = 3_000
/** Pause on the board after the last box before the results take over. */
export const RESULT_MS = 2400
/** boxes to win, of the nine */
export const TO_WIN = 5
/** one phone: how long a go lasts */
export const TURN_MS = 40_000
/** a wrong number in the race costs a wait, longer each time, so guessing never pays */
export const waitFor = (slips: number) => Math.min(20, 5 * slips) * 1000

export const rowOf = (i: number) => Math.floor(i / 9)
export const colOf = (i: number) => i % 9
export const boxOf = (i: number) => Math.floor(rowOf(i) / 3) * 3 + Math.floor(colOf(i) / 3)

/** Every cell that shares a row, column or box with i (not i itself). */
export const PEERS: number[][] = Array.from({ length: 81 }, (_, i) => {
  const out: number[] = []
  for (let k = 0; k < 81; k++) if (k !== i && (rowOf(k) === rowOf(i) || colOf(k) === colOf(i) || boxOf(k) === boxOf(i))) out.push(k)
  return out
})

const ALL = 0b1111111110 // bits 1–9

/**
 * Backtracking over bitmasks, always branching on the cell with the fewest candidates — fast
 * enough to count solutions hundreds of times while carving out a hard puzzle.
 * Calls onSolution for each solution found and stops once it returns false.
 */
function search(cells: number[], onSolution: (cells: number[]) => boolean, order: (n: number[]) => number[] = (n) => n): boolean {
  const rows = new Array(9).fill(0)
  const cols = new Array(9).fill(0)
  const boxes = new Array(9).fill(0)
  for (let i = 0; i < 81; i++) {
    const v = cells[i]
    if (!v) continue
    const bit = 1 << v
    if (rows[rowOf(i)] & bit || cols[colOf(i)] & bit || boxes[boxOf(i)] & bit) return true // contradiction: no solutions
    rows[rowOf(i)] |= bit
    cols[colOf(i)] |= bit
    boxes[boxOf(i)] |= bit
  }
  const step = (): boolean => {
    let best = -1
    let bestMask = 0
    let bestCount = 10
    for (let i = 0; i < 81; i++) {
      if (cells[i]) continue
      const mask = ALL & ~(rows[rowOf(i)] | cols[colOf(i)] | boxes[boxOf(i)])
      let n = 0
      for (let m = mask; m; m &= m - 1) n++
      if (n < bestCount) {
        best = i
        bestMask = mask
        bestCount = n
        if (n <= 1) break
      }
    }
    if (best < 0) return onSolution(cells)
    if (bestCount === 0) return true
    const digits: number[] = []
    for (let d = 1; d <= 9; d++) if (bestMask & (1 << d)) digits.push(d)
    const r = rowOf(best)
    const c = colOf(best)
    const b = boxOf(best)
    for (const d of order(digits)) {
      const bit = 1 << d
      cells[best] = d
      rows[r] |= bit
      cols[c] |= bit
      boxes[b] |= bit
      const go = step()
      cells[best] = 0
      rows[r] &= ~bit
      cols[c] &= ~bit
      boxes[b] &= ~bit
      if (!go) return false
    }
    return true
  }
  return step()
}

const toCells = (grid: string) => grid.split('').map((ch) => (ch === '.' ? 0 : Number(ch)))
const toGrid = (cells: number[]) => cells.map((v) => (v ? String(v) : '.')).join('')

function shuffled<T>(arr: T[], rand: () => number): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** How many solutions a grid has, counting no further than `limit`. */
export function countSolutions(grid: string, limit = 2): number {
  let n = 0
  search(toCells(grid), () => ++n < limit)
  return n
}

export const BOXES: number[][] = Array.from({ length: 9 }, (_, b) => [...Array(81).keys()].filter((i) => boxOf(i) === b))
const LINES: number[][] = [rowOf, colOf].flatMap((of) => Array.from({ length: 9 }, (_, k) => [...Array(81).keys()].filter((i) => of(i) === k)))
const UNITS = [...BOXES, ...LINES]
const BOX_NAMES = ['top left', 'top', 'top right', 'left', 'middle', 'right', 'bottom left', 'bottom', 'bottom right']
export const boxName = (b: number) => `${BOX_NAMES[b]} box`

/* ── puzzles graded by what you have to know, never by guessing ── */

const bits = (m: number) => {
  let n = 0
  for (; m; m &= m - 1) n++
  return n
}

/**
 * What it takes to solve a puzzle by thought alone: 1 = "where can this number go in this box?" is
 * always enough; 2 = you also look along rows and columns, or at a square with one number left;
 * 3 = you need notes (pairs, or a number pinned to one line of a box); null = harder, or a guess.
 */
export function grade(puzzle: string): 1 | 2 | 3 | null {
  const grid = [...puzzle].map((v) => (v === '.' ? 0 : Number(v)))
  const can = grid.map((v, i) => (v ? 0 : PEERS[i].reduce((m, p) => m & ~(1 << grid[p]), 0b1111111110)))
  let left = grid.filter((v) => !v).length
  let worst: 1 | 2 | 3 = 1
  const put = (i: number, d: number) => {
    grid[i] = d
    can[i] = 0
    left--
    for (const p of PEERS[i]) can[p] &= ~(1 << d)
  }
  /** the only place left for some digit in one of these units */
  const only = (units: number[][]) => {
    for (const u of units) {
      for (let d = 1; d <= 9; d++) {
        const at = u.filter((i) => can[i] & (1 << d))
        if (at.length === 1) {
          put(at[0], d)
          return true
        }
      }
    }
    return false
  }
  const lone = () => {
    const i = can.findIndex((m) => bits(m) === 1)
    if (i >= 0) put(i, Math.log2(can[i]))
    return i >= 0
  }
  const thin = () => {
    let any = false
    const drop = (i: number, m: number) => {
      if (can[i] & m) {
        can[i] &= ~m
        any = true
      }
    }
    for (const u of UNITS) {
      for (let d = 1; d <= 9; d++) {
        const at = u.filter((i) => can[i] & (1 << d))
        if (at.length < 2 || at.length > 3) continue
        for (const v of UNITS) if (v !== u && at.every((i) => v.includes(i))) for (const i of v) if (!at.includes(i)) drop(i, 1 << d)
      }
      for (const a of u) {
        if (bits(can[a]) !== 2) continue
        const twin = u.find((b) => b > a && can[b] === can[a])
        if (twin !== undefined) for (const i of u) if (i !== a && i !== twin) drop(i, can[a])
      }
    }
    return any
  }
  while (left) {
    if (only(BOXES)) continue
    if (only(LINES) || lone()) worst = worst === 3 ? 3 : 2
    else if (thin()) worst = 3
    else return null
  }
  return worst
}

/** squares to fill in each box, fewest and most: every box is worth about the same work */
const BLANKS: Record<Difficulty, [number, number, clues: number]> = { easy: [3, 5, 41], medium: [4, 6, 34], hard: [4, 7, 27] }
const WANT: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 }

interface Puzzle {
  puzzle: string
  solution: string
}

function carve(level: Difficulty, rand: () => number): Puzzle | null {
  let solution = ''
  search(new Array(81).fill(0), (cells) => {
    solution = toGrid(cells)
    return false
  }, (digits) => shuffled(digits, rand))
  const [least, most, clues] = BLANKS[level]
  const cells: string[] = [...solution]
  const blanks = new Array(9).fill(0)
  let filled = 81
  for (const i of shuffled([...Array(81).keys()], rand)) {
    if (filled <= clues) break
    if (blanks[boxOf(i)] >= most) continue
    cells[i] = '.'
    if (countSolutions(cells.join('')) === 1) {
      filled--
      blanks[boxOf(i)]++
    } else cells[i] = solution[i]
  }
  return blanks.every((n) => n >= least) ? { puzzle: cells.join(''), solution } : null
}

/** A fresh puzzle that takes exactly what its level promises (about 1–100 ms). */
export function generate(level: Difficulty, rand: () => number = Math.random): Puzzle {
  let near: Puzzle | null = null
  for (let k = 0; k < 400; k++) {
    const p = carve(level, rand)
    const g = p && grade(p.puzzle)
    if (!p || !g) continue
    if (g === WANT[level]) return p
    if (g < WANT[level]) near ??= p
    if (near && k > 150) break
  }
  return near ?? generate('easy', rand)
}

/** "4:07" / "1:02:33" from milliseconds. */
export function clock(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}
