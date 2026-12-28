import * as THREE from 'three'
import logo from './peka.webp'

/*
 * Peka, the bakery that advertises in the games' places: its logo on boards, stalls, a poster and a cake box.
 * To take the advert down, or put another business up, start here: every place that shows it imports this file.
 */

const CREAM = '#fff6e6'
export const PEKA_RED = '#7b0000'

type Sheet = { g: CanvasRenderingContext2D; t: THREE.Texture }
type Stage = { sheet: (w: number, h?: number) => Sheet; keep: <T extends { dispose(): void }>(x: T) => T; wake?: () => void }

let picture: Promise<HTMLImageElement> | undefined
const load = () =>
  (picture ??= new Promise((ok, no) => {
    const i = new Image()
    i.onload = () => ok(i)
    i.onerror = no
    i.src = logo
  }))

/** the logo, as big as fits inside this box of a painted sheet; it shows up when its picture has loaded */
export function drawPeka(stage: Stage, { g, t }: Sheet, x: number, y: number, w: number, h: number) {
  load().then(
    (i) => {
      const k = Math.min(w / i.width, h / i.height)
      g.drawImage(i, x + (w - i.width * k) / 2, y + (h - i.height * k) / 2, i.width * k, i.height * k)
      t.needsUpdate = true
      stage.wake?.()
    },
    () => (picture = undefined), // no picture, no advert: the board stays plain
  )
}

/** a cream sign with the logo: on its own when it's squarish, with BAKERY beside it when it's wide */
export function pekaSign(stage: Stage, w: number, h: number, back = CREAM) {
  const s = stage.sheet(w, h)
  const { g } = s
  g.fillStyle = back
  g.fillRect(0, 0, w, h)
  paintPeka(stage, s, 0, 0, w, h)
  return s.t
}

/** the same, on a part of a sheet that has other things on it */
export function paintPeka(stage: Stage, s: Sheet, x: number, y: number, w: number, h: number) {
  const { g } = s
  if (w / h < 2.4) return drawPeka(stage, s, x + w * 0.07, y + h * 0.07, w * 0.86, h * 0.86)
  const long = h * 1.36
  const from = x + w * 0.04
  drawPeka(stage, s, from, y + h * 0.04, long, h * 0.92)
  g.fillStyle = PEKA_RED
  g.font = `800 ${Math.round(h * 0.5)}px "Bricolage Grotesque", sans-serif`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const left = from + long
  g.fillText('BAKERY', (left + x + w) / 2, y + h * 0.53, x + w - left - w * 0.06)
}
