import * as THREE from 'three'
import { buildCrowd, type Fan } from '../../../match/board3d/crowd'
import { lumps } from '../../../match/board3d/lumps'
import type { Stage } from '../../../match/board3d/stage'
import { DEPTH, LENGTH, MOUTH } from '../physics'
import { paintPeka } from '../../../match/board3d/peka'

/*
 * A little ground on match day: mown grass, a net at each end, boards round the touchline and stands full of
 * folded-paper people, one half in orange, the other in blue.
 */

/** scene units to a pitch width */
export const S = 6
export const X = (x: number) => (x - 0.5) * S
export const Z = (y: number) => (y - LENGTH / 2) * S
export const ORANGE = '#fb4707'
export const BLUE = '#1c49f5'
const HALF = (LENGTH * S) / 2
const SKY = '#7fc7a4'
export { SKY }

export function buildStadium(stage: Stage, world: THREE.Group) {
  const { keep, sheet, scene } = stage
  const mat = (color: string, roughness = 0.8, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, casts = true) => {
    const o = stage.put(geo, m, x, y, z, casts)
    world.add(o)
    return o
  }

  const sun = stage.addSun('#fff0d2', 3.5, [-8, 17, 6], 0.52, 0.8)
  sun.shadow.camera.far = 34
  scene.add(new THREE.HemisphereLight('#dff2ff', '#4f8a58', 0.95))

  /* ── the grass: stripes, blades, bald patches in the goalmouths, chalk lines ── */
  const [W, H] = [840, 1302]
  const grass = sheet(W, H)
  {
    const { g } = grass
    const stripes = 12
    for (let k = 0; k < stripes; k++) {
      g.fillStyle = k % 2 ? '#23873c' : '#32a04c'
      g.fillRect(0, (k * H) / stripes, W, H / stripes + 1)
    }
    for (let k = 0; k < 9000; k++) {
      g.fillStyle = k % 2 ? 'rgba(220,255,150,.13)' : 'rgba(6,60,30,.13)'
      g.fillRect(Math.random() * W, Math.random() * H, 1.4, 4 + Math.random() * 7)
    }
    const worn = (x: number, y: number, rx: number, ry: number, a: number) => {
      for (let k = 0; k < 260; k++) {
        const t = Math.random() * 6.283
        const r = Math.sqrt(Math.random())
        g.fillStyle = `rgba(${k % 3 ? '196,150,92' : '150,170,80'},${a * (1 - r * 0.8)})`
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
    g.strokeStyle = g.fillStyle = 'rgba(255,255,248,.94)'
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
  const box = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, turn?: [number, number, number]) => l.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, turn)
  // the ground under it all, the grass round the lines and a running track
  box(60, 0.1, 60, '#5cab74', 0, -0.4, 0)
  box(S + 2.7, 0.2, HALF * 2 + 3.1, '#cf6a43', 0, -0.13, 0)
  box(S + 1, 0.2, HALF * 2 + 1.7, '#23863c', 0, -0.12, 0)

  /* the stands: three steps on each side, each half in its own colour */
  const fans: Fan[] = []
  const ROWS = 3
  const sx = S / 2 + 1.35
  const sz = HALF + 1.55
  for (let r = 0; r < ROWS; r++) {
    const y = 0.3 + r * 0.46
    for (const s of [-1, 1]) {
      // the long sides
      for (const half of [-1, 1]) box(0.72, y + 0.4, HALF + 0.3, half > 0 ? ['#ffb48f', '#ff9a6b', '#ff8a55'][r] : ['#a9bdff', '#8aa4ff', '#7390fb'][r], s * (sx + r * 0.72 + 0.36), y / 2 - 0.2, half * (HALF + 0.3) * 0.5)
      const n = 21
      for (let k = 0; k < n; k++) {
        const z = (k - (n - 1) / 2) * 0.47 + (r % 2) * 0.2
        if ((k * 7 + r * 5 + (s > 0 ? 3 : 0)) % 11 === 0) continue // an empty seat here and there
        fans.push({ x: s * (sx + r * 0.72 + 0.4), y, z, s: 0.44 + ((k * 31 + r * 17) % 5) * 0.018, turn: (-s * Math.PI) / 2, beat: k * 0.9 + r * 2.1 + s, side: z > 0 ? 0 : 1 })
      }
      // behind the goals
      box(S + 1.2, y + 0.4, 0.72, s > 0 ? ['#ffb48f', '#ff9a6b', '#ff8a55'][r] : ['#a9bdff', '#8aa4ff', '#7390fb'][r], 0, y / 2 - 0.2, s * (sz + r * 0.72 + 0.36))
      const m = 14
      for (let k = 0; k < m; k++) {
        if ((k * 5 + r * 3) % 13 === 1) continue
        fans.push({ x: (k - (m - 1) / 2) * 0.48 + (r % 2) * 0.2, y, z: s * (sz + r * 0.72 + 0.4), s: 0.44 + ((k * 13 + r * 7) % 5) * 0.018, turn: s > 0 ? Math.PI : 0, beat: k * 1.3 + r * 2.7 + s, side: s > 0 ? 0 : 1 })
      }
    }
  }
  // corner blocks close the bowl, with a floodlight standing on each
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const c = b > 0 ? '#ff9a6b' : '#8aa4ff'
    box(2.2, 1.1, 2.2, c, a * (sx + 1.1), 0.1, b * (sz + 1.1))
    l.add(new THREE.CylinderGeometry(0.09, 0.13, 3.4, 7), '#fffaf0', a * (sx + 1.1), 2.2, b * (sz + 1.1))
    box(1.1, 0.62, 0.14, '#e8e2d2', a * (sx + 1.1), 4, b * (sz + 1.1), [b * 0.5, a * b * 0.75, 0])
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      const q = new THREE.Vector3((i - 1) * 0.33, (j - 0.5) * 0.28, -b * 0.1).applyEuler(new THREE.Euler(b * 0.5, a * b * 0.75, 0))
      l.add(new THREE.IcosahedronGeometry(0.1, 0), '#fff3b8', a * (sx + 1.1) + q.x, 4 + q.y, b * (sz + 1.1) + q.z)
    }
    // the corner flag
    l.add(new THREE.CylinderGeometry(0.025, 0.025, 0.8, 5), '#fffaf0', a * (S / 2), 0.4, b * HALF)
    const flag = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.42, 0.13), new THREE.Vector2(0, 0.28)])
    l.add(new THREE.ShapeGeometry(flag), b > 0 ? ORANGE : BLUE, a * (S / 2), 0.52, b * HALF, [0, 0.5, 0])
  }
  const stands = l.mesh(stage)
  world.add(stands)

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
        g.fillStyle = '#fff6e6'
        g.fillRect(k * 256, 0, 256, 64)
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
