import type { Seat } from '../../lobby/rooms'
import type { FeatDef } from '../../match/feats'

export const SUDOKU_FEATS: FeatDef[] = [
  { id: 'sudoku:clean', game: 'sudoku', name: 'No mistakes', blurb: 'Won without writing a wrong number.' },
  { id: 'sudoku:photo', game: 'sudoku', name: 'Photo finish', blurb: 'Won five boxes to four.' },
]

/** The feats each seat earned: `boxes` they finished, and whether the winner never wrote a wrong number. */
export function sudokuFeats(boxes: [number, number], winner: Seat | -1, clean: boolean): [string[], string[]] {
  const out: [string[], string[]] = [[], []]
  if (winner === -1) return out
  if (clean) out[winner].push('sudoku:clean')
  if (boxes[winner] - boxes[1 - winner] === 1) out[winner].push('sudoku:photo')
  return out
}
