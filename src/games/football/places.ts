/*
 * Where a match is played. Each is a ground of its own in board3d/stadium.ts, in this order; the first is where
 * matches from before there was a choice are played.
 */

export interface Ground {
  name: string
  /** what's beyond it, and the colour of the phone's own bar while you're there */
  sky: string
}
export const GROUNDS: Ground[] = [
  { name: 'Home ground', sky: '#7fc7a4' },
  { name: 'Under the lights', sky: '#1a2050' },
  { name: 'The beach', sky: '#58b9d1' },
  { name: 'School park', sky: '#d08a5c' },
  { name: 'Back street', sky: '#c3b3a0' },
  { name: 'The big stadium', sky: '#8ec9e6' },
]
/** where a Peka Cup final is always played */
export const FINAL_GROUND = 5

export const groundOf = (place = 0): Ground => GROUNDS[place] ?? GROUNDS[0]

const KEY = 'lvs:football-ground'
/** Any ground but the one this phone last picked (or `not`). */
export function anyGround(not?: number): number {
  let last = not
  try {
    last ??= Number(localStorage.getItem(KEY) ?? -1)
  } catch {
    // private browsing: any of them, then
  }
  const all = GROUNDS.map((_, i) => i).filter((i) => i !== last)
  const place = all[Math.floor(Math.random() * all.length)]
  try {
    localStorage.setItem(KEY, String(place))
  } catch {
    // nothing to remember it in
  }
  return place
}
