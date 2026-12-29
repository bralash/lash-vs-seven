import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { lumps } from '../../../match/board3d/lumps'
import type { Stage } from '../../../match/board3d/stage'
import { lineCount, segment } from '../engine'

/*
 * Where Dots & Boxes is played: the back page of an exercise book, on a painted school desk. Pencils, an eraser,
 * a ruler and a toffee round it, the bench and the desk in front beyond. Nothing here moves.
 */

/** each side's paper: as it is, in the light, in the shade, and as crayon on the page */
export const PAPER = [
  { hue: '#ff5a1f', light: '#ff7d45', deep: '#c93f0c', crayon: '#ff9a6c' },
  { hue: '#2d5bff', light: '#5a7dff', deep: '#1c3cc4', crayon: '#92a8ff' },
] as const
/** paper round the dots, out to the edge of the page */
const EDGE = 0.62
/** the page's own height */
export const PAGE = -0.028

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

/** sky-blue paint, scratched through to the wood by everyone who's sat here */
function deskPaint(stage: Stage) {
  const S = 2048
  const { g, t } = stage.sheet(S)
  const rnd = dice(11)
  g.fillStyle = '#4fa9c6'
  g.fillRect(0, 0, S, S)
  for (let k = 0; k < 500; k++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(20,80,110,.05)'
    g.fillRect(0, rnd() * S, S, 1 + rnd() * 7)
  }
  g.lineCap = 'round'
  for (let k = 0; k < 130; k++) {
    const x = rnd() * S
    const y = rnd() * S
    const a = rnd() < 0.7 ? 0 : rnd() * 3
    const l = 20 + rnd() ** 3 * 230
    g.strokeStyle = rnd() < 0.6 ? '#c08d5a' : '#a9dcea'
    g.globalAlpha = 0.25 + rnd() * 0.5
    g.lineWidth = 1 + rnd() * 3
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.4)
    g.stroke()
  }
  return t
}

/** a ruled page, with pencil dashes everywhere a line can go */
function page(stage: Stage, n: number, half: number) {
  const S = 1024
  const { g, t } = stage.sheet(S)
  const u = S / (2 * half)
  g.fillStyle = '#fffbf0'
  g.fillRect(0, 0, S, S)
  const rule = (color: string, width: number, x1: number, y1: number, x2: number, y2: number) => {
    g.strokeStyle = color
    g.lineWidth = width
    g.beginPath()
    g.moveTo(x1 * u, y1 * u)
    g.lineTo(x2 * u, y2 * u)
    g.stroke()
  }
  for (let y = 0.27; y < 2 * half; y += 0.25) rule('rgba(96,160,214,.42)', 2, 0, y, 2 * half, y)
  rule('rgba(232,80,90,.55)', 3, 0.3, 0, 0.3, 2 * half)
  g.lineCap = 'round'
  g.setLineDash([1, u * 0.115])
  for (let i = 0; i < lineCount(n); i++) {
    const { horizontal, r, c } = segment(n, i)
    const [x, y] = [c + EDGE, r + EDGE]
    if (horizontal) rule('rgba(60,52,60,.42)', u * 0.042, x + 0.18, y, x + 0.86, y)
    else rule('rgba(60,52,60,.42)', u * 0.042, x, y + 0.18, x, y + 0.86)
  }
  return t
}

export function buildDesk(stage: Stage, n: number) {
  const { scene, keep, put } = stage
  const half = n / 2 + EDGE
  const paint = (color: string, roughness = 0.85, map?: THREE.Texture) => keep(new THREE.MeshStandardMaterial({ color, roughness, map: map ?? null }))
  stage.addSun('#ffe3b4', 3.1, [-8, 14, -4], 0.85, 0.5)
  scene.add(new THREE.HemisphereLight('#dcecff', '#c99a68', 0.8))

  put(new RoundedBoxGeometry(34, 0.5, 13.4, 3, 0.12), paint('#ffffff', 0.62, deskPaint(stage)), 0, -0.55, -0.4)
  put(new THREE.PlaneGeometry(2 * half, 2 * half).rotateX(-Math.PI / 2), paint('#ffffff', 0.95, page(stage, n, half)), 0, PAGE, 0, false)

  const l = lumps()
  /* the room: the front of the desk, the bench and the desk before it */
  l.add(new THREE.BoxGeometry(34.04, 0.3, 13.44), '#b98452', 0, -0.76, -0.4)
  l.add(new THREE.BoxGeometry(11, 0.02, 0.34), '#2f7d98', 0, -0.3, -6.3)
  l.add(new THREE.BoxGeometry(90, 0.1, 90), '#c9a67c', 0, -7, -10)
  l.add(new THREE.BoxGeometry(34, 0.4, 2), '#a8703f', 0, -3, -10.2)
  l.add(new THREE.BoxGeometry(34, 0.4, 1), '#bd824c', 0, -1, -11.9)
  l.add(new THREE.BoxGeometry(34, 0.5, 6), '#4796b1', 0, -0.9, -16.5)
  /* the book: green cover, a thick pad of pages */
  l.add(new RoundedBoxGeometry(2 * half + 0.16, 0.05, 2 * half + 0.16, 2, 0.02), '#2f8f5b', 0.04, -0.27, 0.05)
  l.add(new THREE.BoxGeometry(2 * half, 0.22, 2 * half), '#efe6d2', 0, -0.14, 0)
  /* the dots: ink, standing a little proud */
  for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) l.add(new THREE.CylinderGeometry(0.1, 0.125, 0.27, 12), '#2a2230', c - n / 2, 0.1, r - n / 2)

  /* what's lying about */
  const pencil = (x: number, z: number, a: number, color: string, lead: string) => {
    const L = 3.6
    const bit = (geo: THREE.BufferGeometry, c: string, d: number) => l.add(geo.rotateZ(-Math.PI / 2), c, x + Math.cos(a) * d, -0.17, z - Math.sin(a) * d, [0, a, 0])
    bit(new THREE.CylinderGeometry(0.13, 0.13, L, 6), color, 0)
    bit(new THREE.CylinderGeometry(0.035, 0.13, 0.36, 6), '#f0cf9c', L / 2 + 0.18)
    bit(new THREE.ConeGeometry(0.037, 0.1, 6), lead, L / 2 + 0.41)
    bit(new THREE.CylinderGeometry(0.135, 0.135, 0.22, 8), '#d8d3c8', -L / 2 - 0.1)
    bit(new THREE.CylinderGeometry(0.125, 0.125, 0.22, 8), '#f59aa6', -L / 2 - 0.31)
  }
  pencil(-1.7, -half - 0.72, 0.05, PAPER[0].hue, PAPER[0].deep)
  pencil(1.9, -half - 1.12, -0.1, PAPER[1].hue, PAPER[1].deep)
  const toffee = (x: number, z: number, a: number, color: string) => {
    l.add(new THREE.SphereGeometry(0.24, 8, 6).scale(1.2, 0.8, 1), color, x, -0.12, z, [0, a, 0])
    for (const s of [-1, 1]) l.add(new THREE.ConeGeometry(0.2, 0.28, 6).rotateZ((s * Math.PI) / 2).scale(1, 0.4, 1), color, x + s * 0.42 * Math.cos(a), -0.14, z - s * 0.42 * Math.sin(a), [0, a, 0])
  }
  toffee(-1.6, half + 0.75, 0, '#ffc531')
  toffee(-half - 2.9, 2.4, 0.5, '#f0567f')
  // an eraser in its sleeve
  l.add(new RoundedBoxGeometry(1.3, 0.32, 0.66, 2, 0.08), '#fff6ee', 1.4, -0.15, half + 0.8, [0, 0.22, 0])
  l.add(new RoundedBoxGeometry(0.74, 0.35, 0.7, 2, 0.04), '#4ac1a2', 1.62, -0.15, half + 0.75, [0, 0.22, 0])
  // a ruler
  const [rx, turn] = [-half - 1.35, 1.42]
  l.add(new THREE.BoxGeometry(6.2, 0.06, 0.62), '#ffd76a', rx, -0.26, -0.3, [0, turn, 0])
  for (let k = 0; k < 24; k++) {
    const d = (k - 11.5) * 0.24
    l.add(new THREE.BoxGeometry(0.02, 0.012, k % 4 ? 0.14 : 0.26), '#7a5a1c', rx + Math.cos(turn) * d + 0.2 * Math.sin(turn), -0.226, -0.3 - Math.sin(turn) * d + 0.2 * Math.cos(turn), [0, turn, 0])
  }
  // a paper plane, waiting for the teacher to turn round
  const plane = new THREE.BufferGeometry()
  const [nose, left, right, inL, inR, keel] = [[1, 0, 0], [-0.8, 0.22, -0.75], [-0.8, 0.22, 0.75], [-0.8, 0.1, -0.06], [-0.8, 0.1, 0.06], [-0.8, -0.2, 0]]
  plane.setAttribute('position', new THREE.Float32BufferAttribute([nose, left, inL, nose, inR, right, nose, inL, keel, nose, keel, inR].flat(), 3))
  plane.computeVertexNormals()
  l.add(plane, '#fffaf0', half + 1.7, -0.06, -2.1, [0, 0.9, 0])
  // a sharpener and its shavings
  l.add(new THREE.BoxGeometry(0.5, 0.3, 0.36), '#e2371f', half + 1.5, -0.15, 1.6, [0, 0.4, 0])
  const rnd = dice(9)
  for (let k = 0; k < 12; k++) l.add(new THREE.ConeGeometry(0.1 + rnd() * 0.08, 0.04, 7, 1, true), k % 3 ? '#f0cf9c' : PAPER[k % 2].hue, half + 1.1 + rnd() * 1.2, -0.27, 2 + rnd() * 0.7, [rnd(), rnd() * 6, 0])
  scene.add(l.mesh(stage))
}
