import * as THREE from 'three'
import { buildCrowd, type Fan } from '../../../match/board3d/crowd'
import { lumps } from '../../../match/board3d/lumps'
import type { Stage } from '../../../match/board3d/stage'
import { house, kiosk, palm, tree } from '../../../match/board3d/village'
import { DEPTH, LENGTH, MOUTH } from '../physics'
import { paintPeka } from '../../../match/board3d/peka'

/*
 * The grounds a match can be played on (places.ts has their names, in the same order): a home ground by day, one under
 * floodlights, the beach, a school park, a back street and the big stadium. The pitch, the goals, the boards round the
 * touchline and the folded-paper crowd, one half in orange and the other in blue, are the same in all of them; what
 * the pitch is made of and what stands round it aren't.
 */

/** scene units to a pitch width */
export const S = 6
export const X = (x: number) => (x - 0.5) * S
export const Z = (y: number) => (y - LENGTH / 2) * S
export const ORANGE = '#fb4707'
export const BLUE = '#1c49f5'
const HALF = (LENGTH * S) / 2

/** how far out the first row sits, beside the pitch and behind the goals */
const SIDE = S / 2 + 1.35
const END = HALF + 1.55
type G = CanvasRenderingContext2D
type Lumps = ReturnType<typeof lumps>
type Box = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, turn?: [number, number, number]) => void
interface Kit {
  l: Lumps
  /** things that shine by themselves */
  glow: Lumps
  box: Box
  fans: Fan[]
}
interface Look {
  sun: [string, number]
  /** light from above and from below */
  air: [string, string, number]
  /** what's under the lines */
  floor(g: G, w: number, h: number): void
  /** bare patches in the goalmouths */
  worn?: [string, string]
  lines: string
  /** what flies up when discs meet */
  dust: string[]
  build(k: Kit): void
}

/** steady numbers from 0 to 1, the same every time */
const rnd = (k: number) => {
  const v = Math.sin(k * 127.1 + 311.7) * 43758.5453
  return v - Math.floor(v)
}
const specks = (g: G, w: number, h: number, n: number, light: string, dark: string, long: number) => {
  for (let k = 0; k < n; k++) {
    g.fillStyle = k % 2 ? light : dark
    g.fillRect(Math.random() * w, Math.random() * h, 1.4, long * (0.4 + Math.random() * 0.8))
  }
}
const blades = (g: G, w: number, h: number) => specks(g, w, h, 9000, 'rgba(220,255,150,.13)', 'rgba(6,60,30,.13)', 9)
/** big soft patches */
const patches = (g: G, w: number, h: number, n: number, colour: (k: number) => string, size: number, seed = 0) => {
  for (let k = 0; k < n; k++) {
    g.fillStyle = colour(k)
    g.beginPath()
    g.ellipse(rnd(seed + k) * w, rnd(seed + k + 500) * h, size * (0.4 + rnd(seed + k + 900)), size * (0.3 + rnd(seed + k + 1300) * 0.6), rnd(k) * 3, 0, 6.284)
    g.fill()
  }
}

/** the ground under it all, the grass round the lines and a running track */
const apron = ({ box }: Kit, ground: string, track: string, edge: string) => {
  box(60, 0.1, 60, ground, 0, -0.4, 0)
  box(S + 2.7, 0.2, HALF * 2 + 3.1, track, 0, -0.13, 0)
  box(S + 1, 0.2, HALF * 2 + 1.7, edge, 0, -0.12, 0)
}
/** stands on every side, in steps; `colour`: what a row is painted, by the side sitting there */
function stands({ box, fans }: Kit, rows: number, colour: (row: number, side: 0 | 1) => string, rise = 0.46) {
  for (let r = 0; r < rows; r++) {
    const y = 0.3 + r * rise
    for (const s of [-1, 1]) {
      for (const half of [-1, 1]) box(0.72, y + 0.4, HALF + 0.3, colour(r, half > 0 ? 0 : 1), s * (SIDE + r * 0.72 + 0.36), y / 2 - 0.2, half * (HALF + 0.3) * 0.5)
      const n = 21
      for (let k = 0; k < n; k++) {
        const z = (k - (n - 1) / 2) * 0.47 + (r % 2) * 0.2
        if ((k * 7 + r * 5 + (s > 0 ? 3 : 0)) % 11 === 0) continue // an empty seat here and there
        fans.push({ x: s * (SIDE + r * 0.72 + 0.4), y, z, s: 0.44 + ((k * 31 + r * 17) % 5) * 0.018, turn: (-s * Math.PI) / 2, beat: k * 0.9 + r * 2.1 + s, side: z > 0 ? 0 : 1 })
      }
      box(S + 1.2, y + 0.4, 0.72, colour(r, s > 0 ? 0 : 1), 0, y / 2 - 0.2, s * (END + r * 0.72 + 0.36))
      const m = 14
      for (let k = 0; k < m; k++) {
        if ((k * 5 + r * 3) % 13 === 1) continue
        fans.push({ x: (k - (m - 1) / 2) * 0.48 + (r % 2) * 0.2, y, z: s * (END + r * 0.72 + 0.4), s: 0.44 + ((k * 13 + r * 7) % 5) * 0.018, turn: s > 0 ? Math.PI : 0, beat: k * 1.3 + r * 2.7 + s, side: s > 0 ? 0 : 1 })
      }
    }
  }
}
/** nowhere to sit: people standing round the touchline, two deep in places */
function standing({ fans }: Kit, y = 0) {
  const at = (x: number, z: number, turn: number, k: number) => fans.push({ x, y, z, s: 0.42 + rnd(k) * 0.1, turn, beat: k * 1.7, side: z > 0 ? 0 : 1 })
  for (const s of [-1, 1]) for (let r = 0; r < 2; r++) {
    for (let k = 0; k < 20; k++) if (rnd(k * 3 + r * 71 + s) > 0.16 + r * 0.42) at(s * (SIDE + 0.15 + r * 0.62 + rnd(k + r * 9) * 0.2), (k - 9.5) * 0.5 + rnd(k + 40) * 0.18, (-s * Math.PI) / 2, k + r * 40 + s * 7)
    for (let k = 0; k < 13; k++) if (rnd(k * 5 + r * 37 + s * 2) > 0.14 + r * 0.42) at((k - 6) * 0.52 + rnd(k + 70) * 0.18, s * (END + 0.1 + r * 0.62 + rnd(k + 20) * 0.2), s > 0 ? Math.PI : 0, k + r * 30 + s * 5 + 100)
  }
}
/** a block closing each corner of the bowl, with a floodlight on it */
function floodlights({ l, glow, box }: Kit, colour: (side: 0 | 1) => string, on: boolean) {
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const [x, z] = [a * (SIDE + 1.1), b * (END + 1.1)]
    box(2.2, 1.1, 2.2, colour(b > 0 ? 0 : 1), x, 0.1, z)
    l.add(new THREE.CylinderGeometry(0.09, 0.13, 3.4, 7), '#fffaf0', x, 2.2, z)
    box(1.1, 0.62, 0.14, on ? '#4a5490' : '#e8e2d2', x, 4, z, [b * 0.5, a * b * 0.75, 0])
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const q = new THREE.Vector3((i - 1) * 0.33, (j - 0.5) * 0.28, -b * 0.1).applyEuler(new THREE.Euler(b * 0.5, a * b * 0.75, 0))
      ;(on ? glow : l).add(new THREE.IcosahedronGeometry(on ? 0.14 : 0.1, on ? 1 : 0), '#fff3b8', x + q.x, 4 + q.y, z + q.z)
    }
  }
}
/** little flags on a string between two poles, across an end */
function bunting({ l }: Kit, z: number, y = 2.1) {
  const wide = 4.4
  for (const s of [-1, 1]) l.add(new THREE.CylinderGeometry(0.05, 0.07, y + 0.1, 6), '#6d4329', s * wide, y / 2, z)
  const n = 22
  for (let k = 0; k <= n; k++) {
    const u = k / n
    const sag = 0.55 * 4 * u * (1 - u)
    l.add(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-0.16, 0), new THREE.Vector2(0.16, 0), new THREE.Vector2(0, -0.34)])), ['#e8332a', '#ffc531', '#148a4c', '#fffaf0'][k % 4], (u * 2 - 1) * wide, y - sag, z, [-0.7, 0, 0])
  }
}
/** a taxi: its wings in yellow */
function taxi({ box, l }: Kit, x: number, z: number, turn: number, body: string) {
  const part = (w: number, h: number, d: number, c: string, px: number, py: number, pz: number) => box(w, h, d, c, x + px * Math.cos(turn) + pz * Math.sin(turn), py, z - px * Math.sin(turn) + pz * Math.cos(turn), [0, turn, 0])
  part(2, 0.4, 0.92, body, 0, 0.42, 0)
  for (const e of [-1, 1]) part(0.42, 0.41, 0.94, '#ffb81c', e * 0.8, 0.42, 0)
  part(1.05, 0.36, 0.8, '#33424f', 0, 0.78, 0)
  part(0.95, 0.06, 0.82, body, 0, 0.98, 0)
  for (const a of [-1, 1]) for (const b of [-1, 1]) l.add(new THREE.CylinderGeometry(0.19, 0.19, 0.12, 10).rotateX(Math.PI / 2).rotateY(turn), '#1c1512', x + a * 0.6 * Math.cos(turn) + b * 0.45 * Math.sin(turn), 0.19, z - a * 0.6 * Math.sin(turn) + b * 0.45 * Math.cos(turn))
}
/** a fishing canoe with its painted band */
function canoe({ l }: Kit, x: number, z: number, turn: number, color: string, band: string) {
  for (const [w, h, c, y] of [[0.42, 0.34, color, 0.14], [0.46, 0.1, band, 0.24]] as const) l.add(new THREE.CylinderGeometry(w, w * 0.6, h, 14).scale(1, 1, 5), c, x, y, z, [0, turn, 0])
  l.add(new THREE.CylinderGeometry(0.33, 0.33, 0.04, 14).scale(1, 1, 4.9), '#5a3a22', x, 0.31, z, [0, turn, 0])
  for (const k of [-1, 0, 1]) l.add(new THREE.BoxGeometry(0.6, 0.05, 0.16).translate(0, 0, k * 0.8), '#c98f55', x, 0.34, z, [0, turn, 0])
}
const umbrella = ({ l }: Kit, x: number, z: number, color: string) => {
  l.add(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 5), '#fffaf0', x, 0.65, z)
  for (let k = 0; k < 8; k++) l.add(new THREE.ConeGeometry(0.85, 0.36, 1, 1, true, (k * Math.PI) / 4, Math.PI / 4), k % 2 ? '#fffaf0' : color, x, 1.35, z)
}

const LOOKS: Look[] = [
  {
    sun: ['#fff0d2', 3.5],
    air: ['#dff2ff', '#4f8a58', 0.95],
    floor(g, w, h) {
      for (let k = 0; k < 12; k++) {
        g.fillStyle = k % 2 ? '#23873c' : '#32a04c'
        g.fillRect(0, (k * h) / 12, w, h / 12 + 1)
      }
      blades(g, w, h)
    },
    worn: ['196,150,92', '150,170,80'],
    lines: 'rgba(255,255,248,.94)',
    dust: ['#7fd07a', '#2f8f49', '#d9f2a8'],
    build(k) {
      apron(k, '#5cab74', '#cf6a43', '#23863c')
      stands(k, 3, (r, side) => (side ? ['#a9bdff', '#8aa4ff', '#7390fb'] : ['#ffb48f', '#ff9a6b', '#ff8a55'])[r])
      floodlights(k, (side) => (side ? '#8aa4ff' : '#ff9a6b'), false)
    },
  },
  {
    // the pitch is lit, and everything round it is dark but for the lamps and the phones held up
    sun: ['#eef3ff', 3.3],
    air: ['#aab8ff', '#23306a', 0.75],
    floor(g, w, h) {
      const n = 6
      for (let y = 0; y < 9; y++) for (let x = 0; x < n; x++) {
        g.fillStyle = (x + y) % 2 ? '#0f5f3a' : '#157347'
        g.fillRect((x * w) / n, (y * h) / 9, w / n + 1, h / 9 + 1)
      }
      blades(g, w, h)
      // a pool of light from each corner
      for (const x of [0, w]) for (const y of [0, h]) {
        const r = g.createRadialGradient(x, y, 0, x, y, w * 0.8)
        r.addColorStop(0, 'rgba(225,255,215,.16)')
        r.addColorStop(1, 'rgba(235,255,225,0)')
        g.fillStyle = r
        g.fillRect(0, 0, w, h)
      }
    },
    lines: 'rgba(255,255,255,.96)',
    dust: ['#7fd0a0', '#2f8f69', '#d9f2c8'],
    build(k) {
      apron(k, '#141a42', '#2c3172', '#0f5535')
      stands(k, 3, (r, side) => (side ? ['#2f3f9c', '#283688', '#212d74'] : ['#8a3f4a', '#783643', '#662e3d'])[r])
      floodlights(k, (side) => (side ? '#283688' : '#783643'), true)
      k.fans.forEach((f, i) => {
        if (i % 6 === 2) k.glow.add(new THREE.BoxGeometry(0.1, 0.03, 0.15), i % 4 ? '#ffffff' : '#ffe9a0', f.x + 0.1, f.y + 1.02, f.z + 0.05)
      })
    },
  },
  {
    sun: ['#fff4d8', 3.4],
    air: ['#e8f8ff', '#c49a62', 0.9],
    floor(g, w, h) {
      g.fillStyle = '#ad7638'
      g.fillRect(0, 0, w, h)
      patches(g, w, h, 60, (k) => (k % 2 ? 'rgba(255,215,150,.09)' : 'rgba(120,70,30,.1)'), 120)
      specks(g, w, h, 12000, 'rgba(255,235,190,.2)', 'rgba(95,55,22,.24)', 2)
      // raked, and walked on since
      g.lineWidth = 3
      for (let y = 10; y < h; y += 22) {
        g.strokeStyle = 'rgba(130,82,40,.1)'
        g.beginPath()
        for (let x = 0; x <= w; x += 20) g.lineTo(x, y + Math.sin(x / 70 + y / 90) * 5)
        g.stroke()
      }
      g.fillStyle = 'rgba(120,74,36,.2)'
      for (let p = 0; p < 6; p++) {
        const a = rnd(p + 5) * 6.283
        for (let k = 0; k < 14; k++) {
          const side = k % 2 ? 8 : -8
          g.beginPath()
          g.ellipse(rnd(p) * w + Math.cos(a) * k * 26 - Math.sin(a) * side, rnd(p + 30) * h + Math.sin(a) * k * 26 + Math.cos(a) * side, 9, 5, a, 0, 6.284)
          g.fill()
        }
      }
    },
    lines: 'rgba(255,255,250,.97)',
    dust: ['#f3d9a4', '#d9ab6c', '#fff0cc'],
    build(k) {
      const { box } = k
      box(60, 0.1, 60, '#ecc98c', 0, -0.1, 0)
      box(S + 2.7, 0.06, HALF * 2 + 3.1, '#d9ae72', 0, -0.05, 0)
      // the sea along two sides, over wet sand
      box(60, 0.05, 40, '#cfa56c', 0, -0.05, -28)
      box(40, 0.05, 60, '#cfa56c', -26.8, -0.049, 0)
      box(60, 0.05, 40, '#37a6c4', 0, -0.03, -28.9)
      box(40, 0.05, 60, '#37a6c4', -27.7, -0.029, 0)
      box(60, 0.05, 40, '#2488b0', 0, -0.02, -31.4)
      box(40, 0.05, 60, '#2488b0', -30.2, -0.019, 0)
      standing(k)
      canoe(k, -2.5, -9.6, 1.45, '#e8332a', '#ffc531')
      canoe(k, 2.4, -10.2, 1.7, '#148a4c', '#fffaf0')
      canoe(k, -8.6, 3, 0.2, '#ffc531', '#1c49f5')
      canoe(k, -8.9, -2.6, -0.15, '#fffaf0', '#e8332a')
      for (const [x, z, c] of [[-3.3, 8.1, '#e8332a'], [-0.6, 8.5, '#ffc531'], [2.3, 8.1, '#1f9f8f'], [6.7, 3.4, '#ffc531'], [6.9, -0.4, '#e8332a'], [6.6, -3.4, '#1f9f8f']] as const) umbrella(k, x, z, c)
      for (const [x, z, s, lean] of [[-5.6, 7.6, 0.75, -0.8], [5.4, 7.7, 0.8, 0.8], [5.8, -7.3, 0.75, 0.9], [8, 1.6, 0.8, 0.9], [8.1, -5.4, 0.8, 0.8], [-4.9, -7.5, 0.65, -0.7]] as const) palm(k.l, x, z, s, lean)
    },
  },
  {
    sun: ['#ffeccb', 3.6],
    air: ['#fff1dc', '#9a6a3c', 0.95],
    floor(g, w, h) {
      g.fillStyle = '#5f9a3c'
      g.fillRect(0, 0, w, h)
      patches(g, w, h, 110, (k) => ['rgba(140,175,70,.22)', 'rgba(48,120,48,.24)', 'rgba(176,168,92,.16)'][k % 3], 90)
      patches(g, w, h, 16, () => 'rgba(203,150,92,.32)', 60, 40)
      blades(g, w, h)
      specks(g, w, h, 4000, 'rgba(225,220,120,.2)', 'rgba(60,80,20,.18)', 12)
    },
    worn: ['205,146,88', '190,150,90'],
    lines: 'rgba(255,252,238,.9)',
    dust: ['#d99a63', '#c17f4b', '#a8c46a'],
    build(k) {
      const { box, l } = k
      box(60, 0.1, 60, '#c9814f', 0, -0.1, 0)
      box(S + 1.6, 0.06, HALF * 2 + 2.2, '#6c9a40', 0, -0.05, 0)
      // tufts in the red earth
      for (let i = 0; i < 90; i++) {
        const [x, z] = [(rnd(i) - 0.5) * 26, (rnd(i + 200) - 0.5) * 30]
        if (Math.abs(x) > 5.4 || Math.abs(z) > 7.4) l.add(new THREE.ConeGeometry(0.14, 0.22, 4), i % 2 ? '#6f9a45' : '#87ad52', x, 0.05, z)
      }
      // benches carried out of the classrooms
      for (const s of [-1, 1]) for (const e of [-1, 1]) {
        box(2.6, 0.08, 0.4, '#a56b40', e * 1.6, 0.3, s * (END + 0.35))
        box(0.4, 0.08, 3.4, '#a56b40', s * (SIDE + 0.4), 0.3, e * 2.3)
      }
      standing(k)
      const block = { h: 1.9, d: 2.3, wall: '#f0cf8d', band: '#8a4a30', roof: '#a9553c', door: '#2f6f8f' }
      house(l, 0, -10.6, { ...block, w: 9 })
      house(l, 0, 10.4, { ...block, w: 9, turn: Math.PI })
      house(l, -9.6, 0, { ...block, w: 10, turn: Math.PI / 2 })
      house(l, 9.6, 2.4, { ...block, w: 7, turn: -Math.PI / 2 })
      for (const [x, z, s] of [[-5.6, -8, 0.7], [5.5, -7.9, 0.78], [-5.5, 8, 0.78], [5.6, 8.1, 0.7], [-7.6, -5.8, 0.8], [7.4, -3.6, 0.85], [-7.3, 6, 0.75]] as const) tree(l, x, z, s, '#4a9a4c')
    },
  },
  {
    sun: ['#fff0da', 3.3],
    air: ['#eef4ff', '#8f8478', 0.95],
    floor(g, w, h) {
      g.fillStyle = '#4d525e'
      g.fillRect(0, 0, w, h)
      patches(g, w, h, 40, (k) => (k % 2 ? 'rgba(255,255,255,.03)' : 'rgba(0,0,0,.07)'), 130)
      specks(g, w, h, 14000, 'rgba(255,255,255,.13)', 'rgba(0,0,0,.2)', 2)
      // mended in squares, and cracked where it wasn't
      for (const [x, y, a, b] of [[0.06, 0.32, 0.24, 0.07], [0.68, 0.56, 0.2, 0.11], [0.2, 0.74, 0.3, 0.05]]) {
        g.fillStyle = 'rgba(20,22,30,.28)'
        g.fillRect(x * w, y * h, a * w, b * h)
      }
      g.strokeStyle = 'rgba(18,20,28,.5)'
      g.lineWidth = 3
      for (let c = 0; c < 7; c++) {
        let [x, y] = [rnd(c + 3) * w, rnd(c + 60) * h]
        g.beginPath()
        g.moveTo(x, y)
        for (let k = 0; k < 9; k++) g.lineTo((x += (rnd(c * 9 + k) - 0.4) * 60), (y += (rnd(c * 7 + k + 99) - 0.5) * 50))
        g.stroke()
      }
      // the two penalty areas painted in
      g.fillStyle = 'rgba(255,190,40,.2)'
      for (const y of [0, h - (0.26 / LENGTH) * h]) g.fillRect(0.2 * w, y, 0.6 * w, (0.26 / LENGTH) * h)
    },
    lines: 'rgba(255,250,235,.92)',
    dust: ['#9a9fab', '#c9c4ba', '#6a6f7c'],
    build(k) {
      const { box, l } = k
      box(60, 0.1, 60, '#c9b9a4', 0, -0.1, 0)
      box(S + 1.7, 0.06, HALF * 2 + 2.3, '#5a5f6b', 0, -0.05, 0)
      // paving
      for (let i = -9; i <= 9; i++) {
        box(0.05, 0.02, 40, '#b3a28d', i * 1.6 + 0.8, -0.045, 0)
        box(40, 0.02, 0.05, '#b3a28d', 0, -0.045, i * 1.6)
      }
      standing(k)
      for (const s of [-1, 1]) bunting(k, s * (END + 0.75))
      const walls = ['#f08a5d', '#5fb5a5', '#f3c55b', '#e97f9a', '#7fa8d8']
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) house(l, (i - 1) * 4.7, s * 10.6, { w: 3.9, h: 2 + rnd(i + s) * 0.6, d: 2.6, wall: walls[(i + (s > 0 ? 2 : 0)) % 5], band: '#7a5a48', roof: i % 2 ? '#b8bcc6' : '#b0664a', turn: s > 0 ? Math.PI : 0 })
        for (let i = 0; i < 3; i++) house(l, s * 9.6, (i - 1) * 4.9, { w: 4, h: 2.1, d: 2.6, wall: walls[(i + (s > 0 ? 1 : 3)) % 5], band: '#7a5a48', roof: i % 2 ? '#b0664a' : '#b8bcc6', turn: (-s * Math.PI) / 2 })
      }
      kiosk(l, -5.7, -7.6, '#e8332a', 0.6)
      kiosk(l, 5.8, 7.4, '#1f8f9c', Math.PI + 0.5)
      taxi(k, 5.9, -7.7, 0.5, '#fffaf0')
      taxi(k, -5.9, 7.6, -0.4, '#d8443a')
      taxi(k, 6.7, 2.6, Math.PI / 2, '#5b7fd0')
    },
  },
  {
    sun: ['#fff4dc', 3.7],
    air: ['#e6f4ff', '#4f8a58', 1],
    floor(g, w, h) {
      g.fillStyle = '#2a9a4a'
      g.fillRect(0, 0, w, h)
      // mown in rings round the middle, with a star in it
      for (let k = 12; k > 0; k--) {
        g.fillStyle = k % 2 ? '#2ba34f' : '#1f8a40'
        g.beginPath()
        g.arc(w / 2, h / 2, k * 72, 0, 6.284)
        g.fill()
      }
      g.fillStyle = '#176f34'
      g.beginPath()
      for (let k = 0; k < 10; k++) {
        const r = k % 2 ? 50 : 124
        const a = (k * Math.PI) / 5 - Math.PI / 2
        g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r)
      }
      g.fill()
      blades(g, w, h)
    },
    lines: 'rgba(255,255,255,.96)',
    dust: ['#7fd07a', '#2f8f49', '#d9f2a8'],
    build(k) {
      const { box, l } = k
      apron(k, '#a9b8c4', '#2f5f9a', '#1f8a40')
      // red, gold and green, all the way round
      const bands = ['#e04a3f', '#e04a3f', '#ffc93c', '#2f9f5c', '#2f9f5c']
      stands(k, 5, (r) => bands[r], 0.52)
      floodlights(k, () => '#f4efe2', false)
      // a white rim, and flags along it
      const [ex, ez, top] = [SIDE + 5 * 0.72, END + 5 * 0.72, 2.9]
      for (const s of [-1, 1]) {
        box(0.35, top, ez * 2, '#f4efe2', s * (ex + 0.2), top / 2 - 0.3, 0)
        box(ex * 2 + 0.7, top, 0.35, '#f4efe2', 0, top / 2 - 0.3, s * (ez + 0.2))
      }
      const flag = (x: number, z: number) => {
        l.add(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 5), '#fffaf0', x, top + 0.3, z)
        for (const [i, c] of ['#e8332a', '#ffc531', '#148a4c'].entries()) box(0.9, 0.2, 0.03, c, x + 0.47, top + 0.82 - i * 0.2, z, [-0.4, 0, 0])
      }
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
        flag((i - 2.5) * 1.9, s * (ez + 0.2))
        flag(s * (ex + 0.2), (i - 2.5) * 2.2)
      }
    },
  },
]
/** the one with its lights on */
const LIT = 1
export const dustOf = (place: number) => (LOOKS[place] ?? LOOKS[0]).dust

export function buildStadium(stage: Stage, world: THREE.Group, place = 0) {
  const look = LOOKS[place] ?? LOOKS[0]
  const { keep, sheet, scene } = stage
  const mat = (color: string, roughness = 0.8, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, casts = true) => {
    const o = stage.put(geo, m, x, y, z, casts)
    world.add(o)
    return o
  }

  const sun = stage.addSun(...look.sun, [-8, 17, 6], 0.52, 0.8)
  sun.shadow.camera.far = 34
  scene.add(new THREE.HemisphereLight(...look.air))

  /* ── what it's played on, bald patches in the goalmouths, chalk lines ── */
  const [W, H] = [840, 1302]
  const grass = sheet(W, H)
  {
    const { g } = grass
    look.floor(g, W, H)
    const bare = look.worn
    const worn = (x: number, y: number, rx: number, ry: number, a: number) => {
      if (!bare) return
      for (let k = 0; k < 260; k++) {
        const t = Math.random() * 6.283
        const r = Math.sqrt(Math.random())
        g.fillStyle = `rgba(${bare[k % 3 ? 0 : 1]},${a * (1 - r * 0.8)})`
        g.beginPath()
        g.ellipse(x + Math.cos(t) * rx * r, y + Math.sin(t) * ry * r, 7 + Math.random() * 12, 2 + Math.random() * 4, 0, 0, 6.283)
        g.fill()
      }
    }
    worn(W / 2, 26, 130, 40, 0.2)
    worn(W / 2, H - 26, 130, 40, 0.2)
    worn(W / 2, H / 2, 60, 40, 0.12)
    const x = (v: number) => v * W
    const y = (v: number) => (v / LENGTH) * H
    g.strokeStyle = g.fillStyle = look.lines
    g.lineWidth = 8
    g.strokeRect(5, 5, W - 10, H - 10)
    g.beginPath()
    g.moveTo(0, H / 2)
    g.lineTo(W, H / 2)
    g.stroke()
    g.beginPath()
    g.arc(W / 2, H / 2, 0.16 * W, 0, 6.284)
    g.stroke()
    g.beginPath()
    g.arc(W / 2, H / 2, 11, 0, 6.284)
    g.fill()
    for (const s of [0, 1]) {
      const from = (d: number) => (s ? H - y(d) : 0)
      g.strokeRect(x(0.2), from(0.26), x(0.6), y(0.26))
      g.strokeRect(x(0.34), from(0.1), x(0.32), y(0.1))
      g.save()
      g.beginPath()
      g.rect(0, s ? 0 : y(0.26), W, H - y(0.26))
      g.clip()
      g.beginPath()
      g.arc(W / 2, s ? H - y(0.18) : y(0.18), 0.15 * W, 0, 6.284)
      g.stroke()
      g.restore()
    }
    for (const cx of [0, W]) for (const cy of [0, H]) {
      g.beginPath()
      g.arc(cx, cy, 34, 0, 6.284)
      g.stroke()
    }
  }
  put(new THREE.PlaneGeometry(S, LENGTH * S).rotateX(-Math.PI / 2), mat('#ffffff', 0.95, { map: grass.t }), 0, 0, 0, false)

  /* ── all that only stands there ── */
  const l = lumps()
  const box: Box = (w, h, d, color, x, y, z, turn) => l.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, turn)
  const glow = lumps()
  const fans: Fan[] = []
  look.build({ l, glow, box, fans })
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    // the corner flags
    l.add(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 5), '#fffaf0', a * (S / 2), 0.4, b * HALF)
    const flag = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.42, 0.13), new THREE.Vector2(0, 0.28)])
    l.add(new THREE.ShapeGeometry(flag), b > 0 ? ORANGE : BLUE, a * (S / 2), 0.52, b * HALF, [0, 0.5, 0])
  }
  world.add(l.mesh(stage))
  if (place === LIT) world.add(glow.mesh(stage, { glow: true, casts: false }))

  /* ── the boards round the edge, leaning back so you can read them ── */
  const words = ['KELEWELE', 'LASH VS SEVEN', 'SOBOLO', 'WAAKYE', 'CHOP BAR', 'FAN ICE']
  const boards: { t: THREE.Texture; turn: number }[] = []
  const board = (long: number, first: number, x: number, z: number, turn: number) => {
    const n = Math.round(long / 2.3)
    const s = sheet(n * 512, 128)
    const { g, t } = s
    g.scale(2, 2)
    for (let k = 0; k < n; k++) {
      // the bakery has every other board
      if ((k + first) % 2 === 0) {
        paintPeka(stage, s, k * 256, 0, 256, 64)
        continue
      }
      g.fillStyle = ['#1c1512', '#ffc531', '#fffaf0'][(k + first) % 3]
      g.fillRect(k * 256, 0, 256, 64)
      g.fillStyle = ['#ffc531', '#1c1512', '#e8332a'][(k + first) % 3]
      g.font = '800 38px "Bricolage Grotesque", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(words[(k + first * 2) % words.length], k * 256 + 128, 35, 230)
    }
    const m = put(new THREE.PlaneGeometry(long, 0.44).rotateX(-0.85), mat('#ffffff', 0.7, { map: t, side: THREE.DoubleSide }), x, 0.15, z)
    m.rotation.y = turn
    t.center.set(0.5, 0.5)
    boards.push({ t, turn })
  }
  board(S + 0.6, 0, 0, -HALF - 1.05, 0)
  board(S + 0.6, 1, 0, HALF + 1.05, Math.PI)
  board(HALF * 2 - 0.4, 2, -S / 2 - 1.02, 0, Math.PI / 2)
  board(HALF * 2 - 0.4, 0, S / 2 + 1.02, 0, -Math.PI / 2)

  /* ── the goals ── */
  const mesh = sheet(128)
  {
    const { g, t } = mesh
    g.strokeStyle = '#ffffff'
    g.lineWidth = 7
    g.strokeRect(0, 0, 128, 128)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
  }
  const white = mat('#ffffff', 0.35)
  const mouth = (MOUTH * S) / 2
  const deep = DEPTH * S
  const TALL = 0.72
  const goals = [-1, 1].map((s) => {
    const g = new THREE.Group()
    g.position.z = s * HALF
    world.add(g)
    const bar = (r: number, a: [number, number, number], b: [number, number, number]) => {
      const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      const o = stage.put(new THREE.CylinderGeometry(r, r, v.length() + r, 10), white, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())
      g.add(o)
    }
    for (const x of [-mouth, mouth]) {
      bar(0.065, [x, 0, 0], [x, TALL, 0])
      bar(0.03, [x, TALL, 0], [x, 0.4, s * deep])
      bar(0.03, [x, 0.4, s * deep], [x, 0, s * deep])
    }
    bar(0.065, [-mouth, TALL, 0], [mouth, TALL, 0])
    bar(0.03, [-mouth, 0.4, s * deep], [mouth, 0.4, s * deep])
    // the net, in the colours of the side that keeps it
    const netM = keep(new THREE.MeshBasicMaterial({ map: mesh.t, color: s > 0 ? '#ffd9c4' : '#d3dcff', alphaMap: mesh.t, transparent: true, side: THREE.DoubleSide, depthWrite: false }))
    const net = new THREE.Group()
    g.add(net)
    const quad = (p: [number, number, number][], u: number, v: number) => {
      const geo = keep(new THREE.BufferGeometry())
      geo.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3))
      geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, v], 2))
      geo.setIndex([0, 1, 2, 0, 2, 3])
      net.add(new THREE.Mesh(geo, netM))
    }
    const z = s * deep
    quad([[-mouth, TALL, 0], [mouth, TALL, 0], [mouth, 0.4, z], [-mouth, 0.4, z]], 15, 5)
    quad([[-mouth, 0.4, z], [mouth, 0.4, z], [mouth, 0, z], [-mouth, 0, z]], 15, 3)
    for (const x of [-mouth, mouth]) quad([[x, TALL, 0], [x, 0.4, z], [x, 0, z], [x, 0, 0]], 4, 4)
    // its floor, a shade darker
    const floor = stage.put(new THREE.PlaneGeometry(mouth * 2, deep).rotateX(-Math.PI / 2), mat(s > 0 ? '#c9743f' : '#3d64a8', 0.95), 0, 0.004, z / 2, false)
    g.add(floor)
    return net
  })

  const crowd = buildCrowd(stage, fans, { into: world, shirts: [['#ff6f4a', '#ff8a3c', '#ffc531', '#fffaf0', '#ff5a1f'], ['#2d5bff', '#6f8dff', '#8fd0f5', '#fffaf0', '#3f6fe0']] })
  let rippled = [-9999, -9999]
  return {
    crowd,
    /** the pitch has been turned this far: the board nearest you reads the right way up too */
    face(by: number) {
      for (const b of boards) b.t.rotation = Math.cos(b.turn + by) < -0.5 ? Math.PI : 0
    },
    /** the ball's in the net at the top (0) or the bottom (1) */
    ripple(end: 0 | 1, now: number) {
      rippled = rippled.map((t, i) => (i === end ? now : t))
    },
    /** true while a net's still moving */
    step(now: number) {
      let busy = false
      goals.forEach((net, i) => {
        const t = (now - rippled[i]) / 1000
        const on = t < 1.1
        const e = on ? Math.sin(t * 24) * Math.exp(-t * 4) : 0
        net.scale.set(1 + e * 0.04, 1 + e * 0.1, 1 + Math.abs(e) * 0.5 + (on ? Math.exp(-t * 3) * 0.25 : 0))
        busy ||= on
      })
      return busy
    },
  }
}
