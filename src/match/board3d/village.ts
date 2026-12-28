import * as THREE from 'three'
import type { lumps } from './lumps'

/* Things that stand about in a neighbourhood, folded from paper: houses with tin roofs, trees, a kiosk, a water tank. All go into one piece (lumps.ts). */

type Lumps = ReturnType<typeof lumps>
type Turn = readonly [number, number, number]

/** a house: walls with a darker band along the bottom, a tin roof in ridges, a door and windows on its front (+z before it's turned) */
export function house(l: Lumps, x: number, z: number, { w = 4, h = 2.6, d = 3, wall = '#f3c98b', band = '#a8562f', roof = '#b8bcc6', door = '#2f6f8f', turn = 0, y = 0 } = {}) {
  const c = Math.cos(turn)
  const s = Math.sin(turn)
  const at = (geo: THREE.BufferGeometry, color: string, px: number, py: number, pz: number, tip: Turn = [0, 0, 0]) => {
    if (tip[0]) geo.rotateX(tip[0])
    if (tip[2]) geo.rotateZ(tip[2])
    l.add(geo, color, x + px * c + pz * s, y + py, z - px * s + pz * c, [0, turn, 0])
  }
  at(new THREE.BoxGeometry(w, h, d), wall, 0, h / 2, 0)
  at(new THREE.BoxGeometry(w + 0.04, h * 0.3, d + 0.04), band, 0, h * 0.15, 0)
  // the roof: two slopes, a ridge every so often
  const slope = 0.42
  const long = d / 2 / Math.cos(slope) + 0.35
  for (const f of [-1, 1]) {
    at(new THREE.BoxGeometry(w + 0.7, 0.07, long), roof, 0, h + (d / 4) * Math.tan(slope), (f * d) / 4 + f * 0.08, [f * slope, 0, 0])
    for (let k = 0; k < 7; k++) at(new THREE.BoxGeometry(0.09, 0.06, long), '#8f94a3', -w / 2 + (k * w) / 6, h + (d / 4) * Math.tan(slope) + 0.06, (f * d) / 4 + f * 0.08, [f * slope, 0, 0])
  }
  for (const e of [-1, 1]) {
    const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, (d / 2) * Math.tan(slope))])
    const g = new THREE.ShapeGeometry(tri).rotateY(Math.PI / 2)
    at(g, wall, (e * w) / 2, h, 0)
  }
  at(new THREE.BoxGeometry(0.8, 1.7, 0.08), door, w * 0.05, 0.85, d / 2 + 0.03)
  for (const k of [-0.32, 0.36]) {
    at(new THREE.BoxGeometry(0.78, 0.74, 0.08), '#fff7ea', k * w, h * 0.6, d / 2 + 0.03)
    at(new THREE.BoxGeometry(0.62, 0.58, 0.1), '#3a4f63', k * w, h * 0.6, d / 2 + 0.04)
    at(new THREE.BoxGeometry(0.05, 0.6, 0.12), '#fff7ea', k * w, h * 0.6, d / 2 + 0.05)
  }
}

/** a round-headed tree (a mango, a neem) */
export function tree(l: Lumps, x: number, z: number, size = 1, leaf = '#3f9a56', y = 0) {
  const dark = new THREE.Color(leaf).multiplyScalar(0.74).getStyle()
  l.add(new THREE.CylinderGeometry(0.14 * size, 0.24 * size, 2.1 * size, 6), '#6d4329', x, y + 1.05 * size, z)
  for (const [i, [dx, dy, dz, r]] of ([[0, 3, 0, 1.25], [-0.95, 2.5, 0.2, 0.86], [0.95, 2.6, -0.1, 0.92], [0.2, 3.7, 0.2, 0.85], [0.1, 2.5, 0.85, 0.75]] as const).entries())
    l.add(new THREE.IcosahedronGeometry(r * size, 1).scale(1, 0.82, 1), i % 2 ? dark : leaf, x + dx * size, y + dy * size, z + dz * size, [0, i, 0])
}

/** a coconut palm, leaning by `lean` */
export function palm(l: Lumps, x: number, z: number, size = 1, lean = 0.6, y = 0) {
  const n = 7
  let [px, py] = [x, y]
  for (let k = 0; k < n; k++) {
    const u = k / n
    const dx = lean * size * 0.36 * u
    const dy = 0.72 * size
    l.add(new THREE.CylinderGeometry((0.15 - u * 0.05) * size, (0.18 - u * 0.05) * size, dy * 1.06, 6).rotateZ(-Math.atan2(dx, dy)), k % 2 ? '#94683f' : '#a57647', px + dx / 2, py + dy / 2, z)
    px += dx
    py += dy
  }
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2
    const leaf = new THREE.BufferGeometry()
    const w = 0.32 * size
    const [r1, r2] = [1.1 * size, 2.1 * size]
    // folded along the middle, up and then drooping
    leaf.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, r1, 0.35 * size, 0, r1 * 0.9, 0.12 * size, w, 0, 0, 0, r1 * 0.9, 0.12 * size, -w, r1, 0.35 * size, 0, r1, 0.35 * size, 0, r2, -0.5 * size, 0, r1 * 0.9, 0.12 * size, w, r1, 0.35 * size, 0, r1 * 0.9, 0.12 * size, -w, r2, -0.5 * size, 0], 3))
    leaf.computeVertexNormals()
    l.add(leaf, k % 2 ? '#3f9a56' : '#57b368', px, py, z, [0, a, 0])
  }
  for (const a of [0.5, 2.4, 4.4]) l.add(new THREE.IcosahedronGeometry(0.17 * size, 0), '#7a4d2a', px + Math.cos(a) * 0.2 * size, py - 0.12 * size, z + Math.sin(a) * 0.2 * size)
}

/** a big black water tank on its stand */
export function tank(l: Lumps, x: number, z: number, y = 0) {
  for (const a of [-1, 1]) for (const b of [-1, 1]) l.add(new THREE.BoxGeometry(0.14, 2.4, 0.14), '#8b5a35', x + a * 0.7, y + 1.2, z + b * 0.7)
  l.add(new THREE.BoxGeometry(1.8, 0.14, 1.8), '#a56b40', x, y + 2.45, z)
  l.add(new THREE.CylinderGeometry(0.85, 0.85, 1.6, 16), '#2a2733', x, y + 3.3, z)
  for (let k = 0; k < 3; k++) l.add(new THREE.CylinderGeometry(0.89, 0.89, 0.1, 16), '#3b3746', x, y + 2.8 + k * 0.5, z)
  l.add(new THREE.ConeGeometry(0.86, 0.4, 16), '#2a2733', x, y + 4.3, z)
}

/** a roadside kiosk painted one colour */
export function kiosk(l: Lumps, x: number, z: number, color = '#e8332a', turn = 0, y = 0) {
  const c = Math.cos(turn)
  const s = Math.sin(turn)
  const at = (geo: THREE.BufferGeometry, col: string, px: number, py: number, pz: number) => l.add(geo, col, x + px * c + pz * s, y + py, z - px * s + pz * c, [0, turn, 0])
  at(new THREE.BoxGeometry(2, 2.1, 1.5), color, 0, 1.05, 0)
  at(new THREE.BoxGeometry(1.5, 0.8, 0.08), '#2b1a16', 0, 1.35, 0.74)
  at(new THREE.BoxGeometry(1.7, 0.08, 0.5), '#fff3dc', 0, 0.92, 0.9)
  at(new THREE.BoxGeometry(2.2, 0.08, 0.95).rotateX(0.35), '#fff3dc', 0, 2.05, 1)
  for (let k = 0; k < 5; k++) at(new THREE.CylinderGeometry(0.08, 0.08, 0.28, 8), ['#ffc531', '#4ac1a2', '#ff6f4a'][k % 3], -0.55 + k * 0.28, 1.1, 0.88)
}

/** a sky that fades up from the horizon, on a dome round everything, with a few folded clouds */
export function sky(stage: { sheet: (w: number, h?: number) => { g: CanvasRenderingContext2D; t: THREE.Texture }; keep: <T extends { dispose(): void }>(x: T) => T; scene: THREE.Scene }, top: string, low: string, clouds = '#ffffff', seed = 1) {
  const { g, t } = stage.sheet(1024, 512)
  const fade = g.createLinearGradient(0, 60, 0, 268)
  fade.addColorStop(0, top)
  fade.addColorStop(1, low)
  g.fillStyle = fade
  g.fillRect(0, 0, 1024, 512)
  const r = (k: number) => {
    const v = Math.sin(k * 127.1 + seed * 311.7) * 43758.5453
    return v - Math.floor(v)
  }
  for (let k = 0; k < 15; k++) {
    const x = r(k) * 1024
    const y = 150 + r(k + 40) * 80
    const w = 30 + r(k + 80) * 60
    for (let i = 0; i < 4; i++) {
      g.globalAlpha = 0.5
      g.fillStyle = clouds
      g.beginPath()
      const px = x + (i - 1.5) * w * 0.42
      const ph = w * (0.16 + r(k * 5 + i) * 0.16)
      g.moveTo(px - w * 0.4, y)
      g.lineTo(px - w * 0.12, y - ph)
      g.lineTo(px + w * 0.16, y - ph * 0.8)
      g.lineTo(px + w * 0.42, y)
      g.fill()
    }
  }
  g.globalAlpha = 1
  const dome = new THREE.Mesh(stage.keep(new THREE.SphereGeometry(70, 32, 20)), stage.keep(new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, toneMapped: false, depthWrite: false })))
  dome.renderOrder = -1
  stage.scene.add(dome)
  return dome
}
