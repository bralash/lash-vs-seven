import * as THREE from 'three'
import { lumps } from '../../../match/board3d/lumps'
import type { Stage } from '../../../match/board3d/stage'
import { PAPER } from './desk'

/*
 * What gets folded out of the page: the strip that stands for a line, and the little houses that stand on closed
 * boxes. Orange builds with pitched roofs and blue with flat ones, so whose a box is never hangs on colour alone.
 */

/** how long a strip is, dot to dot, and how tall it stands */
export const STRIP = 0.8
const TALL = 0.23
const CARD = '#fff3df'

const faces = (points: number[][]) => {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3))
  g.computeVertexNormals()
  return g
}
const quad = (a: number[], b: number[], c: number[], d: number[]) => [a, b, c, a, c, d]

/** a strip folded along its length: wide at the foot, narrow along the top; from its middle, along x */
export function strip(stage: Stage, seat: number) {
  const l = lumps()
  const [x, foot, top] = [STRIP / 2, 0.085, 0.045]
  l.add(faces(quad([-x, 0, foot], [x, 0, foot], [x, TALL, top], [-x, TALL, top])), PAPER[seat].hue)
  l.add(faces(quad([x, 0, -foot], [-x, 0, -foot], [-x, TALL, -top], [x, TALL, -top])), PAPER[seat].hue)
  l.add(new THREE.BoxGeometry(STRIP, 0.012, top * 2 + 0.01), PAPER[seat].light, 0, TALL, 0)
  return l.mesh(stage)
}

/** `kind` 0–2; feet at 0, front towards +z */
export function house(stage: Stage, seat: number, kind: number) {
  const l = lumps()
  const { hue, light, deep } = PAPER[seat]
  const door = (x: number, z: number) => l.add(new THREE.BoxGeometry(0.11, 0.17, 0.02), deep, x, 0.085, z)
  const lit = (x: number, y: number, z: number) => l.add(new THREE.BoxGeometry(0.1, 0.09, 0.02), '#ffc531', x, y, z)
  if (seat === 0) {
    // the ridge runs front to back, except on the long low one
    const across = kind === 1
    const [w, d, h, up] = across ? [0.6, 0.46, 0.25, 0.24] : kind === 0 ? [0.52, 0.6, 0.27, 0.24] : [0.46, 0.54, 0.38, 0.28]
    l.add(new THREE.BoxGeometry(w, h, d), CARD, 0, h / 2, 0)
    const [run, span] = across ? [w / 2, d / 2] : [d / 2, w / 2]
    const e = 0.06
    const turn = across ? 0 : Math.PI / 2
    const ridge = h + up
    l.add(faces(quad([-run - e, h - 0.03, span + e], [run + e, h - 0.03, span + e], [run + e, ridge, 0], [-run - e, ridge, 0])), hue, 0, 0, 0, [0, turn, 0])
    l.add(faces(quad([run + e, h - 0.03, -span - e], [-run - e, h - 0.03, -span - e], [-run - e, ridge, 0], [run + e, ridge, 0])), across ? deep : light, 0, 0, 0, [0, turn, 0])
    for (const s of [-1, 1]) l.add(faces([[s * run, h, s * span], [s * run, h, -s * span], [s * run, ridge - 0.02, 0]]), CARD, 0, 0, 0, [0, turn, 0])
    door(across ? -0.12 : kind ? 0 : -0.1, d / 2 + 0.006)
    if (kind < 2) lit(0.13, 0.15, d / 2 + 0.006)
    else lit(0, 0.36, d / 2 + 0.006)
  } else {
    const [w, h] = kind === 2 ? [0.6, 0.27] : [0.5, 0.42]
    const f = 0.24
    l.add(new THREE.BoxGeometry(w, h, 2 * f), '#f4f6ff', 0, h / 2, 0)
    l.add(new THREE.BoxGeometry(w + 0.1, 0.06, 2 * f + 0.1), hue, 0, h + 0.02, 0)
    l.add(new THREE.BoxGeometry(w - 0.01, 0.02, 2 * f - 0.01), light, 0, h + 0.05, 0)
    // a water tank, or the room at the top of the stairs
    if (kind === 1) l.add(new THREE.BoxGeometry(0.22, 0.15, 0.22), hue, -0.1, h + 0.12, -0.06)
    else l.add(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 12), deep, kind ? -0.15 : 0.12, h + 0.12, -0.07)
    door(-0.11, f + 0.006)
    lit(0.11, 0.13, f + 0.006)
    if (h > 0.4) for (const x of [-0.11, 0.11]) lit(x, 0.32, f + 0.006)
  }
  return l.mesh(stage)
}

/** a box coloured in with crayon */
export function crayon(stage: Stage) {
  const S = 128
  const { g, t } = stage.sheet(S)
  g.fillStyle = 'rgba(255,255,255,.74)'
  g.fillRect(0, 0, S, S)
  g.strokeStyle = '#fff'
  g.lineWidth = 7
  for (let k = -S; k < S; k += 15) {
    g.beginPath()
    g.moveTo(k + (k % 4), S)
    g.lineTo(k + S, 0)
    g.stroke()
  }
  return t
}
