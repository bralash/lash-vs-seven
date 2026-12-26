import { colourOf, faceOf, kindOf } from './engine'

/*
 * What's printed on the cards, drawn once for both the page (Cards.tsx) and the 3D table (board3d/scene.ts):
 * marks sit in a box from −50 to 50.
 */

/** red, yellow, green, blue: the card, its folded half, and the mark on it */
export const PAPER = [
  { flat: '#e23d2e', fold: '#c92f22', mark: '#fffaf0' },
  { flat: '#ffc92e', fold: '#f3b514', mark: '#1c1512' },
  { flat: '#23955a', fold: '#1a804b', mark: '#fffaf0' },
  { flat: '#2f62e8', fold: '#2450cd', mark: '#fffaf0' },
] as const
export const WILD = { flat: '#2a211d', fold: '#1c1512', mark: '#fffaf0' } as const
/** the back: plum, which none of the four colours hides */
export const BACK = { flat: '#54284f', fold: '#472043' } as const
export const paperOf = (k: number) => PAPER[colourOf(k)] ?? WILD

/** drawn as thick lines with round ends */
export const LINES: Record<string, string> = {
  skip: 'M-33 0A33 33 0 1 1 33 0A33 33 0 1 1-33 0ZM-23 23L23-23',
  reverse: 'M-18 32V-30M-38-10L-18-31L2-10M18-32V30M38 10L18 31L-2 10',
}
/** one sail of the wild pinwheel, turned four times */
export const SAIL = 'M0 0L0-43L43-43Z'

/** the word on a card, when it isn't a drawing */
export const wordOf = (k: number) => {
  const kind = kindOf(k)
  return kind === 'num' ? faceOf(k) : kind === 'draw2' ? '+2' : kind === 'wild4' ? '+4' : ''
}
