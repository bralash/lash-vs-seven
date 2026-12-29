import type { Costume, Face } from '../../../match/board3d/figure'
import { FACES } from '../../../match/board3d/figure'

/* The defender: nobody's character, just somebody off the steps with a cardboard box on their head and a red band. */

const INK = '#1c1512'
/** each face's eyebrows (how far the inner ends dip), how open the eyes are, and the mouth */
const LOOKS: Record<Exclude<Face, 'back'>, [number, number, (g: CanvasRenderingContext2D) => void]> = {
  idle: [16, 15, (g) => (g.moveTo(160, 282), g.lineTo(224, 282))],
  win: [16, 13, (g) => g.arc(192, 262, 34, 0.15 * Math.PI, 0.85 * Math.PI)],
  sulk: [-10, 13, (g) => g.arc(192, 312, 30, 1.2 * Math.PI, 1.8 * Math.PI)],
  ouch: [-14, 9, (g) => (g.moveTo(152, 290), g.lineTo(172, 274), g.lineTo(192, 290), g.lineTo(212, 274), g.lineTo(232, 290))],
  shock: [-16, 24, (g) => g.arc(192, 288, 18, 0, 7)],
}

function draw(face: Face) {
  const c = document.createElement('canvas')
  c.width = c.height = 384
  const g = c.getContext('2d')!
  const shape = (fill: string, ...p: number[]) => {
    g.fillStyle = fill
    g.beginPath()
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1])
    g.closePath()
    g.fill()
  }
  // the box, its lighter flap on top and its shaded side
  shape('#d9a066', 74, 108, 310, 108, 302, 330, 82, 330)
  shape('#b87f48', 262, 108, 310, 108, 302, 330, 258, 330)
  shape('#ecbd86', 74, 108, 112, 66, 284, 66, 310, 108)
  shape('#c98f56', 186, 66, 200, 66, 202, 108, 184, 108)
  shape('#e23b2e', 73, 140, 310, 140, 308, 176, 75, 176)
  if (face !== 'back') {
    const [dip, eye, mouth] = LOOKS[face]
    g.strokeStyle = g.fillStyle = INK
    g.lineWidth = 12
    g.lineCap = g.lineJoin = 'round'
    for (const s of [-1, 1]) {
      g.beginPath()
      g.ellipse(192 + s * 48, 232, 13, eye, 0, 0, 7)
      g.fill()
      g.beginPath()
      g.moveTo(192 + s * 74, 202 - dip / 2)
      g.lineTo(192 + s * 26, 202 + dip / 2)
      g.stroke()
    }
    g.beginPath()
    mouth(g)
    g.stroke()
  }
  return c
}

export const boxHead = (): Costume => ({
  shades: ['#f3cfa0', '#ecbd86', '#d9a066', '#b87f48', '#8a5a30', '#e23b2e'],
  // (a picture's all that's wanted: a canvas draws the same)
  heads: Object.fromEntries(FACES.map((f) => [f, draw(f)])) as unknown as Costume['heads'],
})
