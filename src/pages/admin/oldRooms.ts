import type { Raw } from './data'

/** The rules let anyone signed in delete a room a day after it was opened; ten minutes more covers a fast clock. */
const OLD_MS = 24 * 60 * 60_000 + 10 * 60_000

/**
 * Rooms to clear away, as "game/code": opened over a day ago, and no match started or ended in them
 * since. Whether anyone looks online is no guide: a drop that was never recorded leaves them online for good.
 */
export function oldRooms(matches: Raw['matches'], now: number): string[] {
  return Object.entries(matches).flatMap(([game, codes]) =>
    Object.entries(codes ?? {}).flatMap(([code, r]) =>
      r?.createdAt && now - Math.max(r.createdAt, r.startedAt ?? 0, r.endedAt ?? 0) > OLD_MS ? [`${game}/${code}`] : [],
    ),
  )
}
