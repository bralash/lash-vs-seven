import * as THREE from 'three'
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Kind } from '../engine'

/*
 * The six pieces, turned like real ones: a profile spun round (a lathe), plus the parts a lathe can't
 * make (the knight's head, the rook's battlements, the crowns). One square is 1 unit; feet stand on y = 0.
 */

const AROUND = 36

/** darkens what's drawn with it (a bishop's cut, a knight's eye); everything else is the piece's own colour */
const paint = (g: THREE.BufferGeometry, shade = 1) => {
  const flat = g.index ? g.toNonIndexed() : g
  if (flat !== g) g.dispose()
  for (const name of Object.keys(flat.attributes)) if (name !== 'position' && name !== 'normal') flat.deleteAttribute(name)
  flat.setAttribute('color', new THREE.BufferAttribute(new Float32Array(flat.attributes.position.count * 3).fill(shade), 3))
  return flat
}
const join = (parts: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(parts)
  parts.forEach((p) => p.dispose())
  return g
}

/** a foot every piece shares, then whatever `rest` draws on top of it, spun round */
function turned(foot: number, rest: (p: THREE.Path) => void) {
  const p = new THREE.Path()
  p.moveTo(0.001, 0)
  p.lineTo(foot - 0.01, 0)
  p.lineTo(foot, 0.012)
  p.lineTo(foot, 0.05)
  p.quadraticCurveTo(foot, 0.085, foot - 0.045, 0.092)
  p.lineTo(foot - 0.05, 0.1)
  p.quadraticCurveTo(foot - 0.005, 0.135, foot - 0.06, 0.168)
  p.lineTo(foot - 0.09, 0.18)
  rest(p)
  return paint(new THREE.LatheGeometry(p.getPoints(7), AROUND))
}
/** a thin raised ring round the neck */
const collar = (p: THREE.Path, y: number, r: number, after: number) => {
  p.lineTo(r - 0.02, y)
  p.quadraticCurveTo(r + 0.012, y + 0.02, r - 0.02, y + 0.04)
  p.lineTo(after, y + 0.052)
}
const ball = (r: number, x: number, y: number, z: number, shade = 1) => paint(new THREE.SphereGeometry(r, 14, 10).translate(x, y, z), shade)

function pawn() {
  return turned(0.3, (p) => {
    p.bezierCurveTo(0.15, 0.24, 0.09, 0.36, 0.085, 0.5)
    collar(p, 0.51, 0.17, 0.09)
    p.absarc(0, 0.68, 0.142, -0.84, Math.PI / 2, false)
  }).scale(0.9, 0.9, 0.9)
}

function rook() {
  const tower = turned(0.335, (p) => {
    p.bezierCurveTo(0.19, 0.26, 0.18, 0.4, 0.178, 0.56)
    p.lineTo(0.25, 0.605)
    p.lineTo(0.258, 0.635)
    p.lineTo(0.238, 0.655)
    p.lineTo(0.262, 0.8)
    p.lineTo(0.17, 0.8)
    p.lineTo(0.165, 0.7)
    p.lineTo(0.001, 0.7)
  })
  const merlons = Array.from({ length: 6 }, (_, k) => {
    const a = (k * Math.PI) / 3
    const s = new THREE.Shape()
    s.absarc(0, 0, 0.262, a, a + 0.66, false)
    s.absarc(0, 0, 0.17, a + 0.66, a, true)
    s.closePath()
    // drawn flat, then stood up on the rim
    return paint(new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false, curveSegments: 5 }).rotateX(-Math.PI / 2).translate(0, 0.795, 0))
  })
  return join([tower, ...merlons])
}

function bishop() {
  const body = turned(0.325, (p) => {
    p.bezierCurveTo(0.15, 0.26, 0.09, 0.44, 0.085, 0.64)
    collar(p, 0.65, 0.18, 0.11)
    collar(p, 0.715, 0.13, 0.095)
    p.bezierCurveTo(0.22, 0.85, 0.15, 0.98, 0.035, 1.07)
    p.absarc(0, 1.1, 0.05, -0.9, Math.PI / 2, false)
  })
  // the cut in the mitre: a dark sliver on your side of the head, which tells it from a pawn at a glance
  const cut = paint(new THREE.CylinderGeometry(0.168, 0.168, 0.034, 20, 1, false, -Math.PI / 2, Math.PI).rotateX(-0.8).translate(0, 0.95, 0.012), 0.16)
  return join([body, cut])
}

function queen() {
  const body = turned(0.36, (p) => {
    p.bezierCurveTo(0.17, 0.3, 0.11, 0.54, 0.1, 0.8)
    collar(p, 0.81, 0.21, 0.13)
    collar(p, 0.875, 0.155, 0.11)
    p.bezierCurveTo(0.12, 1.02, 0.16, 1.1, 0.22, 1.19)
    p.lineTo(0.205, 1.2)
    p.lineTo(0.15, 1.14)
    p.quadraticCurveTo(0.09, 1.23, 0.03, 1.24)
  })
  const points = Array.from({ length: 8 }, (_, k) => ball(0.04, Math.cos((k * Math.PI) / 4) * 0.2, 1.205, Math.sin((k * Math.PI) / 4) * 0.2))
  return join([body, ...points, ball(0.055, 0, 1.275, 0)])
}

function king() {
  const body = turned(0.37, (p) => {
    p.bezierCurveTo(0.18, 0.32, 0.12, 0.58, 0.11, 0.88)
    collar(p, 0.89, 0.22, 0.14)
    collar(p, 0.955, 0.165, 0.12)
    p.bezierCurveTo(0.13, 1.08, 0.17, 1.17, 0.21, 1.25)
    p.lineTo(0.2, 1.275)
    p.quadraticCurveTo(0.12, 1.35, 0.03, 1.36)
  })
  const cross = [
    paint(new THREE.BoxGeometry(0.062, 0.24, 0.055).translate(0, 1.46, 0)),
    paint(new THREE.BoxGeometry(0.18, 0.062, 0.055).translate(0, 1.485, 0)),
  ]
  return join([body, ...cross])
}

/** looks away from you (towards -z), like your own knights do */
function knight() {
  const base = turned(0.33, (p) => {
    p.quadraticCurveTo(0.225, 0.2, 0.225, 0.25)
    p.lineTo(0.001, 0.27)
  })
  const s = new THREE.Shape()
  s.moveTo(-0.19, 0.22)
  s.bezierCurveTo(-0.31, 0.5, -0.24, 0.86, -0.04, 0.95)
  s.lineTo(-0.02, 1.07)
  s.lineTo(0.055, 0.95)
  s.bezierCurveTo(0.15, 0.91, 0.22, 0.8, 0.31, 0.7)
  s.quadraticCurveTo(0.345, 0.64, 0.3, 0.585)
  s.quadraticCurveTo(0.25, 0.545, 0.2, 0.585)
  s.quadraticCurveTo(0.12, 0.64, 0.07, 0.6)
  s.bezierCurveTo(0.04, 0.5, 0.21, 0.42, 0.19, 0.22)
  s.closePath()
  const raw = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.03, bevelSegments: 4, curveSegments: 10 }).translate(0, 0, -0.06)
  // a slab so far: broad at the chest, narrow at the ears and nose
  const at = raw.attributes.position
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i)
    const y = at.getY(i)
    const up = THREE.MathUtils.clamp((y - 0.22) / 0.8, 0, 1)
    const nose = THREE.MathUtils.clamp((x - 0.08) / 0.24, 0, 1) * (y > 0.5 ? 1 : 0)
    at.setZ(i, at.getZ(i) * (1.55 - 0.75 * up) * (1 - 0.32 * nose))
  }
  const head = paint(toCreasedNormals(raw, 0.8))
  raw.dispose()
  const eyes = [1, -1].map((z) => ball(0.026, 0.09, 0.83, z * 0.098, 0.2))
  return join([base, head, ...eyes]).rotateY(Math.PI / 2)
}

export const makeShapes = (): Record<Kind, THREE.BufferGeometry> => ({ p: pawn(), n: knight(), b: bishop(), r: rook(), q: queen(), k: king() })
/** how tall each stands, for picking them up by the head */
export const TALL: Record<Kind, number> = { p: 0.74, n: 1.05, b: 1.15, r: 0.9, q: 1.33, k: 1.58 }
