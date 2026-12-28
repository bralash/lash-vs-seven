import * as THREE from 'three'
import { buildCrowd, type Fan } from '../../../match/board3d/crowd'
import { lumps } from '../../../match/board3d/lumps'
import type { Stage } from '../../../match/board3d/stage'
import { house, palm, sky, tree } from '../../../match/board3d/village'
import { SCENES, type Plat } from '../engine'
import { pekaSign } from '../../../match/board3d/peka'

/*
 * The places a race can be run in, cut from paper: hills, rooftops at night, the savanna at sunset, a village on the
 * lagoon, a road of kente, the desert, a road full of trotros, the treetops, a harbour and the moon. Each one's ground is made from its scene in engine.ts, 20 of its units to one here,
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
  /** what everything behind the running lane fades into, and how far: only the race itself is in full colour */
  haze: [string, number]
  /** spikes, and the flags */
  bad: string
  flag: string
}
export const LOOKS: Look[] = [
  { sky: ['#5fb8e8', '#fdf0d0', '#ffffff'], fog: '#f3ecd0', sun: ['#fff0cf', 3.7, [-7, 14, 11]], up: ['#e6f5ff', '#8fae6a', 1.15], haze: ['#e6f1e4', 0.62], bad: '#e8231f', flag: '#ffc531' },
  { sky: ['#131538', '#4a3f8a', '#2a2a5e'], fog: '#3a3474', sun: ['#b9c4ff', 2.6, [6, 14, 11]], up: ['#8f95e8', '#4a3a78', 1.5], haze: ['#2b2a63', 0.68], bad: '#ff4a3c', flag: '#ffd23f' },
  { sky: ['#f0713c', '#ffd98f', '#ffb27a'], fog: '#f9c081', sun: ['#ffd090', 4, [9, 11, 9]], up: ['#ffe0b8', '#b0562f', 1.15], haze: ['#fbd9a6', 0.64], bad: '#e01a24', flag: '#fffaf0' },
  { sky: ['#38a9dc', '#d9f4f0', '#ffffff'], fog: '#c9ecec', sun: ['#fff6de', 3.8, [-6, 15, 10]], up: ['#e8fbff', '#3f9ab0', 1.15], haze: ['#d9f0ee', 0.6], bad: '#e8231f', flag: '#ffc531' },
  { sky: ['#e8a01f', '#fff0b8', '#fff6d6'], fog: '#fbe09a', sun: ['#fff2cf', 3.7, [-8, 14, 10]], up: ['#fff6da', '#a8702a', 1.15], haze: ['#fbeecb', 0.7], bad: '#e01a24', flag: '#148a4c' },
  { sky: ['#4fa9d8', '#fdeac0', '#fff6e0'], fog: '#f8e3b4', sun: ['#fff0c8', 3.9, [-8, 13, 10]], up: ['#fff4d8', '#c08a48', 1.15], haze: ['#fbe8c0', 0.62], bad: '#e01a24', flag: '#1f8f9c' },
  { sky: ['#8cc4de', '#f4ecdc', '#ffffff'], fog: '#e8e6dc', sun: ['#fff4e0', 3.6, [-6, 15, 11]], up: ['#f2f8ff', '#8f8a80', 1.2], haze: ['#e9eae2', 0.66], bad: '#e8231f', flag: '#ffc531' },
  { sky: ['#8fd0b4', '#eef6d8', '#f8fff0'], fog: '#dcebc8', sun: ['#fff6d0', 3.5, [-7, 15, 10]], up: ['#f0ffe8', '#5a7a48', 1.15], haze: ['#dbecd2', 0.66], bad: '#e8231f', flag: '#ffc531' },
  { sky: ['#5f9fd0', '#f0ece0', '#ffffff'], fog: '#dfe8e8', sun: ['#fff2dc', 3.7, [7, 14, 11]], up: ['#eef6ff', '#5f8298', 1.15], haze: ['#dde9ec', 0.64], bad: '#e8231f', flag: '#ffc531' },
  { sky: ['#0b0e24', '#3f3a68', '#23234a'], fog: '#2c2950', sun: ['#fff6e8', 3.4, [-8, 12, 10]], up: ['#a9a8e0', '#4a4468', 1.1], haze: ['#2c2a52', 0.62], bad: '#ff4a3c', flag: '#ffd23f' },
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
  const near = lumps()
  const back = lumps()
  /** things standing behind the lane go in a piece of their own, faded */
  const l: ReturnType<typeof lumps> = { ...near, add: (geo, color, x = 0, y = 0, z = 0, turn) => (z < -3.2 ? back : near).add(geo, color, x, y, z, turn) }
  const glow = lumps()
  const glowBack = lumps()
  let [lit, litBack] = [false, false]
  /** fades a material once it's lit, so its shadows and bright sides go soft too */
  const faded = <M extends THREE.Material>(m: M): M => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.haze = { value: new THREE.Color(look.haze[0]).convertLinearToSRGB() }
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 haze;')
        .replace('#include <fog_fragment>', `gl_FragColor.rgb = mix(gl_FragColor.rgb, haze, ${look.haze[1].toFixed(3)});\n#include <fog_fragment>`)
    }
    m.customProgramCacheKey = () => `dash-haze-${look.haze[1]}`
    return m
  }
  const box = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, turn?: [number, number, number]) => l.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, turn)
  const light = (w: number, h: number, d: number, color: string, x: number, y: number, z: number) => {
    if (z < -3.2) litBack = true
    else lit = true
    ;(z < -3.2 ? glowBack : glow).add(new THREE.BoxGeometry(w, h, d), color, x, y, z)
  }
  const flat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => stage.keep(new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...extra }))
  const end = X(s.flag) + 26
  /** something every so often, from before the start to past the flag */
  const along = (every: number, seed: number, put: (x: number, k: number) => void) => {
    for (let x = -26, k = seed; x < end; x += every * (0.7 + rnd(k) * 0.6), k++) put(x, k)
  }
  const floor = (color: string, y: number, extra?: THREE.MeshStandardMaterialParameters) => {
    const m = stage.put(new THREE.PlaneGeometry(end + 160, 80).rotateX(-Math.PI / 2), faded(flat(color, extra)), end / 2, y, -30, false)
    group.add(m)
    return m
  }
  const plats = s.plats.map((p) => ({ x1: X(p.x1), x2: X(p.x2), w: X(p.x2 - p.x1), x: X((p.x1 + p.x2) / 2), y: Y(p.y), lift: !!p.bob }))
  /** what goes up and down: each drawn with its top at 0, put where it is as the race goes */
  const lifts: { plat: Plat; group: THREE.Group }[] = []
  /** what goes by under the runners: this many units on, then over again */
  let rolling: { group: THREE.Group; every: number; speed: number } | null = null
  /** the last stretch runs on out of sight */
  const longer = i < 5 ? plats : plats.map((p, k) => (k === plats.length - 1 ? { ...p, x2: p.x2 + 9, w: p.w + 9, x: p.x + 4.5 } : p))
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
    const windows = (x1: number, x2: number, top: number, low: number, z: number, seed: number, size = 1, few = 0.8) => {
      let n = seed * 100
      for (let y = top - 1.1 * size; y > low; y -= 1.5 * size) for (let x = x1 + 0.7 * size; x < x2 - 0.5 * size; x += 1.25 * size) {
        n++
        if (rnd(n) > few) light(0.6 * size, 0.78 * size, 0.06, z < -3 ? '#8a7be8' : pick(['#ffd98a', '#ffc55c'], n), x, y, z)
        else if (z > -3) box(0.6 * size, 0.78 * size, 0.06, '#352f6e', x, y, z)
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
      windows(x - w / 2, x + w / 2, top, -5, -9.94, k, 1.15, 0.86)
    })
    along(7, 90, (x, k) => box(5 + rnd(k) * 3, 26, 3, pick(['#343268', '#2f3064'], k), x, -9 + rnd(k + 1) * 9, -24))
    along(2.6, 400, (x, k) => ((litBack = true), glowBack.add(new THREE.IcosahedronGeometry(0.09 + rnd(k) * 0.1, 0), '#fff8dc', x * 1.4 - 20, 9 + rnd(k + 1) * 24, -46)))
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
    const front = stage.put(new THREE.PlaneGeometry(end + 160, 30).rotateX(-Math.PI / 2), faded(flat('#3fb0bf', { roughness: 0.35 })), end / 2, WATER, 25, false)
    group.add(front)
  } else if (i === 4) {
    /* ── a road of kente, through a durbar ── */
    const C = ['#f4b41a', '#148a4c', '#c8102e', '#1b1410']
    for (const [k, p] of plats.entries()) {
      // strips across, a block of weave every few
      for (let x = p.x1, j = k * 13; x < p.x2 - 0.01; x += 0.5, j++) {
        const w = Math.min(0.5, p.x2 - x)
        // plain gold to run on, a band of colour now and then; the weave's on the edge
        box(w, 0.32, DEEP, j % 9 === 4 ? C[1 + (Math.floor(j / 9) % 2)] : C[0], x + w / 2, p.y - 0.16, MID)
        // the cloth hangs over the edge, checked
        for (let q = 0; q < 2; q++) box(w, 0.42, 0.06, (j + q) % 2 ? C[(Math.floor(j / 4) + q) % 4] : C[0], x + w / 2, p.y - 0.5 - q * 0.42, FRONT + 0.02)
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
    along(11, 1, (x, k) => umbrella(x, -8 - rnd(k) * 2, 1.05 + rnd(k + 1) * 0.35, k))
    along(9, 70, (x, k) => umbrella(x, -16, 1.7 + rnd(k + 1) * 0.5, k))
    floor('#c98a42', BASE)
  } else if (i === 5) {
    /* ── the desert ── */
    for (const [k, p] of longer.entries()) {
      box(p.w, 0.3, DEEP, '#f6cf7a', p.x, p.y - 0.15, MID)
      box(p.w + 0.14, 0.14, DEEP + 0.14, '#e0ac54', p.x, p.y - 0.34, MID)
      let y = p.y - 0.4
      for (let j = 0; j < 6; j++) {
        const h = 0.9 + rnd(k * 8 + j) * 1.5
        box(p.w + 0.1 + j * 0.16, h, DEEP + j * 0.12, ['#d9954a', '#cb843c', '#e2a357', '#bf7633'][(j + k) % 4], p.x, y - h / 2, MID)
        y -= h
      }
      for (let x = p.x1 + 1, j = k * 30; x < p.x2 - 0.8; x += 2.2 + rnd(j) * 3, j++)
        if (rnd(j + 3) > 0.45) l.add(new THREE.IcosahedronGeometry(0.14 + rnd(j) * 0.14, 0), '#c98f4c', x, p.y + 0.06, BACK + 0.25)
        else for (const a of [-0.3, 0.1, 0.4]) l.add(new THREE.ConeGeometry(0.045, 0.5, 3).rotateZ(a), '#a9b25a', x + a * 0.4, p.y + 0.22, BACK + 0.2)
    }
    along(12, 1, (x, k) => l.add(new THREE.SphereGeometry(7 + rnd(k) * 3, 9, 6).scale(1.5, 0.42 + rnd(k + 1) * 0.2, 0.7), pick(['#edb964', '#e2aa55'], k), x, BASE, -14 - rnd(k + 2) * 3))
    along(20, 50, (x, k) => l.add(new THREE.SphereGeometry(13, 9, 6).scale(1.6, 0.5 + rnd(k) * 0.3, 0.6), '#e9b767', x, BASE, -32))
    // an old mud mosque, its towers stuck with beams; camels on their way to it
    along(46, 90, (x) => {
      box(9, 3.4, 4, '#fff3dc', x, BASE + 1.7, -9.5)
      for (let q = 0; q < 6; q++) l.add(new THREE.ConeGeometry(0.62, q === 2 ? 7.4 : 4.8, 6), '#fffaf0', x - 4.5 + q * 1.8, BASE + (q === 2 ? 3.7 : 2.4), -7.4)
      for (let q = 0; q < 4; q++) for (let j = 0; j < 3; j++) box(0.7, 0.12, 0.12, '#5a3418', x - 0.9, BASE + 2.6 + q * 0.9, -7.6 + j * 0.3)
      box(1.1, 1.9, 0.2, '#5a3418', x + 1.8, BASE + 0.95, -7.3)
    })
    along(46, 130, (x) => {
      for (const [dx, q] of [[20, 1.15], [24, 1.05], [27.6, 0.8]]) {
        const at = (w: number, h: number, d: number, px: number, py: number, pz = 0, tip = 0) => box(w * q, h * q, d * q, '#b9793c', x + dx + px * q, BASE + 0.4 + py * q, -9 + pz * q, [0, 0, tip])
        at(2.2, 1, 0.9, 0, 2.3)
        l.add(new THREE.ConeGeometry(0.55 * q, 1 * q, 6), '#a86a30', x + dx, BASE + 0.4 + 3.2 * q, -9)
        at(0.36, 1.8, 0.36, 1.5, 3, 0, -0.4)
        at(0.9, 0.42, 0.42, 2.1, 3.9)
        for (const [lx, lz] of [[-0.85, 0.3], [0.85, 0.3], [-0.85, -0.3], [0.85, -0.3]]) at(0.24, 1.9, 0.24, lx, 0.95, lz)
      }
    })
    along(23, 170, (x, k) => palm(l, x, -8 - rnd(k) * 3, 1.4, rnd(k + 2) - 0.5, BASE))
    floor('#eab862', BASE)
  } else if (i === 6) {
    /* ── a road full of trotros: every platform's a roof ── */
    const ROAD = -2.3
    const paints = ['#f2b705', '#2f7fb8', '#f7f2e6', '#2f9a72', '#e88a2c']
    const says = ['SEA NEVER DRY', 'GOOD FRIENDS', 'STILL ON THE ROAD', 'NO HURRY', 'SMILE']
    const signs = says.map((word) => {
      const { g, t } = stage.sheet(512, 72)
      g.fillStyle = '#1c1512'
      g.font = '800 50px "Bricolage Grotesque", system-ui, sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(word, 256, 38, 500)
      return stage.keep(new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }))
    })
    const peka = stage.keep(new THREE.MeshBasicMaterial({ map: pekaSign(stage, 768, 192), toneMapped: false }))
    const wheel = (x: number, r = 0.62) => {
      for (const z of [FRONT - 0.1, BACK + 0.1]) {
        l.add(new THREE.CylinderGeometry(r, r, 0.4, 12).rotateX(Math.PI / 2), '#26221f', x, ROAD + r, z)
        l.add(new THREE.CylinderGeometry(r * 0.45, r * 0.45, 0.46, 8).rotateX(Math.PI / 2), '#d9d4c8', x, ROAD + r, z)
      }
    }
    for (const [k, p] of longer.entries()) {
      const c = paints[k % paints.length]
      const low = ROAD + 0.55
      const h = p.y - low
      const D = DEEP - 0.1
      if (h > 5) {
        // a lorry, loaded high: sacks and boxes under a net
        box(p.w, 0.5, D, '#3a3530', p.x, low + 0.25, MID)
        box(p.w - 0.1, 0.24, D, '#c9a36a', p.x, p.y - 0.12, MID)
        for (let y = low + 0.5, j = 0; y < p.y - 0.3; j++) {
          const lh = Math.min(1.3, p.y - 0.24 - y)
          for (let x = p.x1 + 0.05, q = 0; x < p.x2 - 0.1; q++) {
            const w = Math.min(1.8 + rnd(k * 20 + j * 7 + q) * 1.4, p.x2 - 0.05 - x)
            box(w - 0.06, lh - 0.05, D - 0.16, pick(['#d8b27a', '#c99a5e', '#e3c492', '#b98a52'], k * 9 + j * 5 + q), x + w / 2, y + lh / 2, MID)
            x += w
          }
          y += lh
        }
      } else {
        box(p.w, 0.2, D + 0.1, '#fffaf0', p.x, p.y - 0.1, MID)
        box(p.w - 0.1, h - 0.2, D, c, p.x, low + (h - 0.2) / 2, MID)
        box(p.w - 0.06, 0.3, D + 0.05, '#fffaf0', p.x, low + h * 0.42, MID)
        for (let x = p.x1 + 0.9; x < p.x2 - 1; x += 1.7) box(1.35, h * 0.32, D + 0.04, '#33475a', x + 0.4, low + h * 0.72, MID)
        box(0.1, h * 0.36, D - 0.5, '#33475a', p.x2 + 0.01, low + h * 0.7, MID)
        // every other one carries the bakery's advert
        const ad = k % 2 === 0
        const sign = new THREE.Mesh(stage.keep(new THREE.PlaneGeometry(...(ad ? ([4.4, 1.1] as const) : ([4.6, 0.65] as const)))), ad ? peka : signs[k % signs.length])
        sign.position.set(Math.min(p.x, p.x1 + 6), low + h * 0.2, FRONT + 0.06)
        group.add(sign)
      }
      box(0.16, 0.3, 0.4, '#fff2b0', p.x2, low + 0.4, FRONT - 0.5)
      for (let x = p.x1 + 1.3; x < p.x2 - 0.6; x += Math.max(3, p.w - 2.7)) wheel(x)
    }
    // the road goes by underneath, so they're all moving
    const dashes = lumps()
    for (let x = -30; x < end + 30; x += 4) {
      dashes.add(new THREE.BoxGeometry(2, 0.02, 0.2), '#fffaf0', x, ROAD + 0.02, 3)
      dashes.add(new THREE.BoxGeometry(2, 0.02, 0.2), '#fffaf0', x, ROAD + 0.02, -3)
    }
    const moving = new THREE.Group()
    moving.add(dashes.mesh(stage, { casts: false }))
    group.add(moving)
    rolling = { group: moving, every: 4, speed: 9 }
    along(8, 1, (x, k) => (rnd(k + 4) > 0.45 ? house(l, x, -10, { wall: pick(['#ffd98a', '#f6b8a2', '#a9d8c8', '#d8c8f0'], k), roof: '#b0a898', y: ROAD, w: 5.4, h: 3.4 + rnd(k) * 1.4 }) : tree(l, x, -8.6, 1.6, '#57a84e', ROAD)))
    along(10, 60, (x, k) => box(6 + rnd(k) * 2, 9 + rnd(k + 1) * 6, 4, pick(['#c9c2d8', '#bfcbd6', '#d8cdb8'], k), x, ROAD + 4, -22))
    along(18, 100, (x) => {
      box(0.16, 9, 0.16, '#6b625a', x, ROAD + 4.5, -5)
      box(2.2, 0.14, 0.14, '#6b625a', x, ROAD + 8.4, -5)
    })
    floor('#77736e', ROAD)
    group.add(stage.put(new THREE.PlaneGeometry(end + 160, 12).rotateX(-Math.PI / 2), flat('#6d6964'), end / 2, ROAD + 0.01, 1, false))
  } else if (i === 7) {
    /* ── up in the treetops: decks round the great trunks ── */
    const FLOOR = -9
    for (const [k, p] of longer.entries()) {
      for (let x = p.x1, j = k * 50; x < p.x2 - 0.02; x += 0.55, j++) {
        const w = Math.min(0.55, p.x2 - x)
        box(w - 0.05, 0.22, DEEP + rnd(j) * 0.14, pick(['#b98350', '#a87343', '#c8935e'], j), x + w / 2, p.y - 0.11, MID)
      }
      for (const z of [BACK + 0.4, FRONT - 0.4]) box(p.w, 0.24, 0.24, '#7a4c2a', p.x, p.y - 0.34, z)
      // rope along the back
      for (let x = p.x1 + 0.1; x <= p.x2; x += Math.max(1.6, (p.w - 0.2) / Math.round(p.w / 2.4))) l.add(new THREE.CylinderGeometry(0.05, 0.06, 1, 5), '#7a4c2a', x, p.y + 0.5, BACK + 0.05)
      box(p.w - 0.1, 0.05, 0.05, '#d8b98a', p.x, p.y + 0.92, BACK + 0.05)
      const n = Math.max(1, Math.round(p.w / 7))
      for (let q = 0; q < n; q++) {
        const x = p.x1 + (p.w * (q + 0.5)) / n
        const h = p.y - 0.3 - FLOOR
        l.add(new THREE.CylinderGeometry(0.85, 1.25, h, 8), '#8a5a38', x, FLOOR + h / 2, MID)
        for (const [dx, tip] of [[-1.1, -0.7], [1.1, 0.7]]) l.add(new THREE.CylinderGeometry(0.14, 0.2, 2.6, 5).rotateZ(-tip), '#7a4c2a', x + dx, p.y - 1.3, MID)
        for (let j = 0; j < 3; j++) l.add(new THREE.IcosahedronGeometry(0.7 + rnd(k * 5 + j + q) * 0.4, 0).scale(1.2, 0.7, 1), pick(['#4f9f52', '#3f8c48', '#66b05c'], k + j + q), x + (j - 1) * 1.2, p.y - 2.6 - rnd(k + j) * 1.6, MID + 0.5)
      }
    }
    const trunk = (x: number, z: number, r: number, c: string) => l.add(new THREE.CylinderGeometry(r, r * 1.35, 76, 8), c, x, FLOOR + 36, z)
    along(9, 1, (x, k) => trunk(x, -9 - rnd(k) * 3, 0.9 + rnd(k + 1) * 0.5, '#8a6a4c'))
    along(6, 60, (x, k) => trunk(x, -20 - rnd(k) * 5, 1.1, '#93866a'))
    along(7, 110, (x, k) => l.add(new THREE.IcosahedronGeometry(3.4 + rnd(k) * 1.6, 1).scale(1.3, 0.6, 0.8), pick(['#5fa85c', '#4f9a55', '#7ab868'], k), x, FLOOR + 2 + rnd(k + 1) * 5, -11))
    along(8, 160, (x, k) => l.add(new THREE.IcosahedronGeometry(4.6 + rnd(k), 1).scale(1.4, 0.55, 0.8), pick(['#6fb268', '#5fa462'], k), x, 15 + rnd(k + 1) * 3, -13))
    floor('#7fae62', FLOOR)
  } else if (i === 8) {
    /* ── the harbour: boxes stacked, and boxes hung ── */
    const WATER = -6
    const paints = ['#2f7fb8', '#2f9a88', '#e6a532', '#6f7fc8', '#5aa05a']
    /** one box, ridged down its side; its top at y */
    const crate = (to: ReturnType<typeof lumps>, x1: number, x2: number, y: number, h: number, c: string) => {
      const dark = new THREE.Color(c).multiplyScalar(0.78).getStyle()
      const w = x2 - x1
      to.add(new THREE.BoxGeometry(w - 0.06, h - 0.05, DEEP - 0.1), c, (x1 + x2) / 2, y - h / 2, MID)
      to.add(new THREE.BoxGeometry(w, 0.14, DEEP), dark, (x1 + x2) / 2, y - 0.07, MID)
      to.add(new THREE.BoxGeometry(w, 0.14, DEEP), dark, (x1 + x2) / 2, y - h + 0.1, MID)
      for (let x = x1 + 0.5; x < x2 - 0.3; x += 0.6) to.add(new THREE.BoxGeometry(0.16, h - 0.36, 0.08), dark, x, y - h / 2, FRONT - 0.03)
    }
    const H = 2.3
    for (const [k, p] of longer.entries()) {
      if (p.lift) {
        const g = new THREE.Group()
        const own = lumps()
        crate(own, -p.w / 2, p.w / 2, 0, H, '#f2b705')
        // hung on ropes from somewhere up above
        for (const sx of [-1, 1]) own.add(new THREE.CylinderGeometry(0.035, 0.035, 30, 4), '#4a4f58', sx * (p.w / 2 - 0.2), 15, BACK + 0.1)
        g.add(own.mesh(stage))
        g.position.x = p.x
        group.add(g)
        lifts.push({ plat: s.plats[k], group: g })
        continue
      }
      for (let y = p.y, j = 0; y > WATER; y -= H, j++) {
        const n = Math.max(1, Math.round(p.w / 7))
        for (let q = 0; q < n; q++) crate(l as ReturnType<typeof lumps>, p.x1 + (p.w * q) / n, p.x1 + (p.w * (q + 1)) / n, y, H, paints[(k * 2 + j * 3 + q) % 5])
      }
    }
    // cranes along the quay, a ship out at sea
    along(24, 1, (x, k) => {
      const c = pick(['#e6a532', '#4f86b8'], k)
      for (const dx of [-2.6, 2.6]) box(0.6, 17, 0.6, c, x + dx, WATER + 8.5, -11)
      box(17, 0.7, 0.7, c, x + 3, WATER + 17, -11)
      box(6, 0.5, 0.5, c, x, WATER + 9, -11)
      box(0.6, 4, 0.6, c, x, WATER + 19, -11)
      box(1.8, 1.4, 1.4, '#fffaf0', x + 1, WATER + 15.8, -10.6)
    })
    along(48, 60, (x) => {
      box(26, 3.4, 5, '#35506e', x, WATER + 1.2, -22)
      box(4, 6, 4, '#fffaf0', x - 9.5, WATER + 5.6, -22)
      for (let q = 0; q < 5; q++) for (let j = 0; j < 1 + ((q * 2) % 3); j++) box(2.9, 1.5, 3, paints[(q + j) % 5], x - 4.4 + q * 3, WATER + 3.7 + j * 1.5, -22)
    })
    along(4, 200, (x, k) => light(1 + rnd(k) * 2, 0.01, 0.1, '#d8f0f4', x, WATER + 0.03, -5 - rnd(k + 1) * 22))
    floor('#5aa3bd', WATER, { roughness: 0.4 })
  } else {
    /* ── the moon ── */
    for (const [k, p] of longer.entries()) {
      box(p.w, 0.3, DEEP, '#e4e0f0', p.x, p.y - 0.15, MID)
      box(p.w + 0.14, 0.2, DEEP + 0.14, '#c3bdd9', p.x, p.y - 0.36, MID)
      // each a rock of its own, narrowing as it goes down
      let y = p.y - 0.44
      for (let j = 0; j < 6; j++) {
        const h = 0.9 + rnd(k * 6 + j) * 0.8
        const u = 1 - j * 0.13
        box(p.w * u, h, DEEP * (1 - j * 0.09), ['#9a92bd', '#8980b0', '#a69ec8'][(j + k) % 3], p.x + (rnd(k + j) - 0.5) * 0.4, y - h / 2, MID)
        y -= h
      }
      for (let x = p.x1 + 1.2, j = k * 20; x < p.x2 - 1; x += 2.6 + rnd(j) * 3, j++) {
        l.add(new THREE.CylinderGeometry(0.42, 0.5, 0.08, 9), '#cfc9e2', x, p.y + 0.03, BACK + 0.55)
        l.add(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 9), '#a69ec8', x, p.y + 0.04, BACK + 0.55)
      }
    }
    along(13, 1, (x, k) => l.add(new THREE.SphereGeometry(6 + rnd(k) * 3, 8, 5).scale(1.4, 0.5 + rnd(k + 1) * 0.3, 0.7), pick(['#a79fc6', '#968db8'], k), x, BASE - 1, -14 - rnd(k) * 3))
    along(17, 40, (x, k) => l.add(new THREE.ConeGeometry(8, 10 + rnd(k) * 7, 6), '#8d85b0', x, BASE + 3, -31))
    along(9, 80, (x, k) => {
      l.add(new THREE.CylinderGeometry(1.7, 2.2, 0.5, 10), '#b9b2d3', x, BASE + 0.2, -6 - rnd(k) * 3)
      l.add(new THREE.CylinderGeometry(1.4, 1.4, 0.54, 10), '#7d74a4', x, BASE + 0.22, -6 - rnd(k) * 3)
    })
    // somebody's been here before
    along(52, 120, (x) => {
      box(3, 2.2, 2.6, '#f0b63a', x, BASE + 2.6, -8)
      l.add(new THREE.CylinderGeometry(0.9, 1.3, 1.6, 8), '#f4f1fa', x, BASE + 4.5, -8)
      for (const a of [-1, 1]) for (const z of [-7, -9]) l.add(new THREE.CylinderGeometry(0.09, 0.09, 3, 5).rotateZ(a * 0.5), '#f4f1fa', x + a * 1.9, BASE + 1.3, z)
      box(0.08, 3.4, 0.08, '#f4f1fa', x + 5, BASE + 1.7, -7)
      box(1.7, 1, 0.06, '#ffd23f', x + 5.9, BASE + 2.9, -7)
    })
    along(2.4, 400, (x, k) => ((litBack = true), glowBack.add(new THREE.IcosahedronGeometry(0.08 + rnd(k) * 0.1, 0), '#ffffff', x * 1.4 - 20, 6 + rnd(k + 1) * 28, -46)))
    floor('#9b93bd', BASE)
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
  if (i < 5 && i !== 3) box(10, 0.3, DEEP, ['#5cba62', '#cbbcf2', '#e9b04a', '', '#f4b41a'][i], stand + 2, goal.y - 0.15, MID), box(10, 14, DEEP - 0.1, ['#c88149', '#5b4a9e', '#b34a2a', '', '#8a4a24'][i], stand + 2, goal.y - 7.3, MID)
  group.add(near.mesh(stage))
  const behind = back.mesh(stage, { casts: false })
  faded(behind.material as THREE.Material)
  group.add(behind)
  if (lit) {
    group.add(glow.mesh(stage, { glow: true, casts: false }))
  }
  if (litBack) {
    const lights = glowBack.mesh(stage, { glow: true, casts: false })
    faded(lights.material as THREE.Material)
    group.add(lights)
  }
  if (i === 1 || i === 2 || i === 9) {
    // the moon, or the sun going down, or home: far off, so it keeps up with you
    const m = new THREE.Mesh(stage.keep(new THREE.CircleGeometry(i === 1 ? 3 : 6.5, 40)), stage.keep(new THREE.MeshBasicMaterial({ color: i === 1 ? '#fff3cf' : i === 2 ? '#fff0b0' : '#5fa8e8', fog: false, toneMapped: false })))
    m.name = 'far'
    if (i === 9)
      for (const [x, y, r] of [[-1.6, 1.4, 2.2], [1.8, -1, 2.6], [-1.4, -3.2, 1.5], [2.8, 3.2, 1.3]]) {
        const land = new THREE.Mesh(stage.keep(new THREE.CircleGeometry(r, 7)), stage.keep(new THREE.MeshBasicMaterial({ color: '#7fc98a', fog: false, toneMapped: false })))
        land.position.set(x, y, 0.1)
        m.add(land)
      }
    group.add(m)
  }
  const crowd = buildCrowd(stage, fans, { into: group })
  const dome = sky(stage, ...look.sky, i + 2)
  group.add(dome)
  return { group, crowd, dome, lifts, rolling: rolling as { group: THREE.Group; every: number; speed: number } | null, far: group.getObjectByName('far') ?? null, look }
}
