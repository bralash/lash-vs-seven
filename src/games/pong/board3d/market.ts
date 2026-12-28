import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { buildCrowd, type Fan } from '../../../match/board3d/crowd'
import type { Stage } from '../../../match/board3d/stage'
import { FLOOR } from './court'
import { PEKA_BOARD, paintPeka, pekaSign } from '../../../match/board3d/peka'

/*
 * Where it's played: a night market. Stalls lit from inside, bulbs strung across, and a crowd of folded-paper
 * people round the court who get up when a rally goes long.
 */

export const NIGHT = '#1d1540'
export type Mood = 'calm' | 'lively' | 'wild'

export function buildMarket(stage: Stage) {
  const { keep, put, sheet, scene } = stage
  const mat = (color: string, roughness = 0.75, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))
  const glowing = (extra: THREE.MeshBasicMaterialParameters) => keep(new THREE.MeshBasicMaterial({ toneMapped: false, fog: false, ...extra }))

  /* ── the light: one big lamp over the table, a cool sky and a warm glow from the stalls ── */
  const sun = stage.addSun('#ffe2b0', 3.4, [-2.6, 13, 5], 0.44, 1)
  sun.target.position.set(0, FLOOR, -0.4)
  scene.add(new THREE.HemisphereLight('#8d84e8', '#6a3560', 0.85))
  const warm = new THREE.DirectionalLight('#ffab57', 0.9)
  warm.position.set(1, 3, -8)
  scene.add(warm)

  /* ── the ground: paving, with the court marked out in chalk ── */
  const pave = sheet(512)
  {
    const { g, t } = pave
    g.fillStyle = '#4d3c86'
    g.fillRect(0, 0, 512, 512)
    for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) {
      const l = 40 + ((x * 7 + y * 13) % 5) * 1.6
      g.fillStyle = `hsl(256 38% ${l - 4}%)`
      g.fillRect(x * 128 + (y % 2) * 64 + 2, y * 64 + 2, 124, 60)
    }
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(9, 9)
  }
  put(new THREE.PlaneGeometry(44, 44).rotateX(-Math.PI / 2), mat('#ffffff', 0.9, { map: pave.t }), 0, FLOOR, -3, false)

  /* everything that only stands there is one piece, so a phone draws it in one go */
  const lumps: { matte: THREE.BufferGeometry[]; lit: THREE.BufferGeometry[] } = { matte: [], lit: [] }
  const lump = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, turn = 0, into: 'matte' | 'lit' = 'matte') => {
    const g = geo.index ? geo.toNonIndexed() : geo
    g.rotateX(turn).translate(x, y, z)
    g.deleteAttribute('uv')
    const c = new THREE.Color(color)
    const n = g.attributes.position.count
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3))
    lumps[into].push(g)
  }
  const glows: number[][] = [[], []]

  /* ── the stalls ── */
  const POLE = '#4c2f63'
  const blob = sheet(64)
  {
    const r = blob.g.createRadialGradient(32, 32, 0, 32, 32, 32)
    r.addColorStop(0, 'rgba(255,190,90,.75)')
    r.addColorStop(1, 'rgba(255,150,60,0)')
    blob.g.fillStyle = r
    blob.g.fillRect(0, 0, 64, 64)
  }
  const glow = (x: number, y: number, z: number, size: number) => {
    glows[size > 1 ? 1 : 0].push(x, y, z)
  }
  const inside = sheet(16, 128)
  {
    const l = inside.g.createLinearGradient(0, 0, 0, 128)
    l.addColorStop(0, '#ffd98a')
    l.addColorStop(0.6, '#f39a45')
    l.addColorStop(1, '#a8492f')
    inside.g.fillStyle = l
    inside.g.fillRect(0, 0, 16, 128)
  }
  const insideM = glowing({ map: inside.t })
  const Z = -8.6
  const stall = (x: number, name: string, stripe: string, counter: string, goods: 'pots' | 'fruit' | 'cups' | 'bread') => {
    put(new THREE.PlaneGeometry(3.3, 2.7), insideM, x, FLOOR + 1.9, Z - 0.7, false)
    lump(new RoundedBoxGeometry(3.4, 1.15, 0.8, 2, 0.05), counter, x, FLOOR + 0.575, Z + 0.1)
    lump(new RoundedBoxGeometry(3.6, 0.1, 1, 2, 0.04), '#f3d9a8', x, FLOOR + 1.2, Z + 0.1)
    for (const s of [-1, 1]) lump(new THREE.BoxGeometry(0.13, 3.7, 0.13), POLE, x + s * 1.75, FLOOR + 1.85, Z + 0.5)
    // a folded awning, stripe by stripe, each ending in a point
    const n = 9
    const w = 3.8 / n
    const tri = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, -0.3)])
    for (let k = 0; k < n; k++) {
      const c = k % 2 ? '#fff3dc' : stripe
      const cx = x + (k - (n - 1) / 2) * w
      lump(new THREE.BoxGeometry(w, 0.04, 1.5), c, cx, FLOOR + 3.15, Z + 0.62, 0.5)
      lump(new THREE.ShapeGeometry(tri), c, cx, FLOOR + 2.8, Z + 1.29)
    }
    const sign = sheet(512, 128)
    const { g } = sign
    const peka = name === 'PEKA'
    g.fillStyle = peka ? PEKA_BOARD : '#1c1512'
    g.fillRect(0, 0, 512, 128)
    if (peka) paintPeka(stage, sign, 0, 0, 512, 128)
    else {
      g.fillStyle = '#ffd35c'
      g.font = '800 84px "Bricolage Grotesque", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(name, 256, 68, 470)
    }
    lump(new THREE.BoxGeometry(3.1, 0.78, 0.1), '#1c1512', x, FLOOR + 3.95, Z + 0.3)
    put(new THREE.PlaneGeometry(3, 0.72), glowing({ map: sign.t }), x, FLOOR + 3.95, Z + 0.36, false)
    for (const s of [-0.9, 0.9]) {
      lump(new THREE.SphereGeometry(0.1, 12, 10), '#fff0bd', x + s, FLOOR + 2.55, Z + 0.4, 0, 'lit')
      glow(x + s, FLOOR + 2.5, Z + 0.5, 2)
    }
    if (goods === 'pots') for (const [k, c] of ['#c9ced6', '#e8583e', '#c9ced6'].entries()) {
      lump(new THREE.CylinderGeometry(0.34, 0.27, 0.4, 20), c, x + (k - 1) * 0.95, FLOOR + 1.45, Z + 0.1)
      lump(new THREE.SphereGeometry(0.29, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1), ['#5b2b1c', '#fff3dc', '#d9852f'][k], x + (k - 1) * 0.95, FLOOR + 1.62, Z + 0.1)
    }
    else if (goods === 'bread') for (let k = 0; k < 7; k++) lump(new THREE.CapsuleGeometry(0.19, 0.3, 4, 10).rotateZ(Math.PI / 2), ['#d98a3d', '#c9732b', '#e6a65a'][k % 3], x - 1.2 + (k % 4) * 0.8 + (k > 3 ? 0.4 : 0), FLOOR + (k > 3 ? 1.66 : 1.42), Z + 0.1)
    else for (let k = 0; k < 15; k++) {
      const c = goods === 'fruit' ? ['#ff9d2e', '#ffd23f', '#e8453c', '#7ac74f'][k % 4] : ['#fff3dc', '#e8453c', '#ffd23f'][k % 3]
      const geo = goods === 'fruit' ? new THREE.IcosahedronGeometry(0.17, 1) : new THREE.CylinderGeometry(0.12, 0.09, 0.28, 10)
      lump(geo, c, x - 1.35 + (k % 8) * 0.38 + (k > 7 ? 0.19 : 0), FLOOR + (goods === 'fruit' && k > 7 ? 1.62 : 1.38), Z + 0.15 + (goods === 'cups' && k > 7 ? 0.22 : 0))
    }
  }
  stall(0, 'PEKA', '#a3201c', '#d9632e', 'bread')
  stall(-4.5, 'WAAKYE', '#e2473c', '#2f7f8f', 'pots')
  stall(4.5, 'KELEWELE', '#1f9d74', '#c23b63', 'pots')
  stall(-9.2, 'SOBOLO', '#b8327a', '#e09a2c', 'cups')
  stall(9.2, 'FRUIT', '#3f6fe0', '#3b7a52', 'fruit')

  /* ── bulbs strung across the court ── */
  const COLOURS = ['#fff0bd', '#ffc95a', '#ff9d7a', '#bfe8ff']
  for (const [z, y, long] of [[-5.9, 3.1, 7], [-9.9, 4.3, 9]] as const) for (let k = -2; k < 2; k++) {
    const a = new THREE.Vector3(k * long, y, z)
    const b = new THREE.Vector3((k + 1) * long, y, z)
    const mid = a.clone().lerp(b, 0.5).setY(y - 1)
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b)
    lump(new THREE.TubeGeometry(curve, 24, 0.018, 5), '#0f0a22', 0, 0, 0)
    for (let i = 0; i < 9; i++) {
      const p = curve.getPoint((i + 0.5) / 9)
      lump(new THREE.SphereGeometry(0.085, 10, 8), COLOURS[(i + k + 8) % 4], p.x, p.y - 0.12, p.z, 0, 'lit')
      glow(p.x, p.y - 0.12, p.z + 0.05, 0.75)
    }
  }

  /* ── the crowd: folded cones with round heads, behind a rope ── */
  const people: Fan[] = []
  for (let row = 0; row < 2; row++) for (let k = -10; k <= 10; k++) people.push({ x: k * 0.98 + (row ? 0.49 : 0), y: FLOOR, z: -6.1 - row * 0.75, s: 0.92 + ((k * 37 + row * 11) % 7) * 0.03, beat: (k * 1.7 + row * 2.3) % 6.28 })
  // down both sides too, seen on a wide screen
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) people.push({ x: s * (7.6 + (k % 2) * 0.7), y: FLOOR, z: -5 + k * 1.15, s: 0.95 + (k % 3) * 0.04, turn: -s * 1.3, beat: k * 2.1 })
  const crowd = buildCrowd(stage, people)
  lump(new THREE.CylinderGeometry(0.035, 0.035, 26, 6).rotateZ(Math.PI / 2), '#ffc531', 0, FLOOR + 0.95, -5.4)
  for (let k = -4; k <= 4; k++) lump(new THREE.CylinderGeometry(0.06, 0.09, 1.05, 8), '#e8453c', k * 2.9 + 1.45, FLOOR + 0.52, -5.4)

  // the bakery's banners on the rope, where the scores don't cover them
  const banner = mat('#ffffff', 0.8, { map: pekaSign(stage, 768, 192) })
  for (const x of [-2.9, 2.9]) put(new THREE.PlaneGeometry(2.5, 0.63), banner, x, FLOOR + 0.62, -5.35, false)

  put(mergeGeometries(lumps.matte), mat('#ffffff', 0.75, { vertexColors: true, side: THREE.DoubleSide }), 0, 0, 0, false)
  put(mergeGeometries(lumps.lit), glowing({ vertexColors: true }), 0, 0, 0, false).receiveShadow = false
  glows.forEach((at, i) => {
    const geo = keep(new THREE.BufferGeometry())
    geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
    scene.add(new THREE.Points(geo, keep(new THREE.PointsMaterial({ map: blob.t, size: i ? 2 : 0.8, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false }))))
  })

  return {
    mood: (m: Mood) => crowd.mood(m === 'wild' ? 1 : m === 'lively' ? 0.35 : 0),
    step: crowd.step,
  }
}
