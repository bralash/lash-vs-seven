import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Seat } from '../../../lobby/rooms'
import { createStage } from '../../../match/board3d/stage'
import { colOf, rowOf, wallOf } from '../engine'
import { COLOUR, makeGoat } from './goat'
import { buildPlot, wallShape } from './plot'

/*
 * Two goats on a building plot, each after the vegetables at the far end; the walls are real ones, carried
 * over from your own stack. It draws, animates and says where a finger is; the page owns the rules.
 */

export type Noise = 'step' | 'wall' | 'home'
export interface Position {
  /** another match starts afresh, with nothing carried over the board */
  match: number
  pos: [number, number]
  walls: number[]
  left: [number, number]
  /** seen from seat 1's side */
  flipped: boolean
  winner: Seat | null
}
export interface Marks {
  seat: Seat
  /** squares that can be stepped to */
  targets: number[]
  ghost: { down: boolean; at: number; bad: boolean } | null
  /** the way home for whoever the wall is meant for */
  trail: { seat: Seat; squares: number[] } | null
}
export interface QuoridorScene {
  set(p: Position): void
  mark(m: Marks): void
  /** where a point on the page falls on the board: columns and rows from its middle */
  at(x: number, y: number): { x: number; z: number } | null
  where(i: number): { x: number; y: number }
  stats(): { drawn: number; level: number; ms: number }
  dispose(): void
}

const ease = (k: number) => k * k * (3 - 2 * k)
const clamp = (k: number) => Math.min(1, Math.max(0, k))
const TOP = 0.03

interface Wall {
  g: THREE.Group
  to: THREE.Vector3
  turn: number
  move: { p: THREE.Vector3; turn: number; at: number } | null
}

export async function createQuoridorScene(host: HTMLElement, onFail: () => void, onNoise: (n: Noise) => void, N: number): Promise<QuoridorScene> {
  /** the middle of the last row and column; where the vegetable beds lie; a side's row of spare walls */
  const END = (N - 1) / 2
  const BED = N / 2 + 0.55
  const ROW = N === 9 ? 5 : 3
  const corners = [-1, 1].flatMap((s) => [new THREE.Vector3(s * (N / 2 + 0.22), 0, BED + 0.95), new THREE.Vector3(s * (N / 2 + 0.2), 0.3, -BED - 0.45), new THREE.Vector3(s * 3, 0.5, -BED - 1.05)])
  const stage = await createStage(host, onFail, { background: '#e9b98a', fog: [30, 62], exposure: 0.92, environment: 0.3, from: [0, 2.05, 1], fromWide: [0, 1.18, 1], corners }, step)
  const { calm, scene, keep, wake } = stage
  buildPlot(stage, N)

  /* ── paving ── */
  const slab = keep(new RoundedBoxGeometry(0.84, 0.12, 0.84, 2, 0.035))
  const slabs = keep(new THREE.InstancedMesh(slab, keep(new THREE.MeshStandardMaterial({ roughness: 0.9 })), N * N))
  const o = new THREE.Object3D()
  const tint = new THREE.Color()
  let seed = 9
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < N * N; i++) {
    o.position.set(colOf(i, N) - END, TOP - 0.06 + (rnd() - 0.5) * 0.012, rowOf(i, N) - END)
    o.rotation.set(0, (rnd() - 0.5) * 0.02, 0)
    o.updateMatrix()
    slabs.setMatrixAt(i, o.matrix)
    slabs.setColorAt(i, tint.set('#cda574').offsetHSL((rnd() - 0.5) * 0.014, 0, (rnd() - 0.5) * 0.06))
  }
  slabs.receiveShadow = slabs.castShadow = true
  scene.add(slabs)
  /** a painted kerb along each vegetable bed: the colour of the goat it's waiting for */
  const kerbs = ([0, 1] as const).map((s) => {
    const m = new THREE.Mesh(keep(new RoundedBoxGeometry(N + 0.3, 0.16, 0.13, 2, 0.03)), keep(new THREE.MeshStandardMaterial({ color: COLOUR[s], roughness: 0.7 })))
    m.castShadow = m.receiveShadow = true
    scene.add(m)
    return m
  })

  /* ── what can be done ── */
  const flat = (geo: THREE.BufferGeometry, color: string, opacity = 1) => {
    const m = new THREE.Mesh(keep(geo.rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })))
    m.visible = false
    scene.add(m)
    return m
  }
  const round = (r: number) => {
    const s = new THREE.Shape()
    const w = 0.4
    s.moveTo(-w + r, -w)
    s.absarc(w - r, -w + r, r, -Math.PI / 2, 0)
    s.absarc(w - r, w - r, r, 0, Math.PI / 2)
    s.absarc(-w + r, w - r, r, Math.PI / 2, Math.PI)
    s.absarc(-w + r, -w + r, r, Math.PI, Math.PI * 1.5)
    return s
  }
  const lit = Array.from({ length: 5 }, () => ({ pad: flat(new THREE.ShapeGeometry(round(0.09), 5), '#fff', 0.8), dot: flat(new THREE.CircleGeometry(0.15, 24), '#fff') }))
  const crumbs = Array.from({ length: 48 }, () => flat(new THREE.CircleGeometry(0.1, 16), '#fff', 0.95))
  const feet = ([0, 1] as const).map((s) => {
    const m = flat(new THREE.CircleGeometry(0.41, 32), COLOUR[s], 0.5)
    m.visible = true
    return m
  })

  /* ── walls ── */
  const blocks = keep(wallShape())
  const cap = keep(new THREE.BoxGeometry(1.8, 0.07, 0.19).translate(0, 0.47, 0))
  const cement = keep(new THREE.MeshStandardMaterial({ color: '#c9c1b5', roughness: 0.95 }))
  const coats = COLOUR.map((color) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.6 })))
  const build = (mats: [THREE.Material, THREE.Material]) => {
    const g = new THREE.Group()
    for (const [geo, m] of [[blocks, mats[0]], [cap, mats[1]]] as const) {
      const x = new THREE.Mesh(geo, m)
      x.castShadow = x.receiveShadow = true
      g.add(x)
    }
    scene.add(g)
    return g
  }
  const wallMats = (s: number): [THREE.Material, THREE.Material] => [cement, coats[s]]
  const ghostMat = keep(new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.82, roughness: 0.6 }))
  const ghost = build([ghostMat, ghostMat])
  ghost.visible = false
  const walls = new Map<number, Wall>()
  /** the ones each side still has, laid out beyond the vegetables */
  const spare = ([0, 1] as const).map((s) => Array.from({ length: 10 }, () => build(wallMats(s))))
  const spareAt = (near: boolean, k: number) => new THREE.Vector3(((k % ROW) - (ROW - 1) / 2) * 1.9, 0, (near ? 1 : -1) * (BED + (k < ROW ? 0.66 : 0.92)))

  /* ── dust when a wall lands ── */
  const puffs = Array.from({ length: 14 }, (_, k) => {
    const m = new THREE.Mesh(keep(new THREE.SphereGeometry(0.13, 7, 5)), keep(new THREE.MeshStandardMaterial({ color: '#dca877', transparent: true, opacity: 0, roughness: 1, depthWrite: false })))
    m.visible = false
    scene.add(m)
    return { m, a: (k / 14) * Math.PI * 2 }
  })
  let dust: { at: number; g: THREE.Group } | null = null

  /* ── goats ── */
  const goats = ([0, 1] as const).map((s) => {
    const { g, body, head } = makeGoat(keep, s)
    g.scale.setScalar(1.38)
    scene.add(g)
    return { g, body, head, sq: -1, face: 0, move: null as { from: THREE.Vector3; to: THREE.Vector3; at: number; dur: number; up: number; turn: number; home: boolean } | null }
  })
  let eating: { g: (typeof goats)[number]; at: number } | null = null
  let cur: Position | null = null

  const spot = (i: number) => {
    const d = cur?.flipped ? N * N - 1 - i : i
    return new THREE.Vector3(colOf(d, N) - END, TOP, rowOf(d, N) - END)
  }
  const wallSpot = (at: number) => {
    const g = N - 1
    const a = cur?.flipped ? g * g - 1 - at : at
    return new THREE.Vector3((a % g) - END + 0.5, 0.01, Math.floor(a / g) - END + 0.5)
  }
  const short = (from: number, to: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from))

  function step(now: number) {
    let busy = false
    for (const w of walls.values()) {
      const m = w.move
      if (!m) continue
      busy = true
      const k = clamp((now - m.at) / 520)
      const over = ease(clamp(k / 0.78))
      w.g.position.lerpVectors(m.p, w.to, over)
      w.g.position.y = k < 0.6 ? THREE.MathUtils.lerp(m.p.y, 1.5, Math.sin((k / 0.6) * (Math.PI / 2))) : THREE.MathUtils.lerp(1.5, w.to.y, ((k - 0.6) / 0.4) ** 2)
      w.g.rotation.y = THREE.MathUtils.lerp(m.turn, w.turn, over)
      if (k === 1) {
        w.move = null
        onNoise('wall')
        stage.shake(0.07)
        dust = { at: now, g: w.g }
      }
    }
    if (dust) {
      const k = (now - dust.at) / 620
      for (const { m, a } of puffs) {
        m.visible = k < 1
        const out = 0.1 + 0.4 * Math.sqrt(clamp(k))
        const x = Math.cos(a) * (0.85 + out * 0.4)
        const z = Math.sin(a) * out
        const t = dust.g.rotation.y
        m.position.set(dust.g.position.x + x * Math.cos(t) + z * Math.sin(t), 0.06 + k * 0.16, dust.g.position.z - x * Math.sin(t) + z * Math.cos(t))
        m.scale.setScalar(0.5 + k * 0.9)
        ;(m.material as THREE.MeshStandardMaterial).opacity = 0.6 * (1 - clamp(k)) ** 1.5
      }
      if (k >= 1) dust = null
      else busy = true
    }
    goats.forEach((a, s) => {
      const m = a.move
      if (m) {
        busy = true
        const k = clamp((now - m.at) / m.dur)
        const e = ease(k)
        a.g.position.lerpVectors(m.from, m.to, e)
        a.g.position.y += Math.sin(Math.PI * e) * m.up
        a.g.rotation.y = THREE.MathUtils.lerp(m.turn, a.face, clamp(k * 2.4))
        a.body.rotation.x = Math.sin(Math.PI * 2 * e) * 0.2
        if (k === 1) {
          a.move = null
          a.body.rotation.x = 0
          onNoise(m.home ? 'home' : 'step')
          if (m.home) eating = { g: a, at: now }
        }
      }
      feet[s].position.set(a.g.position.x, TOP + 0.006, a.g.position.z)
    })
    if (eating && !calm) {
      // head down in the vegetables
      const t = (now - eating.at) / 1000
      eating.g.head.rotation.x = -Math.min(1, t * 3) * (0.75 + Math.sin(t * 9) * 0.12)
      busy = true
    }
    return busy
  }

  return {
    set(p) {
      const now = performance.now()
      const before = cur
      cur = p
      const live = !!before && before.match === p.match && before.flipped === p.flipped && !calm
      kerbs.forEach((m, s) => m.position.set(0, 0.01, ((s === 0) !== p.flipped ? -1 : 1) * (BED - 0.49)))
      // walls: new ones come off their owner's stack
      for (const [code, w] of walls)
        if (!p.walls.includes(code)) {
          scene.remove(w.g)
          walls.delete(code)
        }
      for (const code of p.walls) {
        const { seat, down, at } = wallOf(code)
        let w = walls.get(code)
        if (!w) {
          w = { g: build(wallMats(seat)), to: new THREE.Vector3(), turn: 0, move: null }
          walls.set(code, w)
          if (live) w.move = { p: spareAt((seat === 0) !== p.flipped, p.left[seat]), turn: 0, at: now }
        }
        w.to.copy(wallSpot(at))
        w.turn = down ? Math.PI / 2 : 0
        if (!w.move) {
          w.g.position.copy(w.to)
          w.g.rotation.y = w.turn
        }
      }
      spare.forEach((list, s) =>
        list.forEach((g, k) => {
          g.visible = k < p.left[s]
          g.position.copy(spareAt((s === 0) !== p.flipped, k))
        }),
      )
      goats.forEach((a, s) => {
        const home = (s === 0) !== p.flipped ? 0 : Math.PI
        const sq = p.pos[s]
        if (a.sq === sq && live) return
        const to = spot(sq)
        const won = p.winner === s
        if (won) to.z += ((s === 0) !== p.flipped ? -1 : 1) * 0.42
        if (live && a.sq >= 0) {
          const from = a.g.position.clone()
          const far = Math.hypot(to.x - from.x, to.z - from.z)
          const turn = a.g.rotation.y
          a.face = short(turn, Math.atan2(from.x - to.x, from.z - to.z))
          a.move = { from, to, at: now, dur: 270 + far * 110, up: far > 1.3 && !won ? 1 : 0.3, turn, home: won }
        } else {
          a.move = null
          a.g.position.copy(to)
          a.g.rotation.y = a.face = home
          a.head.rotation.x = 0
        }
        a.sq = sq
      })
      if (p.winner === null) {
        if (eating) eating.g.head.rotation.x = 0
        eating = null
      }
      wake()
    },
    mark(m) {
      lit.forEach(({ pad, dot }, k) => {
        const i = m.targets[k]
        pad.visible = dot.visible = i !== undefined
        if (i === undefined) return
        pad.position.copy(spot(i)).y = TOP + 0.004
        dot.position.copy(pad.position).y = TOP + 0.01
        ;(pad.material as THREE.MeshBasicMaterial).color.set('#fff3cf')
        ;(dot.material as THREE.MeshBasicMaterial).color.set(COLOUR[m.seat])
      })
      crumbs.forEach((c, k) => {
        const i = m.trail?.squares[k]
        c.visible = i !== undefined
        if (i === undefined) return
        c.position.copy(spot(i)).y = TOP + 0.012
        ;(c.material as THREE.MeshBasicMaterial).color.set(COLOUR[m.trail!.seat])
      })
      ghost.visible = !!m.ghost
      if (m.ghost) {
        ghost.position.copy(wallSpot(m.ghost.at)).y = 0.16
        ghost.rotation.y = m.ghost.down ? Math.PI / 2 : 0
        ghostMat.color.set(m.ghost.bad ? '#8b2017' : COLOUR[m.seat])
        ghostMat.opacity = m.ghost.bad ? 0.5 : 0.85
      }
      wake()
    },
    at(x, y) {
      const r = stage.point(x, y)
      if (r.direction.y > -0.01) return null
      const k = (TOP - r.origin.y) / r.direction.y
      return { x: r.origin.x + r.direction.x * k, z: r.origin.z + r.direction.z * k }
    },
    where: (i) => stage.onPage(spot(i)),
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
