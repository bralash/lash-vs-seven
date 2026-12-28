import * as THREE from 'three'
import { createStage } from '../../../match/board3d/stage'
import { BALLS, CORNER_MOUTH as CM, HEAD_Y, LENGTH, OFF, POCKETS, R, SIDE_MOUTH as SM, WIDTH } from '../physics'
import { STICK_LEN, colourOf, standOff, type Sink, type Spot, type Strike, type View } from '../ways'
import { NIGHT, buildSpot } from './spot'

/*
 * The pool table, seen from almost straight above so a shot can be lined up as exactly as on a flat drawing.
 * Balls really roll (their numbers turn over), drop down the holes, and the cue comes through before they go.
 * The page owns the rules and the clock: it says where every ball is each frame, and this draws it. Everything
 * the aim is read from (the line, the ghost ball, a finger) lies at the height of the balls' middles.
 *
 * Inside the `table` group one unit is a table's width: x across, z down its length, both from the middle.
 */

export interface PoolScene {
  /** where the balls are; `sinks` going down, `strike` the cue on its way through */
  balls(p: ArrayLike<number>, sinks?: Sink[], strike?: Strike | null): void
  /** balls are on the move: keep drawing */
  rolling(on: boolean): void
  set(v: View): void
  /** the table lies across the screen, the head end on the left */
  lie(on: boolean): void
  jolt(by: number): void
  /** a look at a pocket */
  peer(at: Spot): void
  /** the table under a point on the page */
  at(x: number, y: number): Spot | null
  /** and back: where a spot on the table is on the page */
  where(at: Spot): { x: number; y: number }
  stats(): { drawn: number; level: number; ms: number; px: number }
  dispose(): void
}

const K = 8
const CUSHION = 0.03
const NOSE = 0.036
const RAIL_TOP = 0.046
const TURN_MS = 320
/** how far the wood reaches past the cushions' noses */
const EDGE = 0.098
/** the holes as drawn: r the hole itself, cup the ring in the rail round it */
const HOLES = POCKETS.map((q, k) => (k === 2 || k === 3 ? { x: q.x < 0.5 ? -0.03 : 1.03, y: q.y, r: 0.048, cup: 0.052, rim: 0.013, out: q.x < 0.5 ? Math.PI : 0, span: Math.PI / 2 } : { x: q.x, y: q.y, r: 0.058, cup: 0.064, rim: 0.02, out: Math.atan2(q.y < 1 ? -1 : 1, q.x < 0.5 ? -1 : 1), span: 2.103 }))

export async function createPoolScene(host: HTMLElement, onFail: () => void, lying: boolean): Promise<PoolScene> {
  const box = (across: boolean) => {
    const [x, z] = across ? [LENGTH / 2 + EDGE, WIDTH / 2 + EDGE] : [WIDTH / 2 + EDGE, LENGTH / 2 + EDGE]
    return [-1, 1].flatMap((a) => [-1, 1].map((b) => new THREE.Vector3(a * x * K, RAIL_TOP * K, b * z * K)))
  }
  const stage = await createStage(host, onFail, { background: NIGHT, fog: [70, 88], exposure: 1, environment: 0.5, from: [0, 7, 1], corners: box(lying), crisp: true }, step)
  const { calm, scene, keep, sheet, wake } = stage
  const spot = buildSpot(stage, K)
  const table = new THREE.Group()
  table.scale.setScalar(K)
  scene.add(table)

  /* ── light: one lamp over the table (painted into the cloth and the floor), and what it does to round things ── */
  scene.add(new THREE.HemisphereLight('#fff1dc', '#5a3040', 0.8))
  const lamp = new THREE.DirectionalLight('#ffe9c8', 1.7)
  lamp.position.set(-5, 20, -7)
  scene.add(lamp)

  /* ── the table's top, painted: wood on the rails, cloth between them ── */
  const B = 0.1
  const PX = 1000
  const paint = sheet((WIDTH + 2 * B) * PX, (LENGTH + 2 * B) * PX)
  {
    const g = paint.g
    let seed = 5
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    g.setTransform(PX, 0, 0, PX, B * PX, B * PX)
    const plank = (pts: [number, number][], along: 'x' | 'y') => {
      g.save()
      g.beginPath()
      pts.forEach(([x, y]) => g.lineTo(x, y))
      g.clip()
      g.fillStyle = along === 'x' ? '#8c4520' : '#97502a'
      g.fillRect(-B, -B, WIDTH + 2 * B, LENGTH + 2 * B)
      const long = along === 'x' ? WIDTH : LENGTH
      const other = along === 'x' ? pts[0][1] : pts[0][0]
      const base = other < 0.5 ? -B : (along === 'x' ? LENGTH : WIDTH)
      for (let k = 0; k < 46; k++) {
        const at = base + rnd() * B
        const from = -B + rnd() * long
        const to = from + 0.3 + rnd() * 0.9
        g.strokeStyle = rnd() < 0.6 ? `rgba(58,20,6,${0.1 + rnd() * 0.25})` : `rgba(236,160,98,${0.08 + rnd() * 0.16})`
        g.lineWidth = 0.001 + rnd() * 0.0025
        g.beginPath()
        const wob = (rnd() - 0.5) * 0.012
        if (along === 'x') (g.moveTo(from, at), g.quadraticCurveTo((from + to) / 2, at + wob, to, at))
        else (g.moveTo(at, from), g.quadraticCurveTo(at + wob, (from + to) / 2, at, to))
        g.stroke()
      }
      g.restore()
    }
    const W = WIDTH + B
    const L = LENGTH + B
    plank([[-B, -B], [W, -B], [0.5, 0.5]], 'x')
    plank([[-B, L], [W, L], [0.5, 1.5]], 'x')
    plank([[-B, -B], [0.5, 0.5], [0.5, 1.5], [-B, L]], 'y')
    plank([[W, -B], [0.5, 0.5], [0.5, 1.5], [W, L]], 'y')
    // mother-of-pearl sights
    const mid = CUSHION + (EDGE - CUSHION) / 2
    const pearl = (x: number, y: number) => {
      g.beginPath()
      g.ellipse(x, y, 0.0085, 0.0085, 0, 0, 7)
      g.fillStyle = '#f7ecd2'
      g.fill()
      g.lineWidth = 0.002
      g.strokeStyle = '#4b200c'
      g.stroke()
    }
    for (const d of [0.25, 0.5, 0.75]) {
      for (const y of [-mid, LENGTH + mid]) pearl(d, y)
      for (const x of [-mid, WIDTH + mid]) (pearl(x, d), pearl(x, 1 + d))
    }

    /* the cloth, lit by the lamp over its middle */
    const e = CUSHION - 0.002
    g.fillStyle = '#1d62ba'
    g.fillRect(-e, -e, WIDTH + 2 * e, LENGTH + 2 * e)
    g.save()
    g.translate(0.5, 0.95)
    g.scale(1, 1.75)
    const light = g.createRadialGradient(0, 0, 0.04, 0, 0, 0.74)
    light.addColorStop(0, '#3f96ee')
    light.addColorStop(0.45, '#2a78d2')
    light.addColorStop(0.8, '#1b5cb0')
    light.addColorStop(1, '#123f86')
    g.fillStyle = light
    g.fillRect(-0.5 - e, (-0.95 - e) / 1.75, WIDTH + 2 * e, (LENGTH + 2 * e) / 1.75)
    g.restore()
    // the nap of the cloth
    for (let k = 0; k < 9000; k++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,10,40,.05)'
      g.fillRect(rnd(), rnd() * LENGTH, 0.0016, 0.005 + rnd() * 0.008)
    }
    // dark under the cushions
    const fade = (x0: number, y0: number, x1: number, y1: number, x: number, y: number, w: number, h: number) => {
      const s = g.createLinearGradient(x0, y0, x1, y1)
      s.addColorStop(0, 'rgba(3,16,48,.62)')
      s.addColorStop(0.35, 'rgba(3,16,48,.26)')
      s.addColorStop(1, 'rgba(3,16,48,0)')
      g.fillStyle = s
      g.fillRect(x, y, w, h)
    }
    const f = 0.05
    fade(0, -0.005, 0, f, 0, -0.005, WIDTH, f)
    fade(0, LENGTH + 0.005, 0, LENGTH - f, 0, LENGTH - f, WIDTH, f + 0.005)
    fade(-0.005, 0, f, 0, -0.005, 0, f, LENGTH)
    fade(WIDTH + 0.005, 0, WIDTH - f, 0, WIDTH - f, 0, f + 0.005, LENGTH)
    // the head string and the two spots
    g.fillStyle = 'rgba(224,240,255,.32)'
    g.fillRect(0, HEAD_Y - 0.0018, WIDTH, 0.0036)
    for (const [y, a] of [[HEAD_Y, 0.7], [0.5, 0.45]]) {
      g.beginPath()
      g.arc(0.5, y, 0.0075, 0, 7)
      g.fillStyle = `rgba(224,240,255,${a})`
      g.fill()
    }
    // worn lips by the holes
    for (const h of HOLES) {
      const s = g.createRadialGradient(h.x, h.y, h.r, h.x, h.y, h.r + 0.045)
      s.addColorStop(0, 'rgba(2,8,26,.7)')
      s.addColorStop(1, 'rgba(2,8,26,0)')
      g.fillStyle = s
      g.save()
      g.beginPath()
      g.rect(-e, -e, WIDTH + 2 * e, LENGTH + 2 * e)
      g.clip()
      g.fillRect(h.x - 0.12, h.y - 0.12, 0.24, 0.24)
      g.restore()
    }
    paint.t.needsUpdate = true
  }
  const mesh = (geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[]) => {
    const o = new THREE.Mesh(keep(geo), m)
    table.add(o)
    return o
  }
  const mat = (color: string, roughness: number, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))
  /** a shape drawn on the table (x across, y down it), laid flat with its top at `top`, wearing the painted sheet */
  const lay = (geo: THREE.BufferGeometry, top: number) => {
    geo.rotateX(Math.PI / 2)
    const p = geo.getAttribute('position')
    const uv = new Float32Array(p.count * 2)
    for (let i = 0; i < p.count; i++) {
      uv[i * 2] = (p.getX(i) + B) / (WIDTH + 2 * B)
      uv[i * 2 + 1] = 1 - (p.getZ(i) + B) / (LENGTH + 2 * B)
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    return geo.translate(-WIDTH / 2, top, -LENGTH / 2)
  }
  const rounded = (e: number, r: number) => {
    const s = new THREE.Shape()
    const [a, b, c, d] = [-e, -e, WIDTH + e, LENGTH + e]
    s.moveTo(a + r, b)
    s.lineTo(c - r, b)
    s.absarc(c - r, b + r, r, -Math.PI / 2, 0, false)
    s.lineTo(c, d - r)
    s.absarc(c - r, d - r, r, 0, Math.PI / 2, false)
    s.lineTo(a + r, d)
    s.absarc(a + r, d - r, r, Math.PI / 2, Math.PI, false)
    s.lineTo(a, b + r)
    s.absarc(a + r, b + r, r, Math.PI, Math.PI * 1.5, false)
    return s
  }

  /* the bed, with real holes in it */
  const bed = rounded(EDGE - 0.004, 0.03)
  for (const h of HOLES) bed.holes.push(new THREE.Path().absarc(h.x, h.y, h.r, 0, Math.PI * 2, true))
  mesh(lay(new THREE.ShapeGeometry(bed, 40), 0), keep(new THREE.MeshBasicMaterial({ map: paint.t, side: THREE.DoubleSide, toneMapped: false })))
  const throat = keep(new THREE.MeshBasicMaterial({ color: '#150d0c', side: THREE.BackSide, toneMapped: false }))
  const pit = keep(new THREE.MeshBasicMaterial({ color: '#040203', toneMapped: false }))
  const leather = keep(new THREE.MeshBasicMaterial({ color: '#241614', toneMapped: false }))
  const brass = mat('#e3b466', 0.26, { metalness: 0.9, envMapIntensity: 1.5 })
  for (const h of HOLES) {
    const [x, z] = [h.x - WIDTH / 2, h.y - LENGTH / 2]
    mesh(new THREE.CylinderGeometry(h.r, h.r * 0.86, 0.13, 40, 1, true), throat).position.set(x, -0.065, z)
    mesh(new THREE.CircleGeometry(h.r, 32).rotateX(-Math.PI / 2), pit).position.set(x, -0.128, z)
    mesh(new THREE.RingGeometry(h.r, h.cup + 0.004, 40, 1, -h.out - h.span, h.span * 2).rotateX(-Math.PI / 2), leather).position.set(x, 0.002, z)
    // a brass collar round the back of the hole, set into the wood
    const c = new THREE.Shape()
    c.absarc(h.x, h.y, h.cup + h.rim, h.out - h.span + 0.05, h.out + h.span - 0.05, false)
    c.absarc(h.x, h.y, h.cup, h.out + h.span, h.out - h.span, true)
    mesh(lay(new THREE.ExtrudeGeometry(c, { depth: 0.03, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 28 }), RAIL_TOP + 0.002), brass)
  }

  /* the rails: one frame, cut round the cushions and the pockets */
  {
    const frame = rounded(EDGE, 0.05)
    const inner = new THREE.Path()
    // clockwise from the top left pocket, going round the outside of each hole
    const cut = (k: number) => {
      const h = HOLES[k]
      inner.absarc(h.x, h.y, h.cup, h.out - h.span, h.out + h.span, false)
    }
    // (the same way round as the outline: the triangulator turns a hole over if it needs to)
    for (const k of [0, 1, 3, 5, 4, 2]) cut(k)
    inner.closePath()
    frame.holes.push(inner)
    const wood = keep(new THREE.MeshStandardMaterial({ map: paint.t, color: '#c9977c', roughness: 0.42, envMapIntensity: 0.55 }))
    mesh(lay(new THREE.ExtrudeGeometry(frame, { depth: 0.09, bevelThickness: 0.008, bevelSize: 0.005, bevelOffset: -0.005, bevelSegments: 3, curveSegments: 24 }), RAIL_TOP - 0.008), wood)
    // the body and legs under it: only seen on the way in
    const dark = mat('#4a2210', 0.5)
    const under = mesh(new THREE.BoxGeometry(1.1, 0.12, 2.1), dark)
    under.position.y = -0.2
    for (const x of [-0.45, 0.45]) for (const z of [-0.9, 0.9]) mesh(new THREE.CylinderGeometry(0.06, 0.045, 0.5, 16), dark).position.set(x, -0.47, z)
  }

  /* the cushions: cloth over rubber, light along the nose */
  {
    const c = CUSHION
    const s = c * 0.35
    // each: nose from a to b, and the line behind it from d to e
    const runs: [Spot, Spot, Spot, Spot][] = []
    const add = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number, dx: number, dy: number) => runs.push([{ x: ax, y: ay }, { x: bx, y: by }, { x: cx, y: cy }, { x: dx, y: dy }])
    add(CM, 0, 1 - CM, 0, 1 - CM + c, -c, CM - c, -c)
    add(CM, LENGTH, 1 - CM, LENGTH, 1 - CM + c, LENGTH + c, CM - c, LENGTH + c)
    for (const [x, o] of [[0, -c], [1, 1 + c]]) {
      add(x, CM, x, 1 - SM, o, 1 - SM + s, o, CM - c)
      add(x, 1 + SM, x, LENGTH - CM, o, LENGTH - CM + c, o, 1 + SM - s)
    }
    const pos: number[] = []
    const col: number[] = []
    const tone = (hex: string) => new THREE.Color(hex)
    const [lip, top, back, under] = [tone('#7fbcf8'), tone('#2f7cd6'), tone('#1b56a4'), tone('#0b2f66')]
    const quad = (pts: [Spot, number, THREE.Color][]) => {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const [p, h, k] = pts[i]
        pos.push(p.x - WIDTH / 2, h, p.y - LENGTH / 2)
        col.push(k.r, k.g, k.b)
      }
    }
    const mix = (a: Spot, b: Spot, u: number): Spot => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u })
    for (const [a, b, d, e] of runs) {
      const [a1, b1] = [mix(a, e, 0.16), mix(b, d, 0.16)]
      quad([[a, NOSE, lip], [b, NOSE, lip], [b1, NOSE + 0.003, top], [a1, NOSE + 0.003, top]])
      quad([[a1, NOSE + 0.003, top], [b1, NOSE + 0.003, top], [d, RAIL_TOP, back], [e, RAIL_TOP, back]])
      quad([[a, NOSE, back], [b, NOSE, back], [b1, 0, under], [a1, 0, under]])
      quad([[a, NOSE, top], [a1, 0, under], [e, 0, under], [e, RAIL_TOP, under]])
      quad([[b, NOSE, top], [b1, 0, under], [d, 0, under], [d, RAIL_TOP, under]])
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    mesh(geo, keep(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false })))
  }
  // the table's own shadow on the floor
  {
    const s = sheet(256, 448)
    s.g.shadowColor = 'rgba(10,2,6,.95)'
    s.g.shadowBlur = 44
    s.g.fillStyle = 'rgba(10,2,6,.9)'
    s.g.fillRect(52, 52, 152, 344)
    const m = mesh(new THREE.PlaneGeometry(1.85, 3.0).rotateX(-Math.PI / 2), keep(new THREE.MeshBasicMaterial({ map: s.t, transparent: true, depthWrite: false, toneMapped: false })))
    m.position.y = -0.706
    m.renderOrder = 2
  }

  /* ── the balls: a cube blown up into a sphere, so each has six numbers on it and one is always near the top ── */
  const round = (() => {
    const geo = keep(new THREE.BoxGeometry(2, 2, 2, 12, 12, 12))
    const p = geo.getAttribute('position')
    const uv = geo.getAttribute('uv')
    const v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      // faces come in the order +x −x +y −y +z −z; the top and bottom ones use the sheet's right half
      const face = Math.floor(i / 169)
      uv.setX(i, uv.getX(i) / 2 + (face === 2 || face === 3 ? 0.5 : 0))
      v.normalize()
      p.setXYZ(i, v.x * R, v.y * R, v.z * R)
    }
    geo.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(p.array, (n) => n / R), 3))
    return geo
  })()
  const N = 256
  const skin = (n: number) => {
    const s = sheet(N * 2, N)
    const colour = colourOf(n)
    s.g.fillStyle = n === 0 ? '#fbf8f0' : n > 8 ? '#fbf7ec' : colour
    s.g.fillRect(0, 0, N * 2, N)
    if (n > 8) {
      // the band, where it crosses each face of the cube
      s.g.fillStyle = colour
      const HALF = 0.56
      for (let x = 0; x < N; x++) {
        const a = (x / N) * 2 - 1
        const h = (HALF / Math.sqrt(1 - HALF * HALF)) * Math.sqrt(1 + a * a) // how far up the face the edge is
        s.g.fillRect(x, (N / 2) * (1 - h), 1.5, N * h)
      }
      const rim = Math.sqrt(1 - HALF * HALF) / HALF // the top face stays white inside this
      s.g.fillRect(N, 0, N, N)
      s.g.beginPath()
      s.g.arc(N * 1.5, N / 2, (N / 2) * rim, 0, 7)
      s.g.fillStyle = '#fbf7ec'
      s.g.fill()
    }
    if (n) {
      for (const x of [N / 2, N * 1.5]) {
        s.g.beginPath()
        s.g.arc(x, N / 2, N * (n > 8 ? 0.2 : 0.25), 0, 7)
        s.g.fillStyle = '#fffcf4'
        s.g.fill()
        s.g.fillStyle = '#17120f'
        s.g.textAlign = 'center'
        s.g.textBaseline = 'middle'
        s.g.font = `800 ${n > 9 ? 86 : n > 8 ? 100 : 128}px "Bricolage Grotesque", sans-serif`
        s.g.fillText(String(n), x, N * 0.515)
        if (n === 6 || n === 9) s.g.fillRect(x - 24, N * 0.685, 48, 8)
      }
    } else {
      // red dots, so you can see it spin
      for (const x of [N / 2, N * 1.5]) {
        s.g.beginPath()
        s.g.arc(x, N / 2, 17, 0, 7)
        s.g.fillStyle = '#e0392b'
        s.g.fill()
      }
    }
    s.t.needsUpdate = true
    return s.t
  }
  const soft = sheet(64)
  {
    const r = soft.g.createRadialGradient(32, 32, 8, 32, 32, 32)
    r.addColorStop(0, 'rgba(2,10,34,.72)')
    r.addColorStop(0.5, 'rgba(2,10,34,.5)')
    r.addColorStop(1, 'rgba(2,10,34,0)')
    soft.g.fillStyle = r
    soft.g.fillRect(0, 0, 64, 64)
  }
  const dim = keep(new THREE.MeshBasicMaterial({ map: soft.t, transparent: true, depthWrite: false, toneMapped: false }))
  const under = keep(new THREE.PlaneGeometry(R * 3.1, R * 3.1).rotateX(-Math.PI / 2))
  const halo = keep(new THREE.RingGeometry(R * 1.14, R * 1.38, 40).rotateX(-Math.PI / 2))
  const haloM = keep(new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, depthWrite: false, toneMapped: false }))
  const balls = Array.from({ length: BALLS }, (_, n) => {
    const m = keep(new THREE.MeshStandardMaterial({ map: skin(n), roughness: 0.16, envMapIntensity: 0.85, toneMapped: false }))
    const ball = new THREE.Mesh(round, m)
    const shade = new THREE.Mesh(under, dim)
    shade.position.y = 0.0025
    shade.renderOrder = 1
    const ringed = new THREE.Mesh(halo, haloM)
    ringed.position.y = 0.004
    ringed.renderOrder = 2
    ringed.visible = false
    table.add(ball, shade, ringed)
    return { ball, shade, ringed, m, x: OFF, y: OFF, from: new THREE.Quaternion(), to: new THREE.Quaternion() }
  })

  /* ── what you aim with, all at the height of the balls' middles ── */
  const chalk = (color: string, opacity: number, order = 3) => keep(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true, name: String(order) }))
  const bar = keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0))
  const mark = (geo: THREE.BufferGeometry, m: THREE.Material, h: number, order: number) => {
    const o = mesh(geo, m)
    o.position.y = h
    o.renderOrder = order
    o.visible = false
    return o
  }
  const ring = (r0: number, r1: number) => new THREE.RingGeometry(r0, r1, 48).rotateX(-Math.PI / 2)
  const way = mark(bar, chalk('#ffffff', 0.95), R, 4)
  const onward = mark(bar, chalk('#ffffff', 0.95), R, 4)
  const after = mark(bar, chalk('#bfe0ff', 0.9), R, 4)
  const ghost = mark(ring(R * 0.86, R), chalk('#ffffff', 0.95), R, 5)
  const ghostIn = mark(new THREE.CircleGeometry(R * 0.86, 40).rotateX(-Math.PI / 2), chalk('#ffffff', 0.24), R, 5)
  const stretch = (o: THREE.Mesh, a: Spot, b: Spot, wide: number) => {
    const d = Math.hypot(b.x - a.x, b.y - a.y)
    o.visible = d > 1e-4
    o.position.set(a.x - WIDTH / 2, R, a.y - LENGTH / 2)
    o.scale.set(d || 1, 1, wide)
    o.rotation.y = -Math.atan2(b.y - a.y, b.x - a.x)
  }
  const kitchen = mark(new THREE.PlaneGeometry(WIDTH, LENGTH - HEAD_Y).rotateX(-Math.PI / 2), chalk('#ffffff', 0.13), 0.003, 1)
  kitchen.position.z = (HEAD_Y + LENGTH) / 2 - LENGTH / 2
  /** round the cue ball while you can put it down */
  const hoop = new THREE.Group()
  {
    const m = chalk('#ffffff', 0.95)
    for (let k = 0; k < 8; k++) {
      const o = new THREE.Mesh(keep(new THREE.RingGeometry(R * 1.75, R * 2.0, 8, 1, (k * Math.PI) / 4, 0.48).rotateX(-Math.PI / 2)), m)
      o.renderOrder = 4
      hoop.add(o)
    }
    hoop.visible = false
    table.add(hoop)
  }
  const calls = HOLES.map((h) => {
    const at = (o: THREE.Mesh) => void o.position.set(h.x - WIDTH / 2, RAIL_TOP + 0.012, h.y - LENGTH / 2)
    const may = mark(ring(h.r * 0.9, h.r * 1.0), chalk('#ffffff', 0.6), 0, 6)
    const on = mark(ring(h.r * 0.86, h.r * 1.16), chalk('#ffd23f', 1), 0, 7)
    at(may)
    at(on)
    return { may, on }
  })

  /* ── the cue. Drawn last, over everything: it's above the balls it passes ── */
  const stick = new THREE.Group()
  stick.rotation.order = 'YXZ'
  {
    const L = STICK_LEN
    const seg = (from: number, to: number, r0: number, r1: number, color: string, roughness = 0.35) => {
      const m = mat(color, roughness, { transparent: true, toneMapped: false })
      const o = new THREE.Mesh(keep(new THREE.CylinderGeometry(r1, r0, to - from, 20).rotateX(Math.PI / 2).translate(0, 0, (from + to) / 2)), m)
      o.renderOrder = 21
      stick.add(o)
      return o
    }
    const thick = (z: number) => 0.0078 + (z / L) * 0.0092
    const cut = (from: number, to: number, color: string, rough?: number) => seg(from, to, thick(from), thick(to), color, rough)
    // (the first one drawn wipes the depths, so the cue hides nothing of itself)
    const tip = cut(0, 0.012, '#4f9be8', 0.9)
    tip.renderOrder = 20
    tip.onBeforeRender = (r) => r.clearDepth()
    cut(0.012, 0.032, '#fbf7ec')
    cut(0.032, L * 0.6, '#ecc684')
    cut(L * 0.6, L * 0.62, '#2a1a12')
    cut(L * 0.62, L * 0.7, '#c4232e')
    cut(L * 0.7, L * 0.725, '#fbf3e0')
    cut(L * 0.725, L * 0.8, '#c4232e')
    cut(L * 0.8, L * 0.825, '#fbf3e0')
    cut(L * 0.825, L * 0.97, '#c4232e')
    cut(L * 0.97, L, '#241510', 0.8)
    stick.visible = false
    table.add(stick)
  }
  const stickShade = mark(bar, chalk('#020a22', 0.34), 0.004, 2)
  const PITCH = Math.asin(0.042 / STICK_LEN)
  function hold(s: Strike | null) {
    stick.visible = stickShade.visible = !!s
    if (!s) return
    const [bx, by] = [-Math.cos(s.angle), -Math.sin(s.angle)]
    stick.position.set(s.cue.x + bx * s.back - WIDTH / 2, R, s.cue.y + by * s.back - LENGTH / 2)
    stick.rotation.set(-PITCH, Math.atan2(bx, by), 0)
    const from = { x: s.cue.x + bx * (s.back + 0.01) + 0.016, y: s.cue.y + by * (s.back + 0.01) + 0.02 }
    stretch(stickShade, from, { x: from.x + bx * STICK_LEN, y: from.y + by * STICK_LEN }, 0.022)
    stickShade.position.y = 0.004
  }

  /* ── keeping up with the page ── */
  let view: View = { aim: null, inHand: null, calling: false, call: null, yours: [] }
  let going = false
  /** when the balls stopped, while they turn their numbers up */
  let turning = 0
  let across = lying
  const upright = new THREE.Quaternion()
  const turn = new THREE.Quaternion()
  const quarter = new THREE.Quaternion()
  const axis = new THREE.Vector3()
  const UP = new THREE.Vector3(0, 1, 0)
  const white = new THREE.Color('#ffffff')
  const black = new THREE.Color('#000000')

  function lieDown(on: boolean) {
    if (turning) for (const b of balls) b.ball.quaternion.copy(b.to)
    turning = 0
    across = on
    table.rotation.y = on ? -Math.PI / 2 : 0
    spot.lay(on)
    const was = upright.clone()
    // numbers the right way up for whoever's looking
    upright.setFromEuler(new THREE.Euler(-Math.PI / 2, on ? Math.PI / 2 : 0, 0, 'YXZ'))
    turn.copy(upright).multiply(was.invert())
    for (const b of balls) b.ball.quaternion.premultiply(turn)
  }
  lieDown(lying)

  const scenePoint = (s: Spot, h = R) => table.localToWorld(new THREE.Vector3(s.x - WIDTH / 2, h, s.y - LENGTH / 2))

  /** the balls have stopped: each turns the nearest of the numbers round its middle up, so it reads (and a stripe shows as one) */
  function numbersUp() {
    for (const b of balls) {
      b.from.copy(b.ball.quaternion)
      let near = 9
      for (let k = 0; k < 4; k++) {
        turn.copy(upright).multiply(quarter.setFromAxisAngle(UP, (k * Math.PI) / 2))
        const far = turn.angleTo(b.from)
        if (far < near) (near = far), b.to.copy(turn)
      }
      if (calm) b.ball.quaternion.copy(b.to)
    }
    turning = calm ? 0 : performance.now()
  }
  function step(now: number) {
    if (turning) {
      const k = Math.min(1, Math.max(0, (now - turning) / TURN_MS))
      for (const b of balls) b.ball.quaternion.slerpQuaternions(b.from, b.to, 1 - (1 - k) ** 3)
      if (k === 1) turning = 0
    }
    const live = view.inHand || view.call !== null
    if (view.inHand) hoop.rotation.y = calm ? 0 : -now / 1600
    if (view.call !== null && !calm) {
      const k = 1 + Math.sin(now / 190) * 0.07
      calls[view.call].on.scale.set(k, 1, k)
    }
    return going || !!turning || (live && !calm ? ('idle' as const) : false)
  }

  if (!calm) {
    // in from the bar, low over the far end, and up over the table
    const [x, z] = lying ? [1.5, 0.6] : [0.75, 1.75]
    stage.enter([x * K, 0.75 * K, z * K], [0, 0, 0], 1500)
  }

  return {
    balls(p, sinks = [], strike = null) {
      for (let i = 0; i < BALLS; i++) {
        const b = balls[i]
        const sink = sinks.find((s) => s.ball === i && s.u < 1)
        const x = p[i * 2]
        const y = p[i * 2 + 1]
        const on = x !== OFF
        b.ball.visible = on || !!sink
        b.shade.visible = on
        b.ringed.visible = on && !going && view.yours.includes(i)
        b.m.color.copy(white)
        if (sink) {
          // over the lip, then down
          const e = Math.min(1, sink.u * 1.5)
          const [sx, sy] = [sink.from.x + (sink.to.x - sink.from.x) * e, sink.from.y + (sink.to.y - sink.from.y) * e]
          b.ball.position.set(sx - WIDTH / 2, R - 0.15 * sink.u * sink.u, sy - LENGTH / 2)
          b.m.color.lerp(black, sink.u * sink.u)
          roll(b, sx, sy)
          continue
        }
        if (on) {
          if (b.x === OFF || Math.hypot(x - b.x, y - b.y) > 0.35) b.ball.quaternion.copy(upright)
          else roll(b, x, y)
          b.ball.position.set(x - WIDTH / 2, R, y - LENGTH / 2)
          b.ringed.position.set(x - WIDTH / 2, 0.004, y - LENGTH / 2)
          // the lamp hangs over the middle: shadows lean away from it
          b.shade.position.set(x - WIDTH / 2 + (x - 0.5) * 0.02, 0.0025, y - LENGTH / 2 + (y - 0.95) * 0.016)
        }
        b.x = x
        b.y = y
      }
      if (going) hold(strike)
      wake()
    },
    rolling(on) {
      if (on) turning = 0
      else if (going) numbersUp()
      going = on
      if (!on) hold(null)
      wake()
    },
    set(v) {
      view = v
      balls.forEach((b, i) => (b.ringed.visible = b.x !== OFF && !going && v.yours.includes(i)))
      const a = v.aim
      const g = a?.guide
      for (const o of [way, onward, after, ghost, ghostIn]) o.visible = false
      if (g) {
        stretch(way, g.from, g.to, 0.0062)
        const end = g.hit?.ghost ?? g.to
        for (const o of [ghost, ghostIn]) {
          o.visible = true
          o.position.set(end.x - WIDTH / 2, R, end.y - LENGTH / 2)
        }
        if (g.hit) {
          const b = balls[g.hit.ball]
          stretch(onward, { x: b.x, y: b.y }, g.hit.object, 0.0075)
          stretch(after, g.hit.ghost, g.hit.cue, 0.005)
        } else if (g.bounce) stretch(after, g.to, g.bounce, 0.005)
      }
      if (!going) hold(a && { cue: a.cue, angle: a.angle, back: standOff(a.power) })
      kitchen.visible = v.inHand === 'kitchen'
      hoop.visible = !!v.inHand && !!a
      if (a) hoop.position.set(a.cue.x - WIDTH / 2, 0.006, a.cue.y - LENGTH / 2)
      calls.forEach(({ may, on }, k) => {
        may.visible = v.calling && k !== v.call
        on.visible = v.calling && k === v.call
      })
      wake()
    },
    lie(on) {
      if (on === across) return
      lieDown(on)
      stage.frame(box(on), 0, 0)
    },
    jolt: (by) => stage.shake(by),
    peer(at) {
      const p = scenePoint(at)
      stage.leanTo(p.x, p.z, 0)
      wake()
    },
    at(x, y) {
      const hit = stage.point(x, y).intersectPlane(new THREE.Plane(UP, -R * K), new THREE.Vector3())
      if (!hit) return null
      table.worldToLocal(hit)
      return { x: hit.x + WIDTH / 2, y: hit.z + LENGTH / 2 }
    },
    where: (at) => stage.onPage(scenePoint(at)),
    stats: stage.stats,
    dispose: stage.dispose,
  }

  /** turns a ball over by as much as it has moved */
  function roll(b: (typeof balls)[number], x: number, y: number) {
    const [dx, dz] = [x - b.x, y - b.y]
    const d = Math.hypot(dx, dz)
    if (d > 1e-6) {
      axis.set(dz / d, 0, -dx / d)
      b.ball.quaternion.premultiply(turn.setFromAxisAngle(axis, d / R))
    }
    b.x = x
    b.y = y
  }
}
