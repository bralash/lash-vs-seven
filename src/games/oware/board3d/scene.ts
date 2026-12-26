import * as THREE from 'three'
import type { Seat } from '../../../lobby/rooms'
import { createStage } from '../../../match/board3d/stage'
import { MAT, buildYard } from './yard'

/*
 * The oware board as a real one: a carved board with twelve hollows, forty-eight seeds that each really
 * move, and a calabash on either side for what each player has captured. It only draws, animates and says
 * which pit is under a finger; Board.tsx owns the rules, the taps and the timing of a sowing.
 */

export interface View {
  /** what each pit holds right now, mid-sowing or settled */
  pits: number[]
  /** what's in each seat's calabash */
  stores: [number, number]
  /** the pit being sown from, and the one the last seed went into */
  from: number | null
  lit: number | null
  taking: number[]
  /** who the seeds being taken go to */
  taker: Seat
  bottom: Seat
}
export interface Marks {
  legal: number[]
  hover: number | null
  last: number | null
  focus: number | null
}
export interface OwareScene {
  set(v: View): void
  mark(m: Marks): void
  /** the pit under a point on the page, or null */
  pick(x: number, y: number): number | null
  where(pit: number): { x: number; y: number }
  stats(): { drawn: number; level: number; ms: number }
  dispose(): void
}

const PITS = 12
const SEEDS = 48
const HOLE = 0.43
const DEEP = 0.36
const ROW = 0.55
const SEED = 0.118
/** half the board's length and depth */
const LONG = 3.62
const WIDE = 1.62
const THICK = 0.62
const BOWL = { z: 3.05, r: 1.02 }
/** how high the hand carries the seeds */
const CARRY = 0.75
const SEAT_COLOUR = ['#ff5a1f', '#2d5bff']
const GOLD = '#ffc531'
/** `hand`: carried over the board */
type Home = number | 'hand' | 's0' | 's1'

interface Seed {
  home: Home
  p: THREE.Vector3
  move: { from: THREE.Vector3; to: THREE.Vector3; arc: number; at: number; dur: number; drop?: boolean } | null
  turn: THREE.Quaternion
}

/** where the k-th of n seeds lies in a round hollow: rings, then more rings on top of them */
function heap(k: number, n: number, room: number, floor: (r: number) => number): [number, number, number] {
  let layer = 0
  let start = 0
  let cap = room
  while (k >= start + cap) {
    start += cap
    layer++
    cap = Math.max(3, cap - 3)
  }
  const here = Math.min(cap, n - start)
  const i = k - start
  const gap = SEED * 2.08
  const turn = layer * 0.9 + n * 0.35
  let r = 0
  let a = 0
  if (here > 1) {
    // small rings with nobody in the middle, then one in the middle, then a second ring
    const inner = here <= 5 ? here : here <= 7 ? 1 : Math.min(6, Math.max(1, Math.round((here - 1) / 3)))
    if (i < inner) {
      r = inner === 1 ? 0 : gap / 2 / Math.sin(Math.PI / inner)
      a = (i / inner) * Math.PI * 2
    } else {
      const m = here - inner
      r = Math.max(gap / 2 / Math.sin(Math.PI / Math.max(m, 2)), (inner === 1 ? 0 : gap / 2 / Math.sin(Math.PI / inner)) + gap * 0.95)
      a = ((i - inner) / m) * Math.PI * 2 + 0.3
    }
  }
  return [Math.cos(a + turn) * r, floor(r) + SEED * 0.86 + layer * SEED * 1.55, Math.sin(a + turn) * r]
}
const pitFloor = (r: number) => -DEEP * Math.sqrt(Math.max(0, 1 - (r / HOLE) ** 2))
const bowlFloor = (r: number) => MAT + 0.1 + 0.42 * (r / BOWL.r) ** 2.4

export async function createOwareScene(host: HTMLElement, onFail: () => void): Promise<OwareScene> {
  await document.fonts.load('800 60px "Bricolage Grotesque"').catch(() => {})
  const corners: THREE.Vector3[] = []
  for (const x of [-LONG, LONG]) for (const z of [-WIDE, WIDE]) corners.push(new THREE.Vector3(x, 0, z))
  for (const x of [-BOWL.r, BOWL.r]) corners.push(new THREE.Vector3(x, MAT + 0.5, -BOWL.z - BOWL.r), new THREE.Vector3(x, MAT, BOWL.z + BOWL.r))
  const stage = await createStage(host, onFail, { background: '#b87448', fog: [30, 60], exposure: 1.02, environment: 0.3, from: [0, 1, 0.52], fromWide: [0, 1, 0.95], corners }, step)
  const { calm, scene, keep, put, sheet, wake } = stage
  buildYard(stage)

  /* ── the board ── */
  let bottom: Seat = 0
  /** a pit's middle: your row left to right along the bottom, then back along the top */
  const place = (pit: number) => {
    const d = (pit - bottom * 6 + PITS) % PITS
    return d < 6 ? { x: d * 1.08 - 2.7, z: ROW } : { x: 2.7 - (d - 6) * 1.08, z: -ROW }
  }

  const grain = sheet(1600, 800)
  {
    const { g, t } = grain
    let seed = 23
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    g.fillStyle = '#7d4826'
    g.fillRect(0, 0, 1600, 800)
    for (let k = 0; k < 420; k++) {
      const y = rnd() * 800
      const bend = (rnd() - 0.5) * 70
      g.strokeStyle = rnd() < 0.6 ? `rgba(48,22,8,${0.05 + rnd() * 0.16})` : `rgba(226,158,98,${0.04 + rnd() * 0.12})`
      g.lineWidth = 0.7 + rnd() * 3.6
      g.beginPath()
      g.moveTo(-10, y)
      g.bezierCurveTo(500, y + bend, 1000, y - bend, 1610, y + bend * 0.4)
      g.stroke()
    }
    // carved into both ends: rows of chevrons
    const u = 1600 / (LONG * 2)
    g.lineJoin = 'miter'
    for (const [c, w, off] of [['rgba(255,205,150,.35)', 5, 3], ['rgba(38,16,6,.75)', 7, 0]] as const) {
      g.strokeStyle = c
      g.lineWidth = w
      for (const side of [-1, 1])
        for (const at of [3.36, 3.48]) {
          g.beginPath()
          for (let k = 0; k <= 12; k++) g.lineTo(800 + side * (at + (k % 2 ? 0.05 : -0.05)) * u + off, 400 + (k - 6) * 0.17 * u + off)
          g.stroke()
        }
    }
    t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping
    t.repeat.set(1 / (LONG * 2), 1 / (LONG * 2) / 0.5)
    t.offset.set(0.5, 0.5)
  }
  const wood = keep(new THREE.MeshStandardMaterial({ map: grain.t, roughness: 0.5 }))
  const hollow = keep(new THREE.MeshStandardMaterial({ color: '#5a3018', roughness: 0.62, side: THREE.DoubleSide }))
  const outline = new THREE.Shape()
  {
    const b = 0.09 // the rounded edge adds this back
    const l = LONG - b
    const w = WIDE - b
    // a boat's shape: straight along the players' sides, drawn in at the ends
    outline.moveTo(-l + 0.7, -w)
    outline.lineTo(l - 0.7, -w)
    outline.bezierCurveTo(l - 0.1, -w, l, -w * 0.55, l, 0)
    outline.bezierCurveTo(l, w * 0.55, l - 0.1, w, l - 0.7, w)
    outline.lineTo(-l + 0.7, w)
    outline.bezierCurveTo(-l + 0.1, w, -l, w * 0.55, -l, 0)
    outline.bezierCurveTo(-l, -w * 0.55, -l + 0.1, -w, -l + 0.7, -w)
  }
  for (let i = 0; i < PITS; i++) {
    const { x, z } = place(i)
    const hole = new THREE.Path()
    hole.absarc(x, -z, HOLE + 0.055, 0, Math.PI * 2, true)
    outline.holes.push(hole)
  }
  put(new THREE.ExtrudeGeometry(outline, { depth: THICK - 0.12, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.06, bevelSegments: 5, curveSegments: 40 }).rotateX(-Math.PI / 2), wood, 0, -THICK + 0.06)
  // it stands on a carved foot
  put(new THREE.CylinderGeometry(1.7, 2, 0.24, 36).scale(1.35, 1, 0.6), hollow, 0, MAT + 0.12, 0)
  const cup = new THREE.Path()
  cup.moveTo(0.001, -DEEP)
  for (let k = 1; k <= 14; k++) cup.lineTo(HOLE * Math.sin((k / 14) * (Math.PI / 2)), -DEEP * Math.cos((k / 14) * (Math.PI / 2)))
  cup.lineTo(HOLE + 0.03, -0.02)
  const cupShape = new THREE.LatheGeometry(cup.getPoints(1), 36)
  for (let i = 0; i < PITS; i++) {
    const { x, z } = place(i)
    put(i ? cupShape.clone() : cupShape, hollow, x, 0, z, false)
  }

  // whose side is whose: a painted line along each player's edge
  const edges = [WIDE - 0.1, -(WIDE - 0.1)].map((z) => {
    const m = put(new THREE.BoxGeometry(5.6, 0.02, 0.09), keep(new THREE.MeshStandardMaterial({ roughness: 0.45 })), 0, 0.004, z, false)
    return m.material as THREE.MeshStandardMaterial
  })

  /* ── the calabashes ── */
  const gourd = new THREE.Path()
  gourd.moveTo(0.001, 0)
  gourd.bezierCurveTo(0.6, 0, 0.98, 0.18, 1.02, 0.56)
  gourd.lineTo(0.96, 0.575)
  gourd.bezierCurveTo(0.9, 0.24, 0.56, 0.1, 0.001, 0.09)
  const shell = keep(new THREE.MeshStandardMaterial({ color: '#c98d47', roughness: 0.45 }))
  const bowls = [BOWL.z, -BOWL.z].map((z) => put(new THREE.LatheGeometry(gourd.getPoints(12), 44), shell, 0, MAT, z))
  // a burnt line round each rim, in its owner's colour
  const rims = bowls.map((b) => put(new THREE.TorusGeometry(1.012, 0.028, 8, 52).rotateX(Math.PI / 2), keep(new THREE.MeshStandardMaterial({ roughness: 0.5 })), 0, b.position.y + 0.5, b.position.z, false).material as THREE.MeshStandardMaterial)

  /* ── how many in each ── */
  const CELL = 128
  const counts = sheet(CELL * 6, CELL * 2)
  const ink = keep(new THREE.MeshBasicMaterial({ map: counts.t, transparent: true, depthWrite: false, toneMapped: false }))
  const labels = Array.from({ length: PITS }, (_, k) => {
    const geo = new THREE.PlaneGeometry(0.42, 0.42).rotateX(-Math.PI / 2)
    const uv = geo.attributes.uv
    for (let i = 0; i < 4; i++) uv.setXY(i, ((k % 6) + uv.getX(i)) / 6, (1 - Math.floor(k / 6) + uv.getY(i)) / 2)
    return put(geo, ink, 0, 0.012, 0, false)
  })
  let written = ''
  const write = (list: number[]) => {
    if (list.join() === written) return
    written = list.join()
    const { g, t } = counts
    g.clearRect(0, 0, CELL * 6, CELL * 2)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `800 ${CELL * 0.74}px "Bricolage Grotesque", system-ui, sans-serif`
    list.forEach((n, k) => {
      const x = ((k % 6) + 0.5) * CELL
      const y = (Math.floor(k / 6) + 0.53) * CELL
      g.lineWidth = 12
      g.lineJoin = 'round'
      g.strokeStyle = 'rgba(40,18,6,.8)'
      g.strokeText(String(n), x, y)
      g.fillStyle = n ? '#fff3da' : 'rgba(255,243,218,.5)'
      g.fillText(String(n), x, y)
    })
    t.needsUpdate = true
  }

  /* ── rings round the hollows ── */
  const ring = keep(new THREE.TorusGeometry(HOLE + 0.055, 0.03, 8, 44).rotateX(Math.PI / 2))
  const rings = Array.from({ length: PITS }, () => {
    const m = new THREE.Mesh(ring, keep(new THREE.MeshBasicMaterial({ toneMapped: false })))
    m.visible = false
    scene.add(m)
    return m
  })
  const focus = new THREE.Mesh(keep(new THREE.TorusGeometry(HOLE + 0.13, 0.025, 8, 44).rotateX(Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })))
  focus.visible = false
  scene.add(focus)

  /* ── the seeds ── */
  const body = keep(new THREE.SphereGeometry(SEED, 16, 12).scale(1, 0.86, 0.94))
  const mesh = keep(new THREE.InstancedMesh(body, keep(new THREE.MeshStandardMaterial({ roughness: 0.3, envMapIntensity: 1.8 })), SEEDS))
  mesh.castShadow = mesh.receiveShadow = true
  mesh.frustumCulled = false
  scene.add(mesh)
  const seeds: Seed[] = Array.from({ length: SEEDS }, (_, k) => {
    // grey-green like the real ones, no two quite alike
    mesh.setColorAt(k, new THREE.Color(['#aeb5a3', '#959d8f', '#bfc3b3', '#a3a596', '#8b958c'][(k * 7) % 5]))
    return { home: 0, p: new THREE.Vector3(), move: null, turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(k * 1.3, k * 2.1, k * 0.7)) }
  })
  const at = (home: Home) => seeds.filter((s) => s.home === home)
  const storeAt = (s: Seat) => (s === bottom ? BOWL.z : -BOWL.z)

  const send = (s: Seed, to: THREE.Vector3, arc: number, dur: number, wait = 0, drop = false) => {
    if (!s.move && s.p.distanceToSquared(to) < 1e-6) return
    if (calm) (s.p.copy(to), (s.move = null))
    else s.move = { from: s.p.clone(), to, arc, at: performance.now() + wait, dur, drop }
  }
  const spot = (home: number | 's0' | 's1', k: number, n: number) => {
    if (typeof home === 'number') {
      const { x, z } = place(home)
      const [dx, y, dz] = heap(k, n, 7, pitFloor)
      return new THREE.Vector3(x + dx, y, z + dz)
    }
    const [dx, y, dz] = heap(k, n, 15, bowlFloor)
    return new THREE.Vector3(dx, y, storeAt(home === 's0' ? 0 : 1) + dz)
  }
  /** the seeds already lying somewhere make room for the new ones */
  const settle = (home: number | 's0' | 's1', isNew: (s: Seed) => boolean, arrive: (s: Seed, to: THREE.Vector3, k: number) => void) => {
    const all = at(home).sort((a, b) => Number(isNew(a)) - Number(isNew(b)))
    let k = 0
    all.forEach((s, i) => (isNew(s) ? arrive(s, spot(home, i, all.length), k++) : send(s, spot(home, i, all.length), 0, 110)))
  }
  const lift = (over: number, dur: number) => {
    const { x, z } = place(over)
    const held = at('hand')
    held.forEach((s, k) => {
      const [dx, y, dz] = heap(k, held.length, 7, () => 0)
      send(s, new THREE.Vector3(x + dx * 0.85, CARRY + y, z + dz * 0.85), 0, dur)
    })
  }

  /* ── moving ── */
  const matrix = new THREE.Matrix4()
  const one = new THREE.Vector3(1, 1, 1)
  function step(now: number) {
    let busy = false
    seeds.forEach((s, k) => {
      const m = s.move
      if (m) {
        const t = Math.min(1, Math.max(0, (now - m.at) / m.dur))
        const e = t * t * (3 - 2 * t)
        s.p.lerpVectors(m.from, m.to, e)
        // let go of: it falls faster and faster
        if (m.drop) s.p.y = m.from.y + (m.to.y - m.from.y) * t * t
        s.p.y += m.arc * 4 * t * (1 - t)
        if (t === 1) s.move = null
        else busy = true
      }
      mesh.setMatrixAt(k, matrix.compose(s.p, s.turn, one))
    })
    mesh.instanceMatrix.needsUpdate = true
    return busy
  }

  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const hit = new THREE.Vector3()
  let shown: View | null = null
  let marks: Marks = { legal: [], hover: null, last: null, focus: null }

  const paintRings = () => {
    const v = shown
    if (!v) return
    rings.forEach((r, i) => {
      const { x, z } = place(i)
      r.position.set(x, 0.012, z)
      const colour = v.taking.includes(i) ? SEAT_COLOUR[v.taker] : v.lit === i ? '#ffffff' : v.from === i ? '#2a1408' : marks.hover === i && marks.legal.includes(i) ? '#ffffff' : marks.legal.includes(i) ? GOLD : marks.last === i ? '#e8c79a' : null
      r.visible = !!colour
      if (colour) (r.material as THREE.MeshBasicMaterial).color.set(colour)
      r.scale.setScalar(v.taking.includes(i) || (marks.hover === i && marks.legal.includes(i)) ? 1.06 : 1)
    })
    focus.visible = marks.focus !== null
    if (marks.focus !== null) {
      const { x, z } = place(marks.focus)
      focus.position.set(x, 0.014, z)
    }
  }
  /** everything where it belongs, at once */
  const lay = (v: View) => {
    let k = 0
    const fill = (home: number | 's0' | 's1', n: number) => {
      for (let i = 0; i < n && k < SEEDS; i++, k++) {
        const s = seeds[k]
        s.home = home
        s.move = null
        s.p.copy(spot(home, i, n))
      }
    }
    v.pits.forEach((n, i) => fill(i, n))
    fill('s0', v.stores[0])
    fill('s1', v.stores[1])
  }

  return {
    set(v) {
      const first = !shown
      if (first || v.bottom !== bottom) {
        bottom = v.bottom
        edges[0].color.set(SEAT_COLOUR[bottom])
        edges[1].color.set(SEAT_COLOUR[1 - bottom])
        rims[0].color.set(SEAT_COLOUR[bottom])
        rims[1].color.set(SEAT_COLOUR[1 - bottom])
        labels.forEach((m, k) => {
          const { x, z } = place(k)
          m.position.set(x, 0.012, z > 0 ? 1.22 : -1.22)
        })
        shown = null
      }
      const had = shown
      shown = v
      const total = v.pits.reduce((a, b) => a + b, 0) + v.stores[0] + v.stores[1]
      const lifting = v.from !== null && had?.from !== v.from
      // a fresh board, or one we never saw being played: just set it out
      const odd = !had || total > SEEDS || (v.from === null && total !== SEEDS)
      if (odd) lay(v)
      else {
        const targets: [number | 's0' | 's1', number][] = [...v.pits.map((n, i) => [i, n] as [number, number]), ['s0', v.stores[0]], ['s1', v.stores[1]]]
        // what has to leave where it is goes into the hand (a sowing), or straight to where it's wanted
        const spare: Seed[] = at('hand')
        const left = new Set<Home>()
        for (const [home, n] of targets) {
          const here = at(home)
          if (here.length > n) {
            spare.push(...here.slice(n))
            left.add(home)
          }
        }
        // the lowest in the hand goes first
        const fresh = new Set<Seed>()
        for (const [home, n] of targets) {
          const need = n - at(home).length
          for (let i = 0; i < need; i++) {
            const s = spare.shift()
            if (!s) break
            s.home = home
            fresh.add(s)
          }
        }
        for (const s of spare) s.home = 'hand'
        for (const [home] of targets) {
          if (![...fresh].some((s) => s.home === home) && !(left.has(home) && v.from !== home)) continue
          const store = typeof home === 'string'
          settle(home, (s) => fresh.has(s), (s, to, k) => (store ? send(s, to, 1.5, 430, k * 45) : send(s, to, 0, 120, 0, true)))
        }
        if (v.from !== null && at('hand').length) {
          let next = ((v.lit ?? v.from) + 1) % PITS
          if (next === v.from) next = (next + 1) % PITS
          lift(next, lifting ? 190 : 130)
        }
      }
      write(v.pits)
      paintRings()
      if (first) stage.enter([-8, 4.2, 13], [1, 0.4, -3], 2300)
      wake()
    },
    mark(m) {
      marks = m
      paintRings()
      wake()
    },
    pick(x, y) {
      if (!stage.point(x, y).intersectPlane(ground, hit)) return null
      let best: number | null = null
      let near = 0.62
      for (let i = 0; i < PITS; i++) {
        const c = place(i)
        const d = Math.hypot(hit.x - c.x, hit.z - c.z)
        if (d < near) (near = d), (best = i)
      }
      return best
    },
    where(i) {
      const { x, z } = place(i)
      return stage.onPage(new THREE.Vector3(x, 0, z))
    },
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
