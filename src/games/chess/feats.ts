import type { Seat } from '../../lobby/rooms'
import type { FeatDef } from '../../match/feats'
import { movesPlayed, type Live } from './engine'

/** Moves each, at most, for a Quick mate. */
const QUICK = 15

export const CHESS_FEATS: FeatDef[] = [
  { id: 'chess:quick', game: 'chess', name: 'Quick mate', blurb: `Won by checkmate within ${QUICK} moves.` },
  { id: 'chess:queenless', game: 'chess', name: 'Who needs a queen', blurb: 'Won by checkmate with no queen while they still had theirs.' },
]

/** The feats each seat earned in a finished match (one game). */
export function chessFeats(live: Live): [string[], string[]] {
  const out: [string[], string[]] = [[], []]
  const r = live.result
  if (!r || r.how !== 'checkmate' || r.winner === -1) return out
  const w: Seat = r.winner
  const queen = (s: Seat) => live.board.includes(s === live.starter ? 'Q' : 'q')
  if (movesPlayed(live) <= QUICK) out[w].push('chess:quick')
  if (!queen(w) && queen((1 - w) as Seat)) out[w].push('chess:queenless')
  return out
}
