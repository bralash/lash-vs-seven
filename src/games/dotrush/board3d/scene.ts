import * as THREE from 'three'
import type { Seat } from '../../../lobby/rooms'
import { createStage } from '../../../match/board3d/stage'
import { CELLS, COLOURS, HUES, SIZE, colOf, inside, loopAt, outcome, rowOf, type Dot } from '../engine'
import { CALICO, RIM, TRAY, buildStall } from './stall'

/*
 * The dots as glass beads in the seller's tray. A line is a thread pulled through them; what it takes flies off to
 * your string on the calico, where your rival's beads are arriving too, so the race lies on the table.
 *
 * Nothing here holds the game up: the match hands over the board as it stands after each line, beads are matched by
 * their ids, and a finger is read against the board, never against where a bead has got to.
 */

export interface Tray {
  /** one game: another key is another board */
  key: string
  /** none during the countdown: nobody gets an early look */
  dots: Dot[] | null
  /** your last line, for how its beads leave */
  last: number[] | null
  /** the colours each seat has taken, in order */
  haul: [number[], number[]]
  me: Seat
  winner: Seat | -1 | null
}
export type Noise = 'spill' | 'burst'
export interface BeadScene {
  set(t: Tray): void
  /** the line under the finger */
  mark(path: number[]): void
  /** the loose end of the thread: a point on the page, or nothing */
  pull(to: { x: number; y: number } | null): void
  /** a point on the page in squares of the board: (0.5, 0.5) is the middle of the first */
  at(x: number, y: number): { x: number; y: number }
  where(i: number): { x: number; y: number }
  stats(): { drawn: number; level: number; ms: number }
  dispose(): void
}

const CELL = (TRAY * 2) / SIZE
/** half a bead's height */
const R = 0.45
/** the strings: beads to a row, rows to a layer */
const ROW = 16
export const ROWS = 6
const SMALL = 0.255
/** most beads of one colour the two strings can hold */
const MOST = 420

const home = (i: number) => ({ x: (colOf(i) + 0.5) * CELL - TRAY, z: (rowOf(i) + 0.5) * CELL - TRAY })
/** where bead `k` of a string lies: along the rows and back, then a second layer on top */
function onString(s: Seat, k: number) {
  const layer = Math.floor(k / (ROW * ROWS))
  const n = k % (ROW * ROWS)
  const row = Math.floor(n / ROW)
  const along = row % 2 ? ROW - 1 - (n % ROW) : n % ROW
  return { x: (s ? CALICO.x : -CALICO.x) + (along - (ROW - 1) / 2) * SMALL, y: -0.225 + SMALL * (0.45 + layer * 0.8), z: CALICO.z - CALICO.d / 2 + 0.1 + ((row + 0.5) / ROWS) * (CALICO.d - 0.2) }
}

interface Bead {
  m: THREE.Mesh
  id: number
  c: number
  cell: number
  x: number
  y: number
  z: number
  yaw: number
  roll: number
  lift: number
  job: { at: number; dur: number; x: number; y: number; z: number; drop: boolean } | null
}
interface Flight {
  m: THREE.Mesh
  at: number
  dur: number
  from: THREE.Vector3
  size: number
  arc: number
  s: Seat
  k: number
  c: number
}

/** each colour has its own pattern too, so they can be told apart without it */
function glaze(g: CanvasRenderingContext2D, c: number, W: number, H: number) {
  g.fillStyle = HUES[c]
  g.fillRect(0, 0, W, H)
  const band = (y: number, h: number, col: string) => ((g.fillStyle = col), g.fillRect(0, y * H, W, h * H))
  const spots = (n: number, y: number, r: number, col: string) => {
    g.fillStyle = col
    for (let k = 0; k < n; k++) {
      g.beginPath()
      g.arc(((k + 0.5) / n) * W, y * H, r, 0, 7)
      g.fill()
    }
  }
  if (c === 0) band(0.44, 0.12, '#fff3dc')
  if (c === 1) spots(7, 0.5, 13, '#a3380f')
  if (c === 2) {
    g.strokeStyle = '#ffe27a'
    g.lineWidth = 10
    g.beginPath()
    for (let k = 0; k <= 16; k++) g.lineTo((k / 16) * W, (k % 2 ? 0.38 : 0.62) * H)
    g.stroke()
  }
  if (c === 3) {
    spots(6, 0.5, 21, '#fffaf0')
    spots(6, 0.5, 10, '#16256e')
  }
  if (c === 4) {
    band(0.33, 0.07, '#ffd9f3')
    band(0.6, 0.07, '#ffd9f3')
  }
}

export async function createBeadScene(host: HTMLElement, onFail: () => void, noise: (n: Noise) => void): Promise<BeadScene> {
  const corners: THREE.Vector3[] = []
  for (const x of [-TRAY - RIM, TRAY + RIM]) corners.push(new THREE.Vector3(x, 0, TRAY + RIM), new THREE.Vector3(x, 0, CALICO.z - CALICO.d / 2))
  const stage = await createStage(host, onFail, { background: '#e09a2c', fog: [45, 90], exposure: 0.74, environment: 0.3, from: [0, 1, 0.16], fromWide: [0, 1, 0.34], corners }, step)
  const { calm, scene, keep, sheet, wake } = stage
  buildStall(stage, ROWS)

  /* ── the beads ── */
  // a fat barrel with a hole through it, lying on its side
  const barrel = keep(new THREE.LatheGeometry([[0.13, -0.3], [0.17, -0.38], [0.3, -0.4], [0.41, -0.3], [0.455, -0.12], [0.455, 0.12], [0.41, 0.3], [0.3, 0.4], [0.17, 0.38], [0.13, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)), 28).rotateZ(Math.PI / 2))
  const tiny = keep(new THREE.LatheGeometry([[0.1, -0.44], [0.36, -0.4], [0.47, -0.16], [0.47, 0.16], [0.36, 0.4], [0.1, 0.44]].map(([x, y]) => new THREE.Vector2(x, y)), 12).rotateZ(Math.PI / 2))
  const glass = Array.from({ length: COLOURS }, (_, c) => {
    const { g, t } = sheet(512, 256)
    glaze(g, c, 512, 256)
    return keep(new THREE.MeshStandardMaterial({ map: t, roughness: 0.22, envMapIntensity: 1.5 }))
  })
  const plain = HUES.map((h) => keep(new THREE.MeshStandardMaterial({ color: h, roughness: 0.3, envMapIntensity: 1.2 })))
  const hot = keep(new THREE.MeshStandardMaterial({ color: '#1d1716', roughness: 0.35, emissive: '#ff4d00', emissiveIntensity: 0.4 }))

  const beads = new Map<number, Bead>()
  const flights: Flight[] = []
  const place = (b: Bead) => {
    b.m.position.set(b.x, b.y + b.lift + R, b.z)
    b.m.rotation.set(b.roll, b.yaw, 0, 'YXZ')
    b.m.scale.setScalar(1 + b.lift * 0.28)
  }
  const add = (d: Dot, cell: number): Bead => {
    const m = new THREE.Mesh(barrel, glass[d.c])
    m.castShadow = m.receiveShadow = true
    scene.add(m)
    const b: Bead = { m, id: d.id, c: d.c, cell, ...home(cell), y: 0, yaw: (((d.id * 7919) % 17) - 8) * 0.03, roll: d.id * 1.7, lift: 0, job: null }
    beads.set(d.id, b)
    place(b)
    return b
  }

  /* ── the strings: one mesh a colour, for both players ── */
  const strung = plain.map((mat) => {
    const m = new THREE.InstancedMesh(tiny, mat, MOST)
    m.count = 0
    m.castShadow = true
    m.frustumCulled = false
    scene.add(keep(m))
    return m
  })
  const lying: [{ k: number; c: number; slot: number }[], { k: number; c: number; slot: number }[]] = [[], []]
  const mat4 = new THREE.Matrix4()
  const lie = (s: Seat, k: number, slot: number, c: number, up = 0) => {
    const p = onString(s, k)
    strung[c].setMatrixAt(slot, mat4.makeScale(SMALL, SMALL, SMALL).setPosition(p.x, p.y + up, p.z))
    strung[c].instanceMatrix.needsUpdate = true
  }
  const land = (s: Seat, k: number, c: number) => {
    const slot = strung[c].count
    if (slot >= MOST) return
    strung[c].count++
    lying[s].push({ k, c, slot })
    lie(s, k, slot, c)
  }

  /* ── the thread ── */
  const cotton = keep(new THREE.MeshStandardMaterial({ color: '#fff6e2', roughness: 0.8, emissive: '#fff6e2', emissiveIntensity: 0.25 }))
  const length = keep(new THREE.CylinderGeometry(0.085, 0.085, 1, 8).rotateX(Math.PI / 2))
  const threads = Array.from({ length: CELLS + 1 }, () => {
    const m = new THREE.Mesh(length, cotton)
    m.visible = false
    scene.add(m)
    return m
  })
  const LIFT = 0.3
  const eyeOf = (i: number) => new THREE.Vector3(home(i).x, R + LIFT, home(i).z)
  const stretch = (m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) => {
    const d = a.distanceTo(b)
    m.visible = d > 0.05
    m.position.lerpVectors(a, b, 0.5)
    m.lookAt(b)
    m.scale.set(1, 1, Math.max(d, 0.01))
  }

  /* a closed loop: the inside of the tray's rim lights up in its colour */
  const glow = keep(new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }))
  const edge = new THREE.Group()
  for (const s of [-1, 1]) {
    for (const turned of [false, true]) {
      const m = new THREE.Mesh(keep(new THREE.BoxGeometry(turned ? 0.12 : TRAY * 2, 0.04, turned ? TRAY * 2 : 0.12)), glow)
      m.position.set(turned ? s * (TRAY - 0.06) : 0, 0.03, turned ? 0 : s * (TRAY - 0.06))
      edge.add(m)
    }
  }
  edge.visible = false
  scene.add(edge)

  /* a bomb going off: a ring of light opening over the tray */
  const blasts = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(keep(new THREE.RingGeometry(0.55, 1, 40).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, depthWrite: false, toneMapped: false })))
    m.visible = false
    scene.add(m)
    return { m, at: 0 }
  })

  /* ── what's going on ── */
  let known: Tray | null = null
  let path: number[] = []
  let ring = -1
  let bombs = new Set<number>()
  let end: THREE.Vector3 | null = null
  let cheer: { s: Seat; at: number } | null = null
  /** beads of each haul that are on their string or on their way */
  const sent = [0, 0]

  const clear = () => {
    for (const b of beads.values()) scene.remove(b.m)
    beads.clear()
    for (const f of flights) scene.remove(f.m)
    flights.length = 0
    for (const m of strung) m.count = 0
    lying[0] = []
    lying[1] = []
    sent[0] = sent[1] = 0
    cheer = null
  }
  const drop = (b: Bead, at: number, dur: number, from: number) => {
    b.y = from
    b.job = { at, dur, x: b.x, y: from, z: b.z, drop: true }
    b.m.visible = false
  }
  const fly = (m: THREE.Mesh, s: Seat, k: number, c: number, at: number, dur: number, arc: number) => flights.push({ m, at, dur, from: m.position.clone(), size: m.scale.x, arc, s, k, c })

  function deal(dots: Dot[], poured: boolean) {
    const now = performance.now()
    dots.forEach((d, i) => {
      const b = add(d, i)
      // the bottom row first, all of it down in well under half a second: the clock's running
      if (poured && !calm) drop(b, now + (SIZE - 1 - rowOf(i)) * 32 + colOf(i) * 9, 270, 5)
    })
    if (poured) noise('spill')
  }

  /** the beads your line took leave, the rest roll down, new ones drop in */
  function play(t: Tray, was: Dot[]) {
    const dots = t.dots!
    const now = performance.now()
    const stay = new Set(dots.map((d) => d.id))
    const took = t.last ? outcome(was, t.last) : null
    const order = took ? took.gone.map((i) => was[i].id) : []
    const left = [...new Set([...order, ...beads.keys()])].filter((id) => beads.has(id) && !stay.has(id))
    const gap = Math.min(26, 320 / Math.max(1, left.length))
    const mine = t.haul[t.me]
    left.forEach((id, n) => {
      const b = beads.get(id)!
      beads.delete(id)
      b.m.visible = true
      b.m.material = glass[b.c]
      const k = sent[t.me]
      if (k >= mine.length) return void scene.remove(b.m)
      sent[t.me]++
      fly(b.m, t.me, k, mine[k], now + n * gap, 430, took?.bombs.length ? 2.6 : 1.3)
    })
    if (took?.bombs.length) {
      took.bombs.slice(0, blasts.length).forEach((i, n) => {
        blasts[n].at = now + n * 60
        blasts[n].m.position.set(home(i).x, R * 2, home(i).z)
      })
      stage.shake(0.14)
      noise('burst')
    }
    dots.forEach((d, i) => {
      const b = beads.get(d.id)
      if (!b) {
        const fresh = add(d, i)
        if (!calm) drop(fresh, now + 110 + (SIZE - 1 - rowOf(i)) * 22, 280, 4.5)
        return
      }
      if (b.cell === i) return
      const rows = Math.abs(rowOf(i) - rowOf(b.cell)) + Math.abs(colOf(i) - colOf(b.cell))
      b.cell = i
      b.job = { at: now + 60, dur: calm ? 1 : 130 + rows * 38, x: b.x, y: b.y, z: b.z, drop: false }
    })
  }

  /** the other side's beads come in over the far edge */
  function theirs(t: Tray, s: Seat) {
    const now = performance.now()
    const n = t.haul[s].length - sent[s]
    for (let j = 0; j < n; j++) {
      const k = sent[s]++
      const m = new THREE.Mesh(barrel, glass[t.haul[s][k]])
      m.castShadow = true
      m.position.set((s ? 1 : -1) * (3 + (j % 4) * 0.5), 2.5, CALICO.z - 5)
      m.visible = false
      scene.add(m)
      fly(m, s, k, t.haul[s][k], now + j * Math.min(45, 500 / n), 480, 0.8)
    }
  }

  const spot = new THREE.Vector3()
  function step(now: number) {
    let busy = false
    const lit = new Set(path)
    const loopColour = ring >= 0 && known?.dots ? known.dots[path[0]].c : -1
    for (const b of beads.values()) {
      let moved = false
      if (b.job) {
        const j = b.job
        const k = Math.min(1, (now - j.at) / j.dur)
        busy = moved = true
        if (k >= 0) {
          b.m.visible = true
          const to = home(b.cell)
          const e = k * k
          const z = j.z + (to.z - j.z) * e
          b.roll += (z - b.z) / R
          b.x = j.x + (to.x - j.x) * e
          b.z = z
          // down, and one small bounce
          b.y = j.drop ? (k < 0.72 ? j.y * (1 - (k / 0.72) ** 2) : 0.3 * Math.sin(((k - 0.72) / 0.28) * Math.PI)) : j.y * (1 - e)
          if (k === 1) {
            b.job = null
            b.y = 0
          }
        }
      }
      const on = lit.has(b.cell) || b.c === loopColour
      const want = on ? LIFT : 0
      if (Math.abs(b.lift - want) > 0.004) {
        b.lift += (want - b.lift) * (calm ? 1 : 0.42)
        busy = moved = true
      } else if (b.lift !== want) {
        b.lift = want
        moved = true
      }
      // a bead on the thread turns so the thread runs through its hole
      const at = path.indexOf(b.cell)
      if (at >= 0 && path.length > 1) {
        const [p, q] = [home(path[Math.max(0, at - 1)]), home(path[Math.min(path.length - 1, at + 1)])]
        let turn = Math.atan2(-(q.z - p.z), q.x - p.x)
        while (turn - b.yaw > Math.PI / 2) turn -= Math.PI
        while (turn - b.yaw < -Math.PI / 2) turn += Math.PI
        if (Math.abs(turn - b.yaw) > 0.01) {
          b.yaw += (turn - b.yaw) * (calm ? 1 : 0.4)
          busy = moved = true
        }
      }
      const armed = bombs.has(b.cell)
      const mat = armed ? hot : glass[b.c]
      if (b.m.material !== mat) b.m.material = mat
      if (moved) place(b)
      if (armed && !calm) b.m.scale.setScalar(1.06 + Math.sin(now * 0.02) * 0.1)
      else if (b.m.scale.x > 1 && !b.lift) b.m.scale.setScalar(1)
      if (loopColour >= 0 && on && !calm) {
        b.m.position.y += Math.sin(now * 0.014 + b.cell) * 0.07
        busy = true
      }
    }
    if (bombs.size) {
      hot.emissiveIntensity = calm ? 0.4 : 0.32 + Math.sin(now * 0.02) * 0.3
      if (!calm) busy = true
    }

    for (let n = flights.length - 1; n >= 0; n--) {
      const f = flights[n]
      busy = true
      const k = calm ? 1 : Math.min(1, (now - f.at) / f.dur)
      if (k < 0) continue
      f.m.visible = true
      const to = onString(f.s, f.k)
      const e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2
      spot.set(to.x, to.y, to.z)
      f.m.position.lerpVectors(f.from, spot, e)
      f.m.position.y += f.arc * 4 * k * (1 - k)
      f.m.rotation.x += 0.3
      f.m.scale.setScalar(f.size + (SMALL - f.size) * e)
      if (k === 1) {
        scene.remove(f.m)
        flights.splice(n, 1)
        land(f.s, f.k, f.c)
      }
    }

    for (const b of blasts) {
      const k = b.at ? (now - b.at) / 420 : 1
      b.m.visible = b.at > 0 && k >= 0 && k < 1
      if (k >= 1) b.at = 0
      else {
        busy = true
        b.m.scale.setScalar(0.5 + Math.max(0, k) * 3)
        ;(b.m.material as THREE.MeshBasicMaterial).opacity = 1 - Math.max(0, k)
      }
    }

    // the winner's string ripples
    if (cheer) {
      const t = now - cheer.at
      const done = t > 1500
      for (const b of lying[cheer.s]) lie(cheer.s, b.k, b.slot, b.c, done ? 0 : Math.max(0, Math.sin(t * 0.009 - (b.k % ROW) * 0.32)) * 0.32 * Math.min(1, t / 200))
      if (done) cheer = null
      else busy = true
    }

    /* the thread follows the lifted beads */
    const loose = end && ring < 0 && path.length ? end : null
    threads.forEach((m, n) => {
      if (n < path.length - 1) stretch(m, eyeOf(path[n]), eyeOf(path[n + 1]))
      else if (n === path.length - 1 && loose) stretch(m, eyeOf(path[n]), loose)
      else m.visible = false
    })
    edge.visible = ring >= 0
    return busy
  }

  const top = new THREE.Plane(new THREE.Vector3(0, 1, 0), -R)
  const hit = new THREE.Vector3()
  const touch = (x: number, y: number) => (stage.point(x, y).intersectPlane(top, hit) ? hit : null)

  await stage.warm()
  return {
    set(t) {
      const was = known
      known = t
      if (!was || was.key !== t.key) {
        clear()
        // beads already strung (you came back to a game) are just there
        for (const s of [0, 1] as Seat[]) t.haul[s].forEach((c, k) => land(s, k, c))
        sent[0] = t.haul[0].length
        sent[1] = t.haul[1].length
        if (t.dots) deal(t.dots, !was || !sent[t.me])
        if (!was) stage.enter([4, 14, 10], [0, 0, -0.6], 1500)
      } else {
        if (t.dots && !was.dots) deal(t.dots, true)
        else if (t.dots && was.dots && t.dots !== was.dots) play(t, was.dots)
        theirs(t, (1 - t.me) as Seat)
      }
      if (t.winner !== null && t.winner !== -1 && was && was.winner === null && !calm) cheer = { s: t.winner, at: performance.now() + 350 }
      wake()
    },
    mark(p) {
      path = p
      ring = known?.dots ? loopAt(p) : -1
      bombs = new Set()
      if (ring >= 0) {
        const c = known!.dots![p[0]].c
        bombs = new Set(inside(p.slice(ring, -1)).filter((i) => known!.dots![i].c !== c))
        glow.color.set(HUES[c])
      }
      if (!p.length) end = null
      wake()
    },
    pull(to) {
      const p = to && touch(to.x, to.y)
      end = p ? new THREE.Vector3(THREE.MathUtils.clamp(p.x, -TRAY, TRAY), R + LIFT, THREE.MathUtils.clamp(p.z, -TRAY, TRAY)) : null
      wake()
    },
    at(x, y) {
      const p = touch(x, y)
      return p ? { x: (p.x + TRAY) / CELL, y: (p.z + TRAY) / CELL } : { x: -9, y: -9 }
    },
    where(i) {
      return stage.onPage(new THREE.Vector3(home(i).x, R, home(i).z))
    },
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
