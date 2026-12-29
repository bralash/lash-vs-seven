import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { BAR, CUP, gustAt, moverAt, spinAt, type Hole, type Mover, type Pt, type Spinner } from '../physics'
import type { Theme } from './themes'

/*
 * Everything on a green that moves, or moves the ball: how it looks and where it is each frame.
 * Where it is comes from physics.ts, so what you see is what the ball hits.
 */

/** one course width is K units; a course point (x, y) sits at (wx(x), height, wz(y)) */
export const K = 10
export const wx = (x: number) => (x - 0.5) * K
export const wz = (y: number) => (y - 0.8) * K

const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o })
const box = new THREE.BoxGeometry(1, 1, 1)
const ballGeo = new THREE.IcosahedronGeometry(1, 2)
const tube = new THREE.CylinderGeometry(1, 1, 1, 18)
type V3 = [number, number, number]
const part = (g: THREE.BufferGeometry, m: THREE.Material, at: V3, s: V3 | number, rot?: V3) => {
  const o = new THREE.Mesh(g.clone(), m)
  o.position.set(...at)
  if (typeof s === 'number') o.scale.setScalar(s)
  else o.scale.set(...s)
  if (rot) o.rotation.set(...rot)
  o.castShadow = o.receiveShadow = true
  return o
}
const group = (...parts: THREE.Object3D[]) => {
  const g = new THREE.Group()
  g.add(...parts)
  return g
}

/** The same thing in as few pieces as it can be drawn in: one for each material. */
export function bake(from: THREE.Object3D) {
  from.updateMatrixWorld(true)
  const back = from.matrixWorld.clone().invert()
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>()
  from.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const g: THREE.BufferGeometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()
    g.deleteAttribute('uv')
    g.applyMatrix4(o.matrixWorld).applyMatrix4(back)
    const m = o.material as THREE.Material
    by.set(m, [...(by.get(m) ?? []), g])
  })
  const out = new THREE.Group()
  out.position.copy(from.position)
  out.quaternion.copy(from.quaternion)
  out.scale.copy(from.scale)
  for (const [m, gs] of by) {
    const o = new THREE.Mesh(mergeGeometries(gs)!, m)
    gs.forEach((g) => g.dispose())
    o.castShadow = o.receiveShadow = !(m instanceof THREE.MeshBasicMaterial)
    out.add(o)
  }
  return out
}

/** a trotro facing +x, 1.9 long and 0.9 wide */
export function trotro(paint: string) {
  const body = std(paint)
  const white = std('#fff7e8')
  const glass = std('#22303c', { roughness: 0.25 })
  const black = std('#17141c')
  const out: THREE.Object3D[] = [
    part(box, body, [0, 0.36, 0], [1.88, 0.36, 0.86]),
    part(box, white, [-0.08, 0.68, 0], [1.6, 0.34, 0.8]),
    part(box, glass, [-0.08, 0.7, 0], [1.4, 0.2, 0.83]),
    part(box, glass, [0.71, 0.7, 0], [0.05, 0.22, 0.66]),
    part(box, white, [-0.08, 0.87, 0], [1.64, 0.05, 0.84]),
    part(box, std('#fff1b0', { emissive: '#ffe08a', emissiveIntensity: 0.7 }), [0.95, 0.4, 0.28], [0.03, 0.12, 0.16]),
    part(box, std('#fff1b0', { emissive: '#ffe08a', emissiveIntensity: 0.7 }), [0.95, 0.4, -0.28], [0.03, 0.12, 0.16]),
    // what everyone's carrying, up on the roof
    part(box, std('#b5713c'), [-0.4, 1.0, 0.1], [0.42, 0.22, 0.42]),
    part(box, std('#2d5bff'), [0.05, 0.98, -0.12], [0.34, 0.18, 0.34]),
    part(ballGeo, std('#1f9d55'), [0.38, 1, 0.12], [0.16, 0.12, 0.16]),
  ]
  for (const x of [-0.58, 0.58]) for (const z of [-0.4, 0.4]) out.push(part(tube, black, [x, 0.18, z], [0.18, 0.12, 0.18], [Math.PI / 2, 0, 0]))
  return bake(group(...out))
}

/** a footballer facing the tee */
function player(shirt: string, x: number, keeper = false) {
  const skin = std(['#6b4028', '#8a5636', '#573320'][Math.abs(Math.round(x * 7)) % 3])
  const kit = std(shirt)
  const out = [
    part(box, std('#17141c'), [x - 0.1, 0.18, 0], [0.13, 0.36, 0.16]),
    part(box, std('#17141c'), [x + 0.1, 0.18, 0], [0.13, 0.36, 0.16]),
    part(box, std('#fff7e8'), [x, 0.44, 0], [0.4, 0.2, 0.26]),
    part(box, kit, [x, 0.74, 0], [0.46, 0.44, 0.28]),
    part(ballGeo, skin, [x, 1.13, 0], 0.18),
  ]
  if (keeper) for (const s of [-1, 1]) out.push(part(box, kit, [x + s * 0.36, 0.95, 0], [0.12, 0.5, 0.14], [0, 0, -s * 0.7]), part(ballGeo, std('#ffd23f'), [x + s * 0.55, 1.16, 0.02], 0.13))
  else out.push(part(box, skin, [x, 0.6, 0.17], [0.34, 0.1, 0.1]))
  return out
}

const PAINT = ['#ff5a1f', '#1f9d55', '#ffd23f', '#e8291c']

function moverModel(m: Mover, i: number, theme: Theme): { g: THREE.Group; tick?: (t: number) => void; roll?: (x: number) => void } {
  const half = (m.half ?? BAR) * K
  const len = m.len * K
  if (m.skin === 'trotro') {
    const g = trotro(PAINT[i % PAINT.length])
    if (m.b[0] < m.a[0]) g.rotation.y = Math.PI
    return { g: group(g) }
  }
  if (m.skin === 'crab') {
    const red = std('#e8452c')
    const legs: THREE.Mesh[] = []
    const g = group(part(ballGeo, red, [0, 0.3, 0], [half + len / 2 - 0.06, 0.26, half - 0.05]))
    for (const s of [-1, 1]) {
      g.add(part(ballGeo, red, [s * 0.52, 0.34, 0.36], [0.2, 0.15, 0.17]), part(ballGeo, red, [s * 0.44, 0.4, 0.52], [0.09, 0.08, 0.14]))
      g.add(part(tube, red, [s * 0.16, 0.58, 0.2], [0.03, 0.2, 0.03]), part(ballGeo, std('#ffffff'), [s * 0.16, 0.7, 0.22], 0.09), part(ballGeo, std('#17141c'), [s * 0.16, 0.71, 0.3], 0.045))
      for (const z of [-0.28, -0.05, 0.16]) {
        const l = part(box, red, [s * 0.66, 0.16, z], [0.3, 0.07, 0.07], [0, 0, -s * 0.6])
        legs.push(l)
        g.add(l)
      }
    }
    return { g, tick: (t) => legs.forEach((l, k) => (l.position.y = 0.16 + Math.max(0, Math.sin(t * 16 + k * 2.1)) * 0.09)) }
  }
  if (m.skin === 'devil') {
    const g = new THREE.Group()
    const rings = Array.from({ length: 7 }, (_, k) => {
      const r = half * (0.42 + k * 0.13)
      const o = part(new THREE.TorusGeometry(1, 0.2, 7, 18, 5.2), std('#f0c48c', { transparent: true, opacity: 0.88 - k * 0.07, emissive: '#c07a3c', emissiveIntensity: 0.25 }), [0, 0.14 + k * 0.25, 0], [r, r, r * 0.8], [Math.PI / 2, 0, k])
      g.add(o)
      return o
    })
    g.add(part(new THREE.CircleGeometry(1, 28), std('#c98a50', { transparent: true, opacity: 0.5 }), [0, 0.02, 0], half, [-Math.PI / 2, 0, 0]))
    return { g, tick: (t) => rings.forEach((r, k) => ((r.rotation.z = t * (9 - k * 0.6) + k), r.position.set(Math.sin(t * 5 + k * 0.7) * 0.05 * k, r.position.y, Math.cos(t * 5 + k * 0.7) * 0.05 * k))) }
  }
  if (m.skin === 'snowball') {
    const b = part(ballGeo, std('#fafdff', { flatShading: true }), [0, half, 0], half)
    const spots = [[0.7, 0.5, 0.4], [-0.6, 0.6, 0.45], [0.1, -0.7, 0.65], [-0.3, -0.2, -0.9]] as V3[]
    for (const [x, y, z] of spots) b.add(part(ballGeo, std('#c6d9ea'), [x * 0.95, y * 0.95, z * 0.95], 0.14))
    // it rolls as far as it goes
    return { g: group(b), roll: (x) => (b.rotation.z = -x / half) }
  }
  if (m.skin === 'wall' || m.skin === 'keeper') {
    const keeper = m.skin === 'keeper'
    const n = keeper ? 1 : Math.max(2, Math.round((len + half * 2) / 0.85))
    const g = group(part(box, std('#d8f0c8'), [0, 0.02, 0], [len + half * 2, 0.04, half * 2]))
    const span = len + half * 2 - 0.5
    for (let k = 0; k < n; k++) g.add(...player(keeper ? '#ff5a1f' : i ? '#ffd23f' : '#e8291c', n === 1 ? 0 : -span / 2 + (span * k) / (n - 1), keeper))
    const team = bake(g)
    return { g: team, tick: keeper ? undefined : (t) => (team.position.y = Math.max(0, Math.sin(t * 5 + i * 2)) * 0.08) }
  }
  if (m.skin === 'bar') {
    // striped, so you see it coming
    const [dark, light] = [std('#3a2a1c', { roughness: 0.5 }), std('#ffd23f', { roughness: 0.5 })]
    const n = 6
    const w = len + half * 2
    return { g: bake(group(...Array.from({ length: n }, (_, k) => part(box, k % 2 ? dark : light, [-w / 2 + (w / n) * (k + 0.5), 0.27, 0], [w / n, 0.54, half * 2])))) }
  }
  return { g: group(part(box, std(theme.wall), [0, 0.27, 0], [len + half * 2, 0.54, half * 2])) }
}

function spinnerModel(s: Spinner, theme: Theme) {
  const half = (s.half ?? BAR) * K
  const len = s.len * K
  const g = new THREE.Group()
  for (let i = 0; i < s.arms; i++) {
    const arm = new THREE.Group()
    arm.rotation.y = (-i * Math.PI) / 2
    if (s.skin === 'log') {
      arm.add(part(tube, std('#7a4b2d', { flatShading: true }), [0, half, 0], [half, len + half * 1.6, half], [0, 0, Math.PI / 2]))
      for (const e of [-1, 1]) arm.add(part(tube, std('#e2b97c'), [e * (len / 2 + half * 0.81), half, 0], [half * 0.86, 0.02, half * 0.86], [0, 0, Math.PI / 2]))
      arm.add(part(ballGeo, std('#5fae4a'), [len * 0.25, half * 1.75, 0], [0.34, 0.09, 0.2]))
    } else if (s.skin === 'windmill') {
      arm.add(part(box, std('#7a4b2d'), [0, 0.3, 0], [len + half * 1.6, 0.12, half * 1.1]))
      for (const e of [-1, 1]) arm.add(part(box, std(i ? '#fff7e8' : '#ff5a1f'), [e * (len / 2 + half - len * 0.19), 0.3, 0], [len * 0.38, 0.5, half * 1.7]))
    } else {
      arm.add(part(box, std(theme.bumper, { emissive: theme.bumper, emissiveIntensity: theme.glow ?? 0 }), [0, 0.28, 0], [len, 0.48, half * 2]))
      for (const e of [-1, 1]) arm.add(part(tube, std('#5cd6ff', { emissive: '#5cd6ff', emissiveIntensity: 0.8 }), [(e * len) / 2, 0.28, 0], [half, 0.5, half]))
    }
    g.add(arm)
  }
  const hub = new THREE.Group()
  if (s.skin === 'windmill') hub.add(part(new THREE.CylinderGeometry(0.2, 0.3, 1.5, 10), std('#fff7e8'), [0, 0.75, 0], 1), part(new THREE.ConeGeometry(0.36, 0.5, 10), std('#e8291c'), [0, 1.72, 0], 1), part(box, std('#7a4b2d'), [0, 0.95, 0.24], [0.14, 0.2, 0.06]))
  else if (s.skin !== 'log') hub.add(part(tube, std('#fff7e8'), [0, 0.32, 0], [0.24, 0.64, 0.24]))
  return { g, hub }
}

function arrows(color: string) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  g.strokeStyle = color
  g.lineWidth = 9
  g.lineCap = g.lineJoin = 'round'
  // a chevron pointing +x
  g.beginPath()
  g.moveTo(22, 14)
  g.lineTo(42, 32)
  g.lineTo(22, 50)
  g.stroke()
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function addObstacles(scene: THREE.Group, hole: Hole, theme: Theme, calm: boolean) {
  const ticks: ((phase: number, t: number) => void)[] = []

  /* ── roads, with a garage at each end for the traffic to come out of ── */
  const lanes = new Map<number, Mover>()
  for (const m of hole.movers ?? []) if (m.oneWay) lanes.set(m.a[1], m)
  /** where the garages are, so nothing else is put there */
  const taken: Pt[] = []
  for (const [y, m] of lanes) {
    const wide = (m.half ?? BAR) * 2 * K + 0.45
    const road = part(box, std('#45424d', { roughness: 1 }), [0, 0, wz(y)], [8, 0.02, wide])
    road.castShadow = false
    scene.add(road)
    for (let i = -4; i <= 4; i++) scene.add(part(box, std('#fff1c9'), [i * 0.85, 0.012, wz(y) + wide / 2 - 0.08], [0.4, 0.012, 0.05]), part(box, std('#fff1c9'), [i * 0.85, 0.012, wz(y) - wide / 2 + 0.08], [0.4, 0.012, 0.05]))
    for (const s of [-1, 1]) {
      const face = 3.88
      scene.add(
        part(box, std('#c9563a'), [s * (face + 1), 0.62, wz(y)], [1.98, 1.24, wide]),
        part(box, std('#5b6472'), [s * (face + 1), 1.28, wz(y)], [2.14, 0.1, wide + 0.2]),
        part(box, new THREE.MeshBasicMaterial({ color: '#17141c' }), [s * (face + 0.02), 0.56, wz(y)], [0.06, 1.12, wide - 0.2]),
      )
      taken.push([s * (face + 1), wz(y)])
    }
  }

  /* ── ice ── */
  for (const a of hole.ice ?? []) {
    if (a.length !== 4) continue
    const shape = new THREE.Shape()
    const [l, r, t, b] = [wx(a[0]), wx(a[0] + a[2]), wz(a[1]), wz(a[1] + a[3])]
    shape.moveTo(l, t).lineTo(r, t).lineTo(r, b).lineTo(l, b).closePath()
    shape.holes.push(new THREE.Path().absarc(wx(hole.cup[0]), wz(hole.cup[1]), CUP * K + 0.07, 0, Math.PI * 2))
    const g = new THREE.ShapeGeometry(shape, 30)
    g.rotateX(Math.PI / 2)
    const ice = new THREE.Mesh(g, std('#8fd6f2', { roughness: 0.12, metalness: 0.15, side: THREE.DoubleSide }))
    ice.position.y = 0.004
    ice.receiveShadow = true
    scene.add(ice)
    const scratch = std('#e9fbff', { roughness: 0.3 })
    for (let i = 0; i < 14; i++) {
      const [x, z] = [l + 0.5 + ((i * 0.618) % 1) * (r - l - 1), t + 0.3 + ((i * 0.377) % 1) * (b - t - 0.6)]
      const o = part(box, scratch, [x, 0.008, z], [0.5 + (i % 3) * 0.3, 0.004, 0.035], [0, 0.5 + (i % 4) * 0.25, 0])
      o.castShadow = false
      scene.add(o)
    }
  }

  /* ── slopes and wind: arrows run the way it pushes, brighter the harder it blows ── */
  for (const p of hole.pushes ?? []) {
    const a = p.area
    if (a.length !== 4) continue
    const along = Math.atan2(p.by[1], p.by[0])
    const flat = Math.abs(p.by[0]) >= Math.abs(p.by[1])
    const [w, h] = flat ? [a[2] * K, a[3] * K] : [a[3] * K, a[2] * K]
    const tex = arrows('#ffffff')
    tex.repeat.set(Math.round(w / 0.9), Math.round(h / 0.9))
    const mt = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.5, depthWrite: false })
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.24, h).rotateX(-Math.PI / 2), mt)
    const spot: V3 = [wx(a[0] + a[2] / 2), 0.014, wz(a[1] + a[3] / 2)]
    o.position.set(...spot)
    o.rotation.y = -along
    const tint = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.24, h).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: p.gust ? '#8a4a1f' : '#2f7fb8', transparent: true, opacity: p.gust ? 0.12 : 0.45, depthWrite: false }))
    tint.position.set(spot[0], 0.01, spot[2])
    tint.rotation.y = -along
    scene.add(tint, o)
    let run = 0
    let was = 0
    const streaks = p.gust ? Array.from({ length: 16 }, (_, i) => {
      const s = new THREE.Mesh(new THREE.BoxGeometry(1.1 + (i % 3) * 0.4, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: '#fff4de', transparent: true, depthWrite: false }))
      s.rotation.y = -along
      scene.add(s)
      return s
    }) : []
    ticks.push((phase, t) => {
      const g = gustAt(p, phase)
      run += Math.min(0.1, Math.max(0, t - was)) * (calm ? 0 : 0.4 + g * 1.6)
      was = t
      tex.offset.x = -run
      mt.opacity = 0.14 + g * 0.6
      streaks.forEach((s, i) => {
        const k = (run * 0.55 + i * 0.618) % 1
        s.position.set(spot[0] + Math.cos(along) * (k - 0.5) * (w - 1.6), 0.35 + (i % 5) * 0.28, spot[2] + ((i / 16) - 0.47) * h)
        ;(s.material as THREE.MeshBasicMaterial).opacity = g * 0.75 * Math.sin(k * Math.PI)
      })
    })
  }

  /* ── hollow logs: in at the near end, out at the far one ── */
  for (const p of hole.pipes ?? []) {
    const [ax, az, bx, bz] = [wx(p.from[0]), wz(p.from[1]), wx(p.to[0]), wz(p.to[1])]
    const d = Math.hypot(bx - ax, bz - az)
    const len = d - 0.76
    const g = new THREE.Group()
    g.position.set((ax + bx) / 2, 0.36, (az + bz) / 2)
    g.rotation.y = -Math.atan2(bz - az, bx - ax)
    g.add(part(new THREE.CylinderGeometry(0.44, 0.44, len, 14), std('#7a4b2d', { flatShading: true }), [0, 0, 0], 1, [0, 0, Math.PI / 2]))
    for (const e of [-1, 1]) g.add(part(tube, std('#e2b97c'), [(e * len) / 2, 0, 0], [0.43, 0.03, 0.43], [0, 0, Math.PI / 2]), part(tube, new THREE.MeshBasicMaterial({ color: '#1c100a' }), [(e * len) / 2, -0.02, 0], [0.32, 0.05, 0.32], [0, 0, Math.PI / 2]))
    g.add(part(ballGeo, std('#5fae4a'), [len * 0.2, 0.4, 0.05], [0.5, 0.1, 0.26]), part(ballGeo, std('#5fae4a'), [-len * 0.26, 0.38, -0.08], [0.34, 0.09, 0.22]))
    scene.add(g)
    // a ring on the grass at the way in
    const ring = new THREE.Mesh(new THREE.RingGeometry(p.r * K - 0.09, p.r * K, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.9 }))
    ring.position.set(ax, 0.012, az)
    scene.add(ring)
    if (!calm) ticks.push((_, t) => ring.scale.setScalar(1 + Math.sin(t * 4) * 0.06))
  }

  /* ── things that go to and fro, and things that turn ── */
  hole.movers?.forEach((m, i) => {
    const { g, tick, roll } = moverModel(m, i, theme)
    const holder = group(g)
    holder.rotation.y = -(m.angle ?? 0)
    scene.add(holder)
    if (!m.oneWay && m.skin !== 'crab' && m.skin !== 'devil' && m.skin !== 'snowball') {
      const l = Math.abs(m.b[0] - m.a[0]) * K + m.len * K
      const line = part(box, std('#fff7e8', { transparent: true, opacity: 0.35 }), [wx((m.a[0] + m.b[0]) / 2), 0.004, wz(m.a[1])], [l, 0.008, 0.08])
      line.castShadow = false
      scene.add(line)
    }
    ticks.push((phase, t) => {
      const [, , c] = moverAt(m, phase)
      holder.position.set(wx(c[0]), 0, wz(c[1]))
      roll?.(wx(c[0]))
      if (!calm || m.skin === 'devil') tick?.(t)
    })
  })
  for (const s of hole.spinners ?? []) {
    const { g, hub } = spinnerModel(s, theme)
    g.position.set(wx(s.at[0]), 0, wz(s.at[1]))
    hub.position.copy(g.position)
    const reach = part(new THREE.RingGeometry((s.len / 2) * K - 0.03, (s.len / 2) * K + 0.04, 48), std('#ffffff', { transparent: true, opacity: 0.3 }), [g.position.x, 0.006, g.position.z], 1, [-Math.PI / 2, 0, 0])
    reach.castShadow = false
    scene.add(g, hub, reach)
    ticks.push((phase) => (g.rotation.y = -spinAt(s, phase)))
  }

  return { taken, tick: (phase: number, t: number) => ticks.forEach((f) => f(phase, t)) }
}
