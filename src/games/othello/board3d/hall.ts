import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { lumps } from '../../../match/board3d/lumps'
import type { Stage } from '../../../match/board3d/stage'

/*
 * Where Othello is played: grandma's hall. A green baize board on the crochet cloth of her polished centre table,
 * the biscuit tin (it's never biscuits), her glasses, the remote still in its nylon, and the good chairs beyond.
 * Nothing here moves.
 */

export const SIDE = [
  { hue: '#ff5a1f', light: '#ff8a55' },
  { hue: '#2d5bff', light: '#7d98ff' },
] as const
/** the baize's own height */
export const BAIZE = 0
const CLOTH = -0.42

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

function wood(stage: Stage) {
  const S = 1024
  const { g, t } = stage.sheet(S)
  const rnd = dice(5)
  g.fillStyle = '#7c2f22'
  g.fillRect(0, 0, S, S)
  for (let k = 0; k < 420; k++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(40,8,4,.10)' : 'rgba(255,150,100,.06)'
    g.fillRect(0, rnd() * S, S, 1 + rnd() * 6)
  }
  return t
}

/** cotton rings, holes between them, a scalloped edge */
function crochet(stage: Stage) {
  const S = 2048
  const { g, t } = stage.sheet(S)
  const c = S / 2
  g.translate(c, c)
  g.strokeStyle = g.fillStyle = '#fff4dc'
  g.lineCap = 'round'
  const ring = (r: number, w: number) => {
    g.lineWidth = w
    g.beginPath()
    g.arc(0, 0, r, 0, 7)
    g.stroke()
  }
  g.beginPath()
  g.arc(0, 0, 640, 0, 7)
  g.fill()
  for (const [r, n, s] of [[690, 88, 24], [762, 72, 32], [850, 60, 42], [950, 48, 60]] as const) {
    ring(r - s * 1.05, 11)
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2
      g.lineWidth = r > 900 ? 17 : 12
      g.beginPath()
      g.arc(Math.cos(a) * r, Math.sin(a) * r, s, 0, 7)
      g.stroke()
      if (r > 800) {
        g.beginPath()
        g.arc(Math.cos(a) * r, Math.sin(a) * r, s * 0.38, 0, 7)
        g.fill()
      }
    }
  }
  return t
}

/** eight by eight, stitched in a darker thread, with the corners in gold: nothing on one ever turns */
function baize(stage: Stage) {
  const S = 1024
  const { g, t } = stage.sheet(S)
  const u = S / 8
  const rnd = dice(3)
  g.fillStyle = '#23875a'
  g.fillRect(0, 0, S, S)
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++) {
      g.fillStyle = (r + c) % 2 ? 'rgba(255,255,255,.055)' : 'rgba(0,30,16,.07)'
      g.fillRect(c * u, r * u, u, u)
    }
  for (const x of [0, 7]) for (const y of [0, 7]) {
    g.fillStyle = '#e8b63a'
    g.fillRect(x * u, y * u, u, u)
  }
  for (let k = 0; k < 26000; k++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,20,10,.07)'
    g.fillRect(rnd() * S, rnd() * S, 2, 2)
  }
  g.strokeStyle = '#0d4a2e'
  g.lineWidth = 6
  for (let k = 0; k <= 8; k++) {
    g.beginPath()
    g.moveTo(k * u, 0)
    g.lineTo(k * u, S)
    g.moveTo(0, k * u)
    g.lineTo(S, k * u)
    g.stroke()
  }
  g.fillStyle = '#0d4a2e'
  for (const x of [2, 6]) for (const y of [2, 6]) {
    g.beginPath()
    g.arc(x * u, y * u, 12, 0, 7)
    g.fill()
  }
  return t
}

function tinLid(stage: Stage) {
  const S = 512
  const { g, t } = stage.sheet(S)
  g.fillStyle = '#1d3f94'
  g.fillRect(0, 0, S, S)
  g.translate(S / 2, S / 2)
  for (const [r, w, c] of [[236, 14, '#e8c25a'], [196, 5, '#e8c25a']] as const) {
    g.strokeStyle = c
    g.lineWidth = w
    g.beginPath()
    g.arc(0, 0, r, 0, 7)
    g.stroke()
  }
  g.fillStyle = '#fff4dc'
  g.textAlign = 'center'
  g.font = '800 82px "Bricolage Grotesque", sans-serif'
  g.fillText('Butter', 0, -22)
  g.fillText('Biscuits', 0, 62)
  return t
}

export function buildHall(stage: Stage) {
  const { scene, keep, put } = stage
  const paint = (color: string, roughness = 0.85, map?: THREE.Texture) => keep(new THREE.MeshStandardMaterial({ color, roughness, map: map ?? null }))
  stage.addSun('#ffe2b8', 2.3, [-7, 15, -5], 0.85, 0.6)
  scene.add(new THREE.HemisphereLight('#fff0dc', '#a4584a', 0.7))

  put(new RoundedBoxGeometry(26, 0.6, 17.5, 4, 0.25), paint('#ffffff', 0.6, wood(stage)), 0, CLOTH - 0.32, 0)
  const cloth = new THREE.Mesh(keep(new THREE.CircleGeometry(7.5, 64).rotateX(-Math.PI / 2)), keep(new THREE.MeshStandardMaterial({ map: crochet(stage), alphaTest: 0.4, roughness: 1 })))
  cloth.position.y = CLOTH + 0.02
  cloth.receiveShadow = true
  scene.add(cloth)
  put(new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), paint('#ffffff', 1, baize(stage)), 0, BAIZE, 0, false)

  const l = lumps()
  /* the board's frame */
  for (const s of [-1, 1]) {
    l.add(new RoundedBoxGeometry(9, 0.6, 0.46, 3, 0.1), '#b8703a', 0, -0.1, s * 4.25)
    l.add(new RoundedBoxGeometry(0.46, 0.6, 9, 3, 0.1), '#b8703a', s * 4.25, -0.1, 0)
  }
  l.add(new THREE.BoxGeometry(8.4, 0.3, 8.4), '#7a4522', 0, -0.2, 0)

  /* the room: carpet, and the good chairs with their covers */
  l.add(new THREE.BoxGeometry(90, 0.1, 90), '#6e2b38', 0, -6, -10)
  l.add(new RoundedBoxGeometry(24, 3, 5, 3, 0.7), '#3f7f78', 0, -3.8, -14.5)
  l.add(new RoundedBoxGeometry(24, 6, 2, 3, 0.8), '#357069', 0, -1.6, -17.5)
  for (const x of [-7.6, 0, 7.6]) l.add(new RoundedBoxGeometry(4.6, 2.4, 2.3, 2, 0.3), '#fff4dc', x, 0.5, -17.45)

  // two cushions she embroidered herself
  for (const [x, c, a] of [[-2.6, '#e8a23a', 0.2], [2.9, '#d9583f', -0.24]] as const) l.add(new RoundedBoxGeometry(3, 0.8, 2.6, 3, 0.35), c, x, -2.1, -13.6, [0.35, a, 0])

  /* thread, hers and nobody else's */
  const spool = (x: number, z: number, color: string, lying = 0) => {
    const y = CLOTH + (lying ? 0.34 : 0.45)
    const at = (geo: THREE.BufferGeometry, c: string, d: number) => {
      geo.translate(0, d, 0)
      if (lying) geo.rotateZ(Math.PI / 2)
      l.add(geo, c, x, y, z, [0, lying, 0])
    }
    at(new THREE.CylinderGeometry(0.27, 0.27, 0.58, 20), color, 0)
    for (const s of [-1, 1]) at(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 20), '#ecc58c', s * 0.34)
  }
  spool(-3.9, -5.5, SIDE[0].hue)
  spool(-2.9, -5.85, SIDE[1].hue)
  spool(-3.45, -6.5, '#ffc531', 0.5)
  /* the remote, at the front */
  const [rx, rz, ra] = [2.1, 6, 0.16]
  const on = (geo: THREE.BufferGeometry, c: string, dx: number, y: number, dz: number) => l.add(geo, c, rx + dx * Math.cos(ra) + dz * Math.sin(ra), CLOTH + y, rz - dx * Math.sin(ra) + dz * Math.cos(ra), [0, ra, 0])
  on(new RoundedBoxGeometry(2.9, 0.26, 0.82, 3, 0.1), '#2b2833', 0, 0.16, 0)
  on(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 12), '#e2371f', -1.2, 0.31, 0)
  for (let k = 0; k < 15; k++) on(new THREE.BoxGeometry(0.17, 0.06, 0.13), k === 14 ? '#4ac1a2' : '#cfc8d8', -0.8 + (k % 5) * 0.32, 0.31, -0.23 + Math.floor(k / 5) * 0.23)
  scene.add(l.mesh(stage))

  /* rounder things, smooth */
  const s = lumps()
  // her glasses
  const [gx, gz] = [-2.2, 6]
  for (const k of [-1, 1]) {
    s.add(new THREE.TorusGeometry(0.46, 0.055, 8, 28).rotateX(-Math.PI / 2), '#2a1c18', gx + k * 0.56, CLOTH + 0.12, gz)
    s.add(new THREE.CylinderGeometry(0.035, 0.035, 1.25, 6).rotateX(Math.PI / 2), '#2a1c18', gx + k * 1.0, CLOTH + 0.12, gz + 0.6, [0, 0, 0])
  }
  s.add(new THREE.CylinderGeometry(0.04, 0.04, 0.24, 6).rotateZ(Math.PI / 2), '#2a1c18', gx, CLOTH + 0.12, gz - 0.1)
  // the tin
  const [tx, tz] = [4.35, -6.3]
  s.add(new THREE.CylinderGeometry(1.35, 1.35, 0.9, 44), '#1d3f94', tx, CLOTH + 0.47, tz)
  s.add(new THREE.CylinderGeometry(1.4, 1.4, 0.26, 44), '#e8c25a', tx, CLOTH + 0.92, tz)
  // a bottle of malt and its glass, out at the side for a wide screen
  s.add(new THREE.CylinderGeometry(0.5, 0.5, 1.7, 24), '#4a1f10', 7.1, CLOTH + 0.87, -1.6)
  s.add(new THREE.CylinderGeometry(0.17, 0.5, 0.6, 24), '#4a1f10', 7.1, CLOTH + 2.02, -1.6)
  s.add(new THREE.CylinderGeometry(0.17, 0.17, 0.5, 16), '#4a1f10', 7.1, CLOTH + 2.5, -1.6)
  s.add(new THREE.CylinderGeometry(0.21, 0.21, 0.14, 16), '#ffc531', 7.1, CLOTH + 2.8, -1.6)
  s.add(new THREE.CylinderGeometry(0.515, 0.515, 0.7, 24), '#e2371f', 7.1, CLOTH + 0.95, -1.6)
  s.add(new THREE.CylinderGeometry(0.44, 0.36, 1.15, 24), '#6b3018', 8.3, CLOTH + 0.6, -0.3)
  s.add(new THREE.CylinderGeometry(0.45, 0.44, 0.22, 24), '#f7e2ba', 8.3, CLOTH + 1.27, -0.3)
  scene.add(s.mesh(stage, { flat: false }))
  put(new THREE.CircleGeometry(1.36, 44).rotateX(-Math.PI / 2), paint('#ffffff', 0.4, tinLid(stage)), tx, CLOTH + 1.056, tz, false)
}
