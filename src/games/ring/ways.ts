import { DASH_MS, lapItems, where, type Item, type Run, type Seat } from './engine'

/* What both the 3D wheel and the flat ring draw from: where things are at a moment of a run. */

/** the ring's size, how far off it you run (and a star sits), and how far a barrier sticks out */
export const R = 100
export const OFF = 17
export const WALL = 28
/** the time of day moves on every few laps */
export const LAPS_PER_SKY = 3

/** a run as it's shown: whose, and how far into it */
export interface View {
  g: number
  seat: Seat
  seed: number
  taps: number[]
  run: Run
  /** ms into the run; before 0 it's the countdown */
  t: number
  /** a word under the score, when it isn't your own run */
  note?: string
}

/** which side of the ring they're on: 1 outside, -1 inside, or on the way across */
export function sideNow(taps: number[], t: number): number {
  let n = 0
  let lastTap = -Infinity
  for (const x of taps) {
    if (x > t) break
    n++
    lastTap = x
  }
  const side = n % 2 ? -1 : 1
  const u = Math.min(1, (t - lastTap) / DASH_MS)
  return u >= 1 ? side : -side + 2 * side * (1 - (1 - u) ** 2)
}

/** the moment that's drawn: a run that has hit a barrier stops there */
export const stopped = (v: View) => Math.max(0, v.run.crash !== null ? Math.min(v.t, v.run.crash) : v.t)
export const isOut = (v: View) => v.run.crash !== null && v.t >= v.run.crash

/** what's on the ring: this lap's from the runner on, and behind them the next lap's, coming in (`o` from 0 to 1) */
export function itemsAt(v: View): { it: Item; o: number }[] {
  const { lap, f } = where(stopped(v))
  return [
    ...lapItems(v.seed, lap).filter((it) => it.a > f || it.id === v.run.hit).map((it) => ({ it, o: 1 })),
    ...lapItems(v.seed, lap + 1).filter((it) => it.a <= f).map((it) => ({ it, o: Math.min(1, (f - it.a) / 0.15) })),
  ].filter(({ it }) => it.kind === 'wall' || !v.run.taken.has(it.id))
}
