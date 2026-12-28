import * as THREE from 'three'
import { buildCrowd, type Fan } from '../../../match/board3d/crowd'
import { lumps } from '../../../match/board3d/lumps'
import type { Stage } from '../../../match/board3d/stage'
import { house, kiosk, palm, sky, tank, tree } from '../../../match/board3d/village'
import { pekaSign } from '../../../match/board3d/peka'

/*
 * The neighbourhood park, late in the afternoon: red earth, chalk lines, one goal with a net somebody mended, and
 * everyone out to watch. In metres, give or take: the ball's spot is nearer the goal than a real one, so both ends
 * of a kick fit on a phone.
 */

export const GOAL_W = 3.66
export const GOAL_H = 2.44
export const SPOT = 8.6
export const BALL = 0.19
const DEEP = 1.7

export function buildPark(stage: Stage) {
  const { keep, put, sheet, scene } = stage
  const mat = (color: string, roughness = 0.85, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))
  sky(stage, '#4aa8dc', '#ffe0ac', '#fff6e4', 3)

  const sun = stage.addSun('#ffd9a0', 4.2, [-13, 15, 7], 0.75, 0.8)
  sun.target.position.set(0, 0, 4.5)
  scene.add(new THREE.HemisphereLight('#cfe8ff', '#b8653a', 1.05))

  /* ── the ground: swept red earth with chalk on it (x −16…16, z −9…23) ── */
  const N = 1536
  const earth = sheet(N)
  {
    const { g } = earth
    const m = N / 32
    const X = (x: number) => (x + 16) * m
    const Z = (z: number) => (z + 9) * m
    g.fillStyle = '#c4683c'
    g.fillRect(0, 0, N, N)
    for (let k = 0; k < 300; k++) {
      const r = 30 + Math.random() * 150
      const c = g.createRadialGradient(0, 0, 0, 0, 0, r)
      const tone = k % 3 ? '222,140,86' : '150,72,40'
      c.addColorStop(0, `rgba(${tone},.16)`)
      c.addColorStop(1, `rgba(${tone},0)`)
      g.save()
      g.translate(Math.random() * N, Math.random() * N)
      g.fillStyle = c
      g.fillRect(-r, -r, r * 2, r * 2)
      g.restore()
    }
    for (let k = 0; k < 7000; k++) {
      g.fillStyle = k % 2 ? 'rgba(255,205,150,.28)' : 'rgba(90,34,18,.24)'
      const s = 1 + Math.random() * 2.4
      g.fillRect(Math.random() * N, Math.random() * N, s, s)
    }
    // grass where nobody runs
    for (let k = 0; k < 5200; k++) {
      const x = Math.random() * 32 - 16
      const z = Math.random() * 32 - 9
      const out = Math.max(Math.abs(x) - 9.5, -2 - z, z - 14)
      if (out < Math.random() * 5 - 1) continue
      g.strokeStyle = ['#5f9a45', '#7cb350', '#4b8240'][k % 3]
      g.lineWidth = 2.5
      g.beginPath()
      g.moveTo(X(x), Z(z))
      g.lineTo(X(x) + Math.random() * 8 - 4, Z(z) - 6 - Math.random() * 9)
      g.stroke()
    }
    // the chalk, laid down by hand
    const chalk = (draw: () => void) => {
      for (const [w, a] of [[8, 0.5], [5, 0.75]]) {
        g.strokeStyle = `rgba(255,250,238,${a})`
        g.lineWidth = w
        g.beginPath()
        draw()
        g.stroke()
      }
    }
    chalk(() => (g.moveTo(X(-13), Z(0)), g.lineTo(X(13), Z(0))))
    chalk(() => (g.moveTo(X(-6.4), Z(0)), g.lineTo(X(-6.4), Z(4)), g.lineTo(X(6.4), Z(4)), g.lineTo(X(6.4), Z(0))))
    chalk(() => (g.moveTo(X(-11), Z(0)), g.lineTo(X(-11), Z(12.4)), g.lineTo(X(11), Z(12.4)), g.lineTo(X(11), Z(0))))
    chalk(() => g.arc(X(0), Z(SPOT), 6 * m, 0.69, Math.PI - 0.69))
    g.fillStyle = '#fffaf0'
    g.beginPath()
    g.arc(X(0), Z(SPOT), 9, 0, 7)
    g.fill()
  }
  put(new THREE.PlaneGeometry(32, 32).rotateX(-Math.PI / 2), mat('#ffffff', 1, { map: earth.t }), 0, 0, 7, false)
  put(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), mat('#8aa552', 1), 0, -0.03, 7, false)

  /* ── the goal ── */
  const white = mat('#fffdf6', 0.4)
  const bar = (r: number, a: [number, number, number], b: [number, number, number]) => {
    const v = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
    const m = put(new THREE.CylinderGeometry(r, r, v.length() + r, 12), white, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())
  }
  for (const x of [-GOAL_W, GOAL_W]) {
    bar(0.08, [x, 0, 0], [x, GOAL_H, 0])
    bar(0.035, [x, GOAL_H, 0], [x, GOAL_H * 0.8, -DEEP])
    bar(0.035, [x, GOAL_H * 0.8, -DEEP], [x, 0, -DEEP])
  }
  bar(0.08, [-GOAL_W, GOAL_H, 0], [GOAL_W, GOAL_H, 0])
  bar(0.035, [-GOAL_W, GOAL_H * 0.8, -DEEP], [GOAL_W, GOAL_H * 0.8, -DEEP])
  // the net gives where the ball goes in
  const cell = sheet(64)
  cell.g.strokeStyle = '#ffffff'
  cell.g.lineWidth = 5
  cell.g.strokeRect(0, 0, 64, 64)
  cell.t.wrapS = cell.t.wrapT = THREE.RepeatWrapping
  const netM = keep(new THREE.MeshBasicMaterial({ map: cell.t, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false }))
  const [NX, NY] = [28, 14]
  const back = put(new THREE.PlaneGeometry(GOAL_W * 2, 1, NX, NY), netM, 0, 0, 0, false)
  const uv = back.geometry.attributes.uv as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 30, uv.getY(i) * 15)
  back.frustumCulled = false
  const still = new Float32Array((NX + 1) * (NY + 1) * 3)
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    // from the bar, back over the top, then down to the ground
    const v = j / NY
    const top = v < 0.4 ? v / 0.4 : 1
    const down = v < 0.4 ? 0 : (v - 0.4) / 0.6
    const k = (j * (NX + 1) + i) * 3
    const sag = Math.sin(top * Math.PI) * 0.14 + Math.sin(down * Math.PI) * 0.05
    still[k] = (i / NX - 0.5) * GOAL_W * 2
    still[k + 1] = GOAL_H - top * GOAL_H * 0.2 - down * GOAL_H * 0.8 - sag * (1 - down)
    still[k + 2] = -top * DEEP - Math.sin(down * Math.PI) * 0.12
  }
  const pos = back.geometry.attributes.position as THREE.BufferAttribute
  pos.array.set(still)
  for (const x of [-1, 1]) {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute([x * GOAL_W, GOAL_H, 0, x * GOAL_W, GOAL_H * 0.8, -DEEP, x * GOAL_W, 0, -DEEP, x * GOAL_W, 0, 0], 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 10, 7, 8, 7, 0, 0, 0], 2))
    geo.setIndex([0, 1, 2, 0, 2, 3])
    put(geo, netM, 0, 0, 0, false)
  }

  /* ── the far side, behind whoever's shooting ── */
  const far = lumps()
  house(far, -9.5, 27, { w: 7, wall: '#f6b8a2', band: '#a63d3d', door: '#2f6f8f', turn: Math.PI })
  house(far, 1.2, 29, { w: 8, h: 3, wall: '#8fd0c4', band: '#2f7f77', roof: '#c97b4a', door: '#7a3d1f', turn: Math.PI })
  house(far, 12, 27, { w: 6.4, wall: '#ffd98a', band: '#c46a2d', door: '#356b3c', turn: Math.PI })
  house(far, 22, 25, { w: 7, wall: '#c3b6f0', band: '#5e4fa8', turn: Math.PI + 0.5 })
  house(far, -20.5, 24, { w: 7, wall: '#a9d8f2', band: '#2f6f9f', turn: Math.PI - 0.5 })
  kiosk(far, -4.6, 23.5, '#e8332a', Math.PI)
  kiosk(far, 7, 23.3, '#ffc531', Math.PI)
  tank(far, 6.8, 30)
  for (const [x, z, s, c] of [[-14.6, 22, 1.5, '#3f9a56'], [-1.4, 25, 1.25, '#57a84e'], [15.4, 21.5, 1.6, '#3f9a56'], [-25, 19, 1.7, '#4d9f4a'], [27, 18, 1.7, '#57a84e']] as const) tree(far, x, z, s, c)
  palm(far, 9.6, 26, 1.35, 0.7)
  palm(far, -13, 29, 1.6, -0.6)
  scene.add(far.mesh(stage))

  /* ── behind the goal ── */
  const near = lumps()
  house(near, -8.4, -16, { w: 8, h: 3, wall: '#ffd98a', band: '#c46a2d' })
  house(near, 2.6, -18, { w: 9, h: 3.2, wall: '#f6b8a2', band: '#a63d3d', roof: '#c97b4a', door: '#356b3c' })
  house(near, 13.5, -15.5, { w: 7, wall: '#8fd0c4', band: '#2f7f77' })
  tank(near, -2.6, -16.4)
  kiosk(near, 8.4, -10.6, '#3f6fe0')
  for (const [x, z, s, c] of [[-12.5, -9.5, 1.5, '#57a84e'], [-3.8, -13.2, 1.3, '#3f9a56'], [12.8, -9, 1.35, '#4d9f4a'], [20, -12, 1.8, '#3f9a56'], [-20, -13, 1.9, '#4d9f4a']] as const) tree(near, x, z, s, c)
  palm(near, 5.8, -13.6, 1.5, -0.7)
  const behind = new THREE.Group()
  behind.add(near.mesh(stage))
  scene.add(behind)

  /* ── ropes, and everyone who came ── */
  const rope = (l: ReturnType<typeof lumps>, x0: number, x1: number, z: number) => {
    l.add(new THREE.CylinderGeometry(0.03, 0.03, x1 - x0, 5).rotateZ(Math.PI / 2), '#fff3dc', (x0 + x1) / 2, 0.86, z)
    for (let x = x0; x <= x1 + 0.1; x += 2.2) l.add(new THREE.CylinderGeometry(0.05, 0.07, 1, 6), x % 4 ? '#e8332a' : '#fff3dc', x, 0.5, z)
  }
  const r1 = lumps()
  rope(r1, -11, 11, 18.7)
  scene.add(r1.mesh(stage))
  const r2 = lumps()
  rope(r2, -11, 11, -3.9)
  behind.add(r2.mesh(stage))
  // the bakery's banners, tied along both ropes
  const cloth = mat('#ffffff', 0.8, { map: pekaSign(stage, 768, 192) })
  for (const x of [-6.4, -2.3, 2.3, 6.4]) {
    const m = put(new THREE.PlaneGeometry(3.4, 0.85), cloth, x, 0.5, -3.8, false)
    behind.add(m)
    put(new THREE.PlaneGeometry(3.4, 0.85), cloth, x, 0.5, 18.6, false).rotation.y = Math.PI
  }
  const fans: Fan[] = []
  for (let row = 0; row < 3; row++) for (let k = -13; k <= 13; k++) if ((k * 5 + row * 3 + 60) % 12) fans.push({ x: k * 0.86 + (row % 2) * 0.43, y: 0, z: 19.4 + row * 0.8, s: 0.86 + ((k * 37 + row * 11 + 700) % 7) * 0.035, turn: Math.PI, beat: k * 1.7 + row * 2.3 })
  for (const s of [-1, 1]) for (let k = 0; k < 15; k++) fans.push({ x: s * (12.4 + (k % 2) * 0.7), y: 0, z: 0.5 + k * 1.18, s: 0.9 + (k % 3) * 0.05, turn: (-s * Math.PI) / 2, beat: k * 2.1 + s })
  const crowd = buildCrowd(stage, fans)
  const rear: Fan[] = []
  for (let row = 0; row < 3; row++) for (let k = -12; k <= 12; k++) if ((k * 7 + row * 5 + 80) % 11) rear.push({ x: k * 0.86 + (row % 2) * 0.43, y: 0, z: -4.6 - row * 0.8, s: 0.84 + ((k * 31 + row * 13 + 700) % 7) * 0.035, beat: k * 1.3 + row * 2.9 })
  const backers = buildCrowd(stage, rear, { into: behind })

  let hit: { x: number; y: number; at: number; hard: number } | null = null
  return {
    /** what's behind the goal is out of the way when you're looking from there */
    fromBehind(on: boolean) {
      behind.visible = !on
      netM.opacity = on ? 0.3 : 0.72
    },
    mood(n: number) {
      crowd.mood(n)
      backers.mood(n)
    },
    /** the ball meets the net here */
    net(x: number, y: number, hard: number, now: number) {
      hit = { x, y, hard, at: now }
    },
    step(now: number) {
      crowd.step(now)
      if (behind.visible) backers.step(now)
      if (!hit) return
      const t = (now - hit.at) / 1000
      const on = t < 1.6
      // out at once, then swinging back
      const e = on ? hit.hard * (t < 0.09 ? t / 0.09 : Math.exp(-(t - 0.09) * 2.6) * Math.cos((t - 0.09) * 9)) : 0
      for (let k = 0; k < still.length; k += 3) {
        const v = Math.floor(k / 3 / (NX + 1)) / NY
        const d = (still[k] - hit.x) ** 2 + ((still[k + 1] - hit.y) * 1.2) ** 2
        const give = e * Math.exp(-d / 1.5) * Math.sin(Math.min(1, v * 1.15) * Math.PI) ** 0.5
        pos.array[k + 1] = still[k + 1] + (v < 0.4 ? give * 0.5 : 0)
        pos.array[k + 2] = still[k + 2] - give
      }
      pos.needsUpdate = true
      if (!on) hit = null
    },
  }
}
