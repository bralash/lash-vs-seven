import * as THREE from 'three'
import { buildCrowd, type Fan } from '../../../match/board3d/crowd'
import { lumps } from '../../../match/board3d/lumps'
import type { Stage } from '../../../match/board3d/stage'
import { house, palm, sky, tree } from '../../../match/board3d/village'
import { SCENES } from '../engine'

/*
 * The five places a race can be run in, cut from paper: hills, rooftops at night, the savanna at sunset, a village on
 * the lagoon, and a road of kente. Each one's ground is made from its scene in engine.ts, 20 of its units to one here,
 * and what's behind goes on for as long as the race does.
 */

/** the scene's units to one here */
export const U = 20
export const X = (x: number) => x / U
export const Y = (y: number) => (300 - y) / U
/** how far the ground goes back and forward (there's a lane for each runner) */
export const BACK = -1.7
export const FRONT = 1.15
const DEEP = FRONT - BACK
const MID = (FRONT + BACK) / 2

interface Look {
  sky: [string, string, string]
  fog: string
  sun: [string, number, [number, number, number]]
  up: [string, string, number]
  /** spikes, and the flags */
  bad: string
  flag: string
}
export const LOOKS: Look[] = [
  { sky: ['#5fb8e8', '#fdf0d0', '#ffffff'], fog: '#f3ecd0', sun: ['#fff0cf', 3.7, [-7, 14, 11]], up: ['#e6f5ff', '#8fae6a', 1.15], bad: '#e8332a', flag: '#ffc531' },
  { sky: ['#131538', '#4a3f8a', '#2a2a5e'], fog: '#3a3474', sun: ['#b9c4ff', 2.6, [6, 14, 11]], up: ['#8f95e8', '#4a3a78', 1.5], bad: '#ff5a3c', flag: '#ffd23f' },
  { sky: ['#f0713c', '#ffd98f', '#ffb27a'], fog: '#f9c081', sun: ['#ffd090', 4, [9, 11, 9]], up: ['#ffe0b8', '#b0562f', 1.15], bad: '#8f1f1a', flag: '#fffaf0' },
  { sky: ['#38a9dc', '#d9f4f0', '#ffffff'], fog: '#c9ecec', sun: ['#fff6de', 3.8, [-6, 15, 10]], up: ['#e8fbff', '#3f9ab0', 1.15], bad: '#e8332a', flag: '#ffc531' },
  { sky: ['#e8a01f', '#fff0b8', '#fff6d6'], fog: '#fbe09a', sun: ['#fff2cf', 3.7, [-8, 14, 10]], up: ['#fff6da', '#a8702a', 1.15], bad: '#c8102e', flag: '#148a4c' },
]

/** steady numbers from 0 to 1, the same every time */
const rnd = (k: number) => {
  const v = Math.sin(k * 127.1 + 311.7) * 43758.5453
  return v - Math.floor(v)
}
const pick = <T,>(xs: readonly T[], k: number) => xs[Math.floor(rnd(k) * xs.length) % xs.length]

export function buildPlace(stage: Stage, i: number) {
  const s = SCENES[i]
  const look = LOOKS[i]
  const group = new THREE.Group()
  const l = lumps()
  const glow = lumps()
  let lit = false
  const box = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, turn?: [number, number, number]) => l.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, turn)
  const light = (w: number, h: number, d: number, color: string, x: number, y: number, z: number) => ((lit = true), glow.add(new THREE.BoxGeometry(w, h, d), color, x, y, z))
  const flat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => stage.keep(new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...extra }))
  const end = X(s.flag) + 26
  /** something every so often, from before the start to past the flag */
  const along = (every: number, seed: number, put: (x: number, k: number) => void) => {
    for (let x = -26, k = seed; x < end; x += every * (0.7 + rnd(k) * 0.6), k++) put(x, k)
  }
  const floor = (color: string, y: number, extra?: THREE.MeshStandardMaterialParameters) => {
    const m = stage.put(new THREE.PlaneGeometry(end + 160, 80).rotateX(-Math.PI / 2), flat(color, extra), end / 2, y, -30, false)
    group.add(m)
    return m
  }
  const plats = s.plats.map((p) => ({ x1: X(p.x1), x2: X(p.x2), w: X(p.x2 - p.x1), x: X((p.x1 + p.x2) / 2), y: Y(p.y) }))
  const BASE = -7

  if (i === 0) {
    /* ── paper hills ── */
    for (const [k, p] of plats.entries()) {
      box(p.w, 0.34, DEEP, '#5cba62', p.x, p.y - 0.17, MID)
      box(p.w + 0.16, 0.16, DEEP + 0.16, '#48a552', p.x, p.y - 0.36, MID)
      // folded down in layers, each a little further in
      const tones = ['#d8955a', '#c88149', '#b56e3b', '#a35f31']
      let y = p.y - 0.42
      for (let j = 0; j < 5; j++) {
        const h = 1.5 + rnd(k * 7 + j) * 1.4
        box(p.w - 0.1 - j * 0.12, h, DEEP - 0.1 - j * 0.12, tones[j % 4], p.x, y - h / 2, MID)
        y -= h
      }
      for (let x = p.x1 + 0.4, j = k * 40; x < p.x2 - 0.3; x += 0.5 + rnd(j) * 1.5, j++) {
        l.add(new THREE.ConeGeometry(0.1, 0.34 + rnd(j + 5) * 0.2, 3), '#3f9a4b', x, p.y + 0.16, BACK + 0.12)
        if (rnd(j + 9) > 0.62) {
          l.add(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 4), '#3f9a4b', x + 0.2, p.y + 0.2, BACK + 0.16)
          l.add(new THREE.IcosahedronGeometry(0.12, 0), pick(['#ff6f4a', '#ffc531', '#fffaf0', '#f0567f'], j), x + 0.2, p.y + 0.44, BACK + 0.16)
        }
      }
    }
    along(6.5, 1, (x, k) => l.add(new THREE.ConeGeometry(5 + rnd(k) * 3, 8 + rnd(k + 3) * 6, 7).rotateY(rnd(k + 1) * 3), pick(['#86c96f', '#74bb66', '#9bd27c'], k), x, BASE + 3, -14 - rnd(k + 2) * 4))
    along(11, 60, (x, k) => l.add(new THREE.ConeGeometry(9 + rnd(k) * 4, 15 + rnd(k + 3) * 9, 6).rotateY(rnd(k + 1) * 3), pick(['#b9dcb0', '#a9d3b6', '#cbe3bd'], k), x, BASE + 6, -32))
    along(9, 120, (x, k) => (rnd(k + 4) > 0.4 ? tree(l, x, -7.5 - rnd(k) * 2, 1.7 + rnd(k + 2), pick(['#3f9a56', '#57a84e'], k), BASE + 0.4) : house(l, x, -8.5, { wall: pick(['#ffd98a', '#f6b8a2', '#a9d8f2'], k), roof: '#c97b4a', y: BASE, w: 4.4, h: 3 })))
    floor('#7cc069', BASE)
  } else if (i === 1) {
    /* ── rooftops at night: every platform's a house, somebody's still up in most of them ── */
    const walls = ['#5b4a9e', '#7a4a92', '#3f5a9e', '#8f4f7f', '#46508f']
    const windows = (x1: number, x2: number, top: number, low: number, z: number, seed: number, size = 1) => {
      let n = seed * 100
      for (let y = top - 1.1 * size; y > low; y -= 1.5 * size) for (let x = x1 + 0.7 * size; x < x2 - 0.5 * size; x += 1.25 * size) {
        n++
        if (rnd(n) > 0.42) light(0.6 * size, 0.78 * size, 0.06, pick(['#ffd98a', '#ffc55c', '#ffe9b8'], n), x, y, z)
        else box(0.6 * size, 0.78 * size, 0.06, '#241f52', x, y, z)
      }
    }
    for (const [k, p] of plats.entries()) {
      box(p.w - 0.16, 14, DEEP - 0.16, walls[k % 5], p.x, p.y - 7.2, MID)
      box(p.w, 0.26, DEEP, '#cbbcf2', p.x, p.y - 0.13, MID)
      box(p.w + 0.12, 0.16, DEEP + 0.12, '#a08fd8', p.x, p.y - 0.34, MID)
      windows(p.x1, p.x2, p.y - 0.3, -10, FRONT - 0.04, k + 1)
      // what's kept on roofs
      for (let x = p.x1 + 1.2, j = k * 20; x < p.x2 - 0.8; x += 3 + rnd(j) * 3, j++) {
        if (rnd(j + 2) > 0.5) {
          l.add(new THREE.CylinderGeometry(0.34, 0.34, 0.75, 10), '#211c46', x, p.y + 0.55, BACK + 0.3)
          l.add(new THREE.ConeGeometry(0.35, 0.16, 10), '#2d2758', x, p.y + 1, BACK + 0.3)
          box(0.5, 0.2, 0.5, '#8b6fb8', x, p.y + 0.1, BACK + 0.3)
        } else {
          l.add(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5), '#d9cdf5', x, p.y + 0.75, BACK + 0.2)
          for (let q = 0; q < 3; q++) box(0.7 - q * 0.16, 0.035, 0.035, '#d9cdf5', x, p.y + 1.1 + q * 0.18, BACK + 0.2)
        }
      }
    }
    // the rest of the town, going back into the dark
    along(5.4, 1, (x, k) => {
      const [w, top] = [4 + rnd(k) * 2, -1 + rnd(k + 1) * 7]
      box(w, top + 12, 4, pick(['#3d3a7c', '#46407f', '#34386f'], k), x, (top - 12) / 2, -12)
      windows(x - w / 2, x + w / 2, top, -5, -9.94, k, 1.15)
    })
    along(7, 90, (x, k) => box(5 + rnd(k) * 3, 26, 3, pick(['#343268', '#2f3064'], k), x, -9 + rnd(k + 1) * 9, -24))
    // lamps on strings from roof to roof
    along(16, 200, (x, k) => {
      for (let q = 0; q <= 14; q++) {
        lit = true
        glow.add(new THREE.IcosahedronGeometry(0.15, 0), ['#ffd23f', '#ff7a5c', '#8fd4ff', '#fff3dc'][q % 4], x + q * 0.75, 9.4 + rnd(k) * 2 - Math.sin((q / 14) * Math.PI) * 1.5, -5)
      }
    })
    along(2.6, 400, (x, k) => ((lit = true), glow.add(new THREE.IcosahedronGeometry(0.09 + rnd(k) * 0.1, 0), '#fff8dc', x * 1.4 - 20, 9 + rnd(k + 1) * 24, -46)))
    floor('#26224f', -11)
  } else if (i === 2) {
    /* ── the savanna as the sun goes down ── */
    for (const [k, p] of plats.entries()) {
      box(p.w, 0.3, DEEP, '#e9b04a', p.x, p.y - 0.15, MID)
      box(p.w + 0.12, 0.14, DEEP + 0.12, '#cf8f34', p.x, p.y - 0.34, MID)
      let y = p.y - 0.4
      for (let j = 0; j < 5; j++) {
        const h = 1.2 + rnd(k * 9 + j) * 1.8
        box(p.w - 0.05 - rnd(k + j * 3) * 0.4, h, DEEP - 0.1 - rnd(k * 2 + j) * 0.3, ['#b34a2a', '#9c3d24', '#c25a33'][j % 3], p.x, y - h / 2, MID)
        y -= h
      }
      for (let x = p.x1 + 0.3, j = k * 40; x < p.x2 - 0.2; x += 0.35 + rnd(j) * 1.1, j++) for (const t of [-0.25, 0.05, 0.3]) l.add(new THREE.ConeGeometry(0.05, 0.5 + rnd(j) * 0.35, 3).rotateZ(t), pick(['#f3c75f', '#d99a35'], j), x + t * 0.5, p.y + 0.24, BACK + 0.1)
    }
    const acacia = (x: number, z: number, q: number, k: number) => {
      l.add(new THREE.CylinderGeometry(0.12 * q, 0.24 * q, 3.2 * q, 6), '#5a2e1c', x, BASE + 1.6 * q, z)
      for (const [dx, dy, r] of [[-1.1, 3.3, 1.7], [1.2, 3.6, 1.9], [0.1, 4.1, 1.5]]) {
        l.add(new THREE.CylinderGeometry(0.07 * q, 0.1 * q, 1.5 * q, 5).rotateZ(-dx * 0.5), '#5a2e1c', x + dx * 0.4 * q, BASE + (dy - 0.6) * q, z)
        l.add(new THREE.CylinderGeometry(r * 0.75 * q, r * q, 0.42 * q, 8), pick(['#6f7a2c', '#5f6b26', '#7f8a35'], k + dy), x + dx * q, BASE + dy * q, z)
      }
    }
    along(8.5, 1, (x, k) => acacia(x, -8 - rnd(k) * 5, 1.5 + rnd(k + 1) * 0.8, k))
    along(13, 70, (x, k) => acacia(x, -20, 2.2 + rnd(k + 1), k))
    // elephants walking home, a termite hill here and there
    along(34, 130, (x) => {
      for (const [dx, q] of [[0, 1.3], [4.4, 1], [7.4, 0.62]]) {
        const at = (w: number, h: number, d: number, px: number, py: number, pz = 0, tip = 0) => box(w * q, h * q, d * q, '#7c5a62', x + dx + px * q, BASE + 0.1 + py * q, -10 + pz * q, [0, 0, tip])
        at(2.4, 1.5, 1.3, 0, 1.9)
        at(1, 1.1, 1, 1.5, 2.2)
        at(0.3, 1.7, 0.3, 2.1, 1.3, 0, 0.12)
        at(0.7, 1, 0.12, 1.2, 2.2, 0.6)
        for (const [lx, lz] of [[-0.8, 0.4], [0.8, 0.4], [-0.8, -0.4], [0.8, -0.4]]) at(0.45, 1.3, 0.45, lx, 0.65, lz)
      }
    })
    along(19, 160, (x, k) => l.add(new THREE.ConeGeometry(0.9, 2.6 + rnd(k), 7), '#a8482a', x, BASE + 1.2, -6))
    along(16, 220, (x, k) => l.add(new THREE.CylinderGeometry(6 + rnd(k) * 5, 9 + rnd(k) * 5, 5 + rnd(k + 1) * 5, 8), pick(['#d9824a', '#cf7545'], k), x, BASE + 2, -36))
    floor('#e0984a', BASE)
  } else if (i === 3) {
    /* ── a village on stilts ── */
    const WATER = -3.4
    const deck = (x1: number, x2: number, y: number, z1: number, z2: number, seed: number, to = WATER - 2) => {
      for (let x = x1, k = seed; x < x2 - 0.02; x += 0.5, k++) box(Math.min(0.5, x2 - x) - 0.05, 0.2, z2 - z1 + rnd(k) * 0.16, pick(['#c98d54', '#b97c46', '#d79d64'], k), x + Math.min(0.5, x2 - x) / 2, y - 0.1, (z1 + z2) / 2)
      for (const z of [z1 + 0.3, z2 - 0.3]) {
        box(x2 - x1, 0.2, 0.2, '#8a5a34', (x1 + x2) / 2, y - 0.3, z)
        const n = Math.max(1, Math.round((x2 - x1) / 2.6))
        for (let k = 0; k <= n; k++) l.add(new THREE.CylinderGeometry(0.12, 0.15, y - 0.2 - to, 6), '#7a4c2a', x1 + 0.25 + ((x2 - x1 - 0.5) * k) / n, (y - 0.2 + to) / 2, z)
      }
    }
    for (const [k, p] of plats.entries()) {
      deck(p.x1, p.x2, p.y, BACK, FRONT, k * 60)
      if (p.w > 8) for (let x = p.x1 + 2; x < p.x2 - 2; x += 5) {
        l.add(new THREE.CylinderGeometry(0.28, 0.22, 0.5, 9), '#e07a5f', x, p.y + 0.25, BACK + 0.35)
        for (let q = 0; q < 4; q++) l.add(new THREE.IcosahedronGeometry(0.13, 0), '#9fd4e8', x + (q - 1.5) * 0.11, p.y + 0.52, BACK + 0.35 + (q % 2) * 0.1)
      }
    }
    along(12, 1, (x, k) => {
      const z = -8.5 - rnd(k) * 3
      const y = WATER + 1.7
      deck(x - 3, x + 3, y, z - 2, z + 2.4, k * 9, WATER - 1)
      house(l, x, z - 0.2, { w: 4.4, h: 2.4, d: 3, wall: pick(['#ffd98a', '#f6a9a0', '#8fd0c4', '#fff3dc'], k), band: pick(['#e07a5f', '#2f7f77', '#3f6fe0'], k + 1), roof: '#d9a860', y })
    })
    along(9, 90, (x, k) => palm(l, x, -15 - rnd(k) * 5, 1.9 + rnd(k + 1) * 0.6, rnd(k + 2) - 0.5, WATER - 0.4))
    along(14, 140, (x) => l.add(new THREE.CylinderGeometry(9, 11, 1.4, 9), '#6fb86a', x, WATER, -17.5))
    // canoes
    along(17, 180, (x, k) => {
      const hull = new THREE.CylinderGeometry(0.75, 0.75, 4.6, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI).scale(1, 0.8, 0.8)
      const c = pick(['#e8332a', '#3f6fe0', '#148a4c', '#ffc531'], k)
      l.add(hull, c, x, WATER + 0.55, -4.6 - rnd(k) * 1.5)
      box(0.7, 0.08, 1, '#fffaf0', x - 0.8, WATER + 0.5, -4.6 - rnd(k) * 1.5)
      box(0.7, 0.08, 1, '#fffaf0', x + 0.8, WATER + 0.5, -4.6 - rnd(k) * 1.5)
    })
    // light on the water
    along(1.5, 300, (x, k) => light(0.7 + rnd(k) * 1.6, 0.01, 0.07, '#bdf0ee', x, WATER + 0.02, 1 - rnd(k + 1) * 24))
    floor('#3fb0bf', WATER, { roughness: 0.35 })
    const front = stage.put(new THREE.PlaneGeometry(end + 160, 30).rotateX(-Math.PI / 2), flat('#3fb0bf', { roughness: 0.35 }), end / 2, WATER, 25, false)
    group.add(front)
  } else {
    /* ── a road of kente, through a durbar ── */
    const C = ['#f4b41a', '#148a4c', '#c8102e', '#1b1410']
    for (const [k, p] of plats.entries()) {
      // strips across, a block of weave every few
      for (let x = p.x1, j = k * 13; x < p.x2 - 0.01; x += 0.5, j++) {
        const w = Math.min(0.5, p.x2 - x)
        const bold = Math.floor(j / 4) % 2
        box(w, 0.32, DEEP, bold ? C[j % 2 ? 3 : 0] : C[[0, 1, 0, 2][j % 4]], x + w / 2, p.y - 0.16, MID)
        // the cloth hangs over the edge, checked
        for (let q = 0; q < 5; q++) box(w, 0.42, 0.06, (j + q) % 2 ? C[(Math.floor(j / 4) + q) % 4] : C[0], x + w / 2, p.y - 0.5 - q * 0.42, FRONT + 0.02)
      }
      for (let q = 0; q < 6; q++) box(p.w - 0.1, 2.2, DEEP - 0.12, ['#8a4a24', '#a35c2e'][q % 2], p.x, p.y - 1.4 - q * 2.2, MID)
    }
    // the big umbrellas, turning over the crowd
    const umbrella = (x: number, z: number, q: number, k: number) => {
      const c = pick(['#c8102e', '#148a4c', '#f4b41a', '#3f3fa8', '#a02a7a'], k)
      l.add(new THREE.CylinderGeometry(0.1 * q, 0.1 * q, 7 * q, 6), '#6d4329', x, BASE + 3.5 * q, z)
      l.add(new THREE.ConeGeometry(2.5 * q, 1.1 * q, 10), c, x, BASE + 7.2 * q, z)
      for (let j = 0; j < 14; j++) {
        const a = (j / 14) * Math.PI * 2
        l.add(new THREE.BoxGeometry(0.75 * q, 0.75 * q, 0.06).rotateY(-a + Math.PI / 2), j % 2 ? '#f9dc8a' : c, x + Math.cos(a) * 2.35 * q, BASE + 6.3 * q, z + Math.sin(a) * 2.35 * q)
      }
      l.add(new THREE.IcosahedronGeometry(0.3 * q, 0), '#f4b41a', x, BASE + 7.9 * q, z)
    }
    along(7.6, 1, (x, k) => umbrella(x, -8 - rnd(k) * 2, 1.05 + rnd(k + 1) * 0.35, k))
    along(9, 70, (x, k) => umbrella(x, -16, 1.7 + rnd(k + 1) * 0.5, k))
    // lengths of cloth hung up behind
    along(12, 130, (x, k) => {
      for (let j = 0; j < 8; j++) for (let q = 0; q < 9; q++) box(1, 1.3, 0.1, C[(Math.floor(j / 2) * 3 + Math.floor(q / 2) + (j % 2 && q % 2 ? 1 : 0) + k) % 4], x + j - 4, BASE + 2 + q * 1.3, -23)
    })
    along(12, 130, (x) => box(9.4, 0.3, 0.3, '#6d4329', x - 0.5, BASE + 13.2, -23))
    floor('#c98a42', BASE)
  }

  /* ── under every scene: the drums, and people at the flag ── */
  const goal = plats[plats.length - 1]
  const fans: Fan[] = []
  const stand = goal.x2 + 3
  for (let r = 0; r < 3; r++) {
    const y = goal.y + r * 0.42
    box(12, y + 9, 1, ['#fff0d6', '#ffdfae', '#ffcf8a'][r], X(s.flag) + 0.5, (y - 9) / 2, BACK - 0.6 - r)
    for (let k = 0; k < 15; k++) if ((k * 5 + r * 3) % 9) fans.push({ x: X(s.flag) - 5 + k * 0.78 + (r % 2) * 0.35, y, z: BACK - 0.6 - r, s: 0.66 + rnd(k + r * 20) * 0.1, beat: k * 1.7 + r * 2.2 })
  }
  // (nobody runs on past the flag, but the ground goes on out of sight)
  if (i !== 3) box(10, 0.3, DEEP, ['#5cba62', '#cbbcf2', '#e9b04a', '', '#f4b41a'][i], stand + 2, goal.y - 0.15, MID), box(10, 14, DEEP - 0.1, ['#c88149', '#5b4a9e', '#b34a2a', '', '#8a4a24'][i], stand + 2, goal.y - 7.3, MID)
  const solid = l.mesh(stage)
  group.add(solid)
  if (lit) group.add(glow.mesh(stage, { glow: true, casts: false }))
  if (i === 1 || i === 2) {
    // the moon, or the sun going down: far off, so it keeps up with you
    const m = new THREE.Mesh(stage.keep(new THREE.CircleGeometry(i === 1 ? 3 : 6.5, 40)), stage.keep(new THREE.MeshBasicMaterial({ color: i === 1 ? '#fff3cf' : '#fff0b0', fog: false, toneMapped: false })))
    m.name = 'far'
    group.add(m)
  }
  const crowd = buildCrowd(stage, fans, { into: group })
  const dome = sky(stage, ...look.sky, i + 2)
  group.add(dome)
  return { group, crowd, dome, far: group.getObjectByName('far') ?? null, look }
}
