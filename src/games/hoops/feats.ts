import type { FeatDef } from '../../match/feats'
import type { HoopsLive, Seat } from './engine'

/** baskets in a row for Can't miss, and clean ones in a game for Nothing but net */
const ROW = 12
const CLEAN = 12

export const HOOPS_FEATS: FeatDef[] = [
  { id: 'hoops:row', game: 'hoops', name: 'Can’t miss', blurb: `Scored ${ROW} baskets in a row.` },
  { id: 'hoops:clean', game: 'hoops', name: 'Nothing but net', blurb: `Scored ${CLEAN} clean baskets in one game.` },
]

/** The feats each seat earned in a finished match. */
export function hoopsFeats(live: HoopsLive): [string[], string[]] {
  const out: [string[], string[]] = [[], []]
  if (!live.result) return out
  for (const s of [0, 1] as Seat[]) {
    if ((live.chain ?? [0, 0])[s] >= ROW) out[s].push('hoops:row')
    if ((live.nets ?? [0, 0])[s] >= CLEAN) out[s].push('hoops:clean')
  }
  return out
}
