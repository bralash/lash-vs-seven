import type { Guide } from './physics'

/* What the table on screen needs to know, whether it's the 3D one or the flat one behind it. */

export interface Spot {
  x: number
  y: number
}
/** lining a shot up */
export interface Aiming {
  cue: Spot
  angle: number
  power: number
  guide: Guide | null
}
export interface View {
  /** null while it isn't yours to shoot */
  aim: Aiming | null
  inHand: 'kitchen' | 'anywhere' | null
  /** on the 8: every pocket can be called */
  calling: boolean
  call: number | null
  /** the balls you're after, ringed while it's your shot */
  yours: number[]
}
/** a ball on its way down a pocket: from where it dropped to the hole's middle, `u` of the way */
export interface Sink {
  ball: number
  from: Spot
  to: Spot
  u: number
}
/** the cue coming through the ball, before anything rolls */
export interface Strike {
  cue: Spot
  angle: number
  /** how far off the ball the tip is */
  back: number
}

export const STICK_LEN = 0.85
/** how far the tip stands off the ball's middle for a pull of `power` */
export const standOff = (power: number) => 0.042 + power * 0.22

/** solids are the colour all over, stripes a band of it on white; the 8 black */
const COLOURS = ['#f4f1ea', '#ffd21f', '#16298f', '#e01f26', '#8b35c9', '#ff8412', '#12924a', '#5e1512', '#141318']
export const colourOf = (n: number) => COLOURS[n > 8 ? n - 8 : n]
