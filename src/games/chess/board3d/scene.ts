import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { createStage } from '../../../match/board3d/stage'
import { kindOf, type Kind, type Last } from '../engine'
import { TABLE, buildRoom } from './room'
import { TALL, makeShapes } from './shapes'

/*
 * The chess board as a real one, on a table in a room (room.ts) that fills the whole screen. The page says
 * where the board itself goes: over the element the scene is put in (Board.tsx's). It only draws, animates and says what's
 * under a finger; Board.tsx owns the rules and the taps. The camera and the drawing loop are the shared stage's.
 */

const HALF = 4
/** from the middle to the frame's outer edge */
const EDGE = 4.5
const LIFT = 0.45
/** taken pieces stand in a row beside the board, on their taker's side */
const ROW = 5.2
const SMALL = 0.8

const C = { light: '#c9d0c6', dark: '#24696b', frame: '#2b363c', line: '#a9bcbb', ivory: '#f2ddb4', black: '#0c0c0f', red: '#e33a2c', last: '#ffd23f', dot: '#10262a' }

export interface Position {
  board: string
  /** counts up by one a move: one more than before means `last` is played out, anything else is set up afresh */
  turns: number
  last?: Last
  flipped: boolean
  /** what White has taken, and Black (as they'd stand on the board: upper case is white) */
  taken: [string, string]
  /** a king that has fallen (checkmated or resigned) */
  fallen?: number
}
export interface Marks {
  selected: number | null
  targets: { i: number; takes: boolean }[]
  last?: [number, number]
  check: { king: number; by: number[] } | null
  /** the target under a piece being dragged */
  over: number | null
  /** the square the keyboard is on */
  focus: number | null
}
/** a piece touching down: a plain move, a capture, or a beaten king hitting the board */
export type Landing = 'move' | 'take' | 'fall'
export interface BoardScene {
  set(p: Position): void
  mark(m: Marks): void
  /** what's under a point on the page: the piece, and the square of the board itself (-1: none); `centred` when well inside that square */
  pick(x: number, y: number): { piece: number; floor: number; centred: boolean }
  /** pick a piece up, move it under the finger (returns the square it's over, or -1), let go of it */
  grab(i: number, x: number, y: number): void
  drag(x: number, y: number): number
  release(): void
  /** where a square's middle is on the page, for the tests */
  where(i: number): { x: number; y: number }
  stats(): { drawn: number; level: number; ms: number }
  dispose(): void
}

interface Man {
  /** on the board at floor level; the piece itself is lifted inside it, so its soft shadow stays down */
  g: THREE.Group
  body: THREE.Mesh
  blob: THREE.Mesh
  v: string
  /** -1 once it's been taken */
  sq: number
  move: { x0: number; z0: number; x1: number; z1: number; y0: number; arc: number; at: number; dur: number; becomes?: string; land?: Landing; off?: boolean } | null
  /** falling over from this moment */
  fall: number | null
}

export async function createBoardScene(host: HTMLElement, onFail: () => void, onLand: (how: Landing) => void): Promise<BoardScene> {
  const corners: THREE.Vector3[] = []
  for (const x of [-EDGE, EDGE]) for (const z of [-EDGE, EDGE]) corners.push(new THREE.Vector3(x, 0, z))
  for (const x of [-3.7, 3.7]) corners.push(new THREE.Vector3(x, TALL.k, -3.5))
  // and the taken pieces' rows
  for (const x of [-4.4, 4.4]) corners.push(new THREE.Vector3(x, TABLE, ROW + 0.35), new THREE.Vector3(x, 0.55, -ROW))
  const stage = await createStage(host, onFail, { background: '#0b0705', fog: [24, 46], exposure: 1.15, environment: 0.22, from: [0, 1, 0.5], corners }, step)
  const { calm, scene, keep, sheet, wake, fly } = stage

  // over the left shoulder, so shadows fall away to the right like the rest of the site
  // one warm light hung over the table: bright on the board, gone by the walls
  stage.addSun('#ffdcab', 3.5, [-5, 14, 2.5], 0.6, 0.95)
  scene.add(new THREE.HemisphereLight('#c9d6ff', '#5a3a22', 0.35))
  buildRoom(scene, keep, stage.anisotropy)

  /* ── the board ── */
  const slab = new THREE.Mesh(keep(new RoundedBoxGeometry(EDGE * 2, 0.5, EDGE * 2, 4, 0.09)), keep(new THREE.MeshStandardMaterial({ color: C.frame, roughness: 0.6 })))
  slab.position.y = -0.262
  slab.receiveShadow = true
  scene.add(slab)
  slab.castShadow = true

  const squares = sheet(1024)
  {
    const { g } = squares
    for (let i = 0; i < 64; i++) {
      const x = (i % 8) * 128
      const y = (i >> 3) * 128
      const dark = ((i >> 3) + i) % 2 === 1
      g.save()
      g.beginPath()
      g.rect(x, y, 128, 128)
      g.clip()
      g.fillStyle = dark ? C.dark : C.light
      g.fillRect(x, y, 128, 128)
      // faint streaks, a little different on every square, so it isn't flat paint
      for (let k = 0; k < 7; k++) {
        g.strokeStyle = dark ? `rgba(${k % 2 ? '255,255,255' : '0,30,34'},.05)` : `rgba(${k % 2 ? '255,255,255' : '90,110,106'},.07)`
        g.lineWidth = 5 + ((i * 7 + k * 13) % 17)
        const a = y + ((i * 31 + k * 47) % 128)
        g.beginPath()
        g.moveTo(x - 10, a)
        g.bezierCurveTo(x + 40, a - 26 + ((k * 19) % 40), x + 90, a + 20 - ((i * 5) % 34), x + 138, a - 14 + ((k * 11) % 30))
        g.stroke()
      }
      g.restore()
    }
  }
  const flatOn = (size: number, y: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2)), keep(mat))
    m.position.y = y
    m.receiveShadow = true
    scene.add(m)
    return m
  }
  flatOn(8.09, -0.006, new THREE.MeshStandardMaterial({ color: C.line, roughness: 0.5 }))
  flatOn(8, 0, new THREE.MeshStandardMaterial({ map: squares.t, roughness: 0.42 }))
  // letters and numbers on all four sides of the frame, whichever way round the board is
  const names = sheet(1024)
  flatOn(EDGE * 2, -0.0095, new THREE.MeshStandardMaterial({ map: names.t, transparent: true, roughness: 0.7 }))
  const letter = (flipped: boolean) => {
    const { g, t } = names
    const u = 1024 / (EDGE * 2)
    g.clearRect(0, 0, 1024, 1024)
    g.fillStyle = '#f2f5f1'
    g.font = `${Math.round(u * 0.25)}px "Bowlby One", sans-serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    const rim = ((EDGE - HALF) / 2 + 0.01) * u
    for (let k = 0; k < 8; k++) {
      const at = (EDGE - HALF + k + 0.5) * u
      const file = 'ABCDEFGH'[flipped ? 7 - k : k]
      const rank = String(flipped ? k + 1 : 8 - k)
      for (const y of [rim, 1024 - rim]) g.fillText(file, at, y)
      for (const x of [rim, 1024 - rim]) g.fillText(rank, x, at)
    }
    t.needsUpdate = true
  }

  /* ── squares marked, and where a piece can go ── */
  const tile = keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2))
  const glow = (color: string, opacity: number, y: number) => {
    const m = new THREE.Mesh(tile, keep(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })))
    m.position.y = y
    m.visible = false
    scene.add(m)
    return m
  }
  const lastA = glow(C.last, 0.5, 0.004)
  const lastB = glow(C.last, 0.5, 0.004)
  const chosen = glow(C.last, 0.85, 0.006)
  const over = glow('#ffffff', 0.55, 0.007)
  const danger = glow('#f39a8e', 0.95, 0.008)
  const focus = new THREE.Mesh(keep(new THREE.RingGeometry(0.62, 0.7, 4, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 4)), keep(new THREE.MeshBasicMaterial({ color: '#121016', depthWrite: false })))
  focus.position.y = 0.012
  focus.visible = false
  scene.add(focus)
  const dots = new THREE.InstancedMesh(keep(new THREE.CircleGeometry(0.15, 24).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: C.dot, transparent: true, opacity: 0.62, depthWrite: false })), 32)
  const rings = new THREE.InstancedMesh(keep(new THREE.RingGeometry(0.395, 0.485, 40).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: C.red, depthWrite: false })), 16)
  for (const m of [dots, rings]) {
    keep(m)
    m.count = 0
    m.frustumCulled = false
    scene.add(m)
  }
  // check: a bar along the board from each attacker to the king
  const beamMat = keep(new THREE.MeshBasicMaterial({ color: C.red }))
  const beamBox = keep(new THREE.BoxGeometry(0.1, 0.03, 1))
  const beams = [0, 1].map(() => {
    const m = new THREE.Mesh(beamBox, beamMat)
    m.visible = false
    scene.add(m)
    return m
  })

  /* ── the pieces ── */
  const shapes = makeShapes()
  Object.values(shapes).forEach(keep)
  const ivory = keep(new THREE.MeshStandardMaterial({ color: C.ivory, roughness: 0.42, vertexColors: true }))
  const black = keep(new THREE.MeshStandardMaterial({ color: C.black, roughness: 0.27, vertexColors: true, envMapIntensity: 2.4 }))
  const alarm = keep(new THREE.MeshStandardMaterial({ color: C.red, roughness: 0.4, vertexColors: true }))
  // a soft dark patch where a piece meets the board
  const patch = sheet(64)
  {
    const f = patch.g.createRadialGradient(32, 32, 12, 32, 32, 32)
    f.addColorStop(0, 'rgba(0,0,0,.6)')
    f.addColorStop(1, 'rgba(0,0,0,0)')
    patch.g.fillStyle = f
    patch.g.fillRect(0, 0, 64, 64)
  }
  const blobMat = keep(new THREE.MeshBasicMaterial({ map: patch.t, transparent: true, depthWrite: false }))
  const isWhite = (v: string) => v !== v.toLowerCase()
  const skin = (v: string) => (isWhite(v) ? ivory : black)

  let flipped = false
  const place = (i: number) => {
    const d = flipped ? 63 - i : i
    return { x: (d % 8) - 3.5, z: (d >> 3) - 3.5 }
  }
  const squareOf = (x: number, z: number) => {
    const c = Math.floor(x + HALF)
    const r = Math.floor(z + HALF)
    if (c < 0 || c > 7 || r < 0 || r > 7) return -1
    const d = r * 8 + c
    return flipped ? 63 - d : d
  }

  let men: Man[] = []
  const add = (v: string, sq: number) => {
    const g = new THREE.Group()
    const body = new THREE.Mesh(shapes[kindOf(v)], skin(v))
    body.castShadow = body.receiveShadow = true
    // each side looks across at the other; knights stand half turned, or from up here you'd only see a thin edge
    body.rotation.y = kindOf(v) === 'n' ? (isWhite(v) === flipped ? Math.PI : 0) + 0.95 : 0
    const blob = new THREE.Mesh(tile, blobMat)
    blob.position.y = 0.01
    blob.scale.setScalar(kindOf(v) === 'p' ? 0.82 : 0.98)
    g.add(body, blob)
    const { x, z } = place(sq)
    g.position.set(x, 0, z)
    scene.add(g)
    const man: Man = { g, body, blob, v, sq, move: null, fall: null }
    men.push(man)
    return man
  }
  const on = (sq: number) => men.find((m) => m.sq === sq)
  const slide = (m: Man, sq: number, arc: number, dur: number, becomes?: string, land?: Landing) => {
    m.sq = sq
    const { x, z } = place(sq)
    m.move = { x0: m.g.position.x, z0: m.g.position.z, x1: x, z1: z, y0: m.body.position.y, arc, at: performance.now(), dur: calm ? 1 : dur, becomes, land }
    wake()
  }
  /** the next free place in a taker's row (White's row is on White's side of the board) */
  const rowPlace = (byWhite: boolean, n: number) => ({ x: -4.15 + n * 0.59, z: byWhite === flipped ? -ROW : ROW })
  const inRow = (byWhite: boolean) => men.filter((m) => m.sq === -1 && isWhite(m.v) !== byWhite).length
  /** carried off the board, to stand beside it */
  const takeOff = (m: Man, wait: number) => {
    const { x, z } = rowPlace(!isWhite(m.v), inRow(!isWhite(m.v)))
    m.sq = -1
    m.move = { x0: m.g.position.x, z0: m.g.position.z, x1: x, z1: z, y0: 0, arc: 2, at: performance.now() + wait, dur: calm ? 1 : 520, off: true }
    wake()
  }

  /* ── moving ── */
  let thudded = false
  function step(now: number) {
    let busy = false
    for (const m of [...men]) {
      const a = m.move
      if (a) {
        const k = Math.min(1, Math.max(0, (now - a.at) / a.dur))
        const e = k * k * (3 - 2 * k)
        m.g.position.x = a.x0 + (a.x1 - a.x0) * e
        m.g.position.z = a.z0 + (a.z1 - a.z0) * e
        m.body.position.y = a.y0 * (1 - e) + a.arc * 4 * k * (1 - k)
        if (a.off) {
          m.g.position.y = TABLE * e
          m.g.scale.setScalar(1 + (SMALL - 1) * e)
        }
        if (k === 1) {
          m.move = null
          if (a.land) onLand(a.land)
          if (a.becomes) {
            m.v = a.becomes
            m.body.geometry = shapes[kindOf(a.becomes)]
          }
        } else busy = true
      }
      if (m.fall !== null) {
        const k = Math.min(1, Math.max(0, (now - m.fall) / (calm ? 1 : 620)))
        // tips slowly, drops, and rocks once
        const e = k < 0.75 ? (k / 0.75) ** 2.4 : 1 - 0.07 * Math.sin(((k - 0.75) / 0.25) * Math.PI)
        m.body.rotation.z = (-Math.PI / 2 + 0.13) * e
        m.body.position.y = 0.3 * e
        m.body.position.x = -0.45 * e
        if (k >= 0.75 && !thudded) {
          thudded = true
          onLand('fall')
        }
        if (k === 1) m.fall = null
        else busy = true
      }
    }
    return busy
  }

  /* ── fingers ── */
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const spot = new THREE.Vector3()
  const box = new THREE.Box3()
  const hit = new THREE.Vector3()
  let held: { m: Man; dx: number; dz: number } | null = null

  let turns = -1
  let known = ''
  let checked: number | null = null
  const tint = () => {
    for (const m of men) m.body.material = m.sq === checked && kindOf(m.v) === 'k' ? alarm : skin(m.v)
  }

  return {
    set(p) {
      const key = `${p.board}${p.flipped}${p.taken}`
      const first = turns === -1
      const step = p.last && p.turns === turns + 1 && p.flipped === flipped ? p.last : undefined
      const mover = step && on(step.from)
      if (step && mover) {
        if (step.tookAt !== undefined) {
          const taken = on(step.tookAt)
          // it goes as the other piece arrives
          if (taken) takeOff(taken, held?.m === mover ? 0 : 130)
        }
        const a = place(step.from)
        const b = place(step.to)
        const far = Math.hypot(a.x - b.x, a.z - b.z)
        const becomes = step.promo && (isWhite(mover.v) ? step.promo.toUpperCase() : step.promo)
        const byHand = mover.body.position.y > 0.05
        held = null
        // knights jump; the rest are carried just clear of the board
        slide(mover, step.to, byHand ? 0 : kindOf(mover.v) === 'n' ? 1.1 : 0.16, byHand ? 130 : 260 + far * 30, becomes, step.tookAt === undefined ? 'move' : 'take')
        const rook = step.rook && on(step.rook[0])
        if (rook) slide(rook, step.rook![1], 1.2, 460, undefined, 'move')
      } else if (key !== known) {
        men.forEach((m) => scene.remove(m.g))
        men = []
        held = null
        if (p.flipped !== flipped || turns === -1) {
          flipped = p.flipped
          letter(flipped)
        }
        ;[...p.board].forEach((v, i) => v !== '.' && add(v, i))
        p.taken.forEach((row, k) =>
          [...row].forEach((v, n) => {
            const m = add(v, 0)
            const at = rowPlace(k === 0, n)
            m.sq = -1
            m.g.position.set(at.x, TABLE, at.z)
            m.g.scale.setScalar(SMALL)
          }),
        )
        thudded = false
        stage.sit(1200)
      }
      known = key
      turns = p.turns
      const king = p.fallen === undefined ? undefined : on(p.fallen)
      if (king && king.fall === null && king.body.rotation.z === 0) {
        const wait = step ? 900 : 250
        king.fall = performance.now() + wait
        // come down beside it as it goes
        const { x, z } = place(king.sq)
        const side = x > 0 ? -1 : 1
        fly({ p: new THREE.Vector3(x + side * 3.4, 3.3, z + 6), a: new THREE.Vector3(x + 0.35, 0.25, z) }, 1500, wait - 450)
      }
      // the first look: down from the end of the table to your own seat
      if (first) stage.enter([9, 5.5, 15], [0, 0, -1], 2300)
      wake()
    },
    mark(m) {
      const put = (o: THREE.Object3D, i: number | null | undefined) => {
        o.visible = i !== null && i !== undefined
        if (!o.visible) return
        const { x, z } = place(i!)
        o.position.x = x
        o.position.z = z
      }
      put(lastA, m.last?.[0])
      put(lastB, m.last?.[1])
      put(chosen, m.selected)
      put(over, m.over)
      put(danger, m.check?.king)
      put(focus, m.focus)
      const mat = new THREE.Matrix4()
      const lay = (mesh: THREE.InstancedMesh, list: number[], y: number) => {
        mesh.count = list.length
        list.forEach((i, k) => {
          const { x, z } = place(i)
          mesh.setMatrixAt(k, mat.makeTranslation(x, y, z))
        })
        mesh.instanceMatrix.needsUpdate = true
      }
      lay(dots, m.targets.filter((t) => !t.takes).map((t) => t.i), 0.01)
      lay(rings, m.targets.filter((t) => t.takes).map((t) => t.i), 0.014)
      beams.forEach((b, k) => {
        const s = m.check?.by[k]
        b.visible = s !== undefined
        if (s === undefined) return
        const a = place(s)
        const z = place(m.check!.king)
        b.position.set((a.x + z.x) / 2, 0.02, (a.z + z.z) / 2)
        b.rotation.y = Math.atan2(z.x - a.x, z.z - a.z)
        b.scale.z = Math.hypot(z.x - a.x, z.z - a.z)
      })
      if (m.check && m.check.king !== checked) {
        const { x, z } = place(m.check.king)
        stage.leanTo(x, z, 250)
      }
      checked = m.check?.king ?? null
      tint()
      wake()
    },
    pick(x, y) {
      const ray = stage.point(x, y)
      let piece = -1
      let near = Infinity
      for (const m of men) {
        if (m.sq < 0) continue
        // a slim box round each piece: its head can be taken hold of, not the air beside it
        const { x: px, z: pz } = place(m.sq)
        const k = kindOf(m.v) as Kind
        box.min.set(px - 0.24, 0, pz - 0.24)
        box.max.set(px + 0.24, TALL[k], pz + 0.24)
        if (!ray.intersectBox(box, hit)) continue
        const d = hit.distanceTo(ray.origin)
        if (d < near) (near = d), (piece = m.sq)
      }
      if (!ray.intersectPlane(ground, spot)) return { piece, floor: -1, centred: false }
      const floor = squareOf(spot.x, spot.z)
      if (floor < 0) return { piece, floor, centred: false }
      const c = place(floor)
      return { piece, floor, centred: Math.hypot(spot.x - c.x, spot.z - c.z) < 0.37 }
    },
    grab(i, x, y) {
      const m = on(i)
      if (!m) return
      const ray = stage.point(x, y)
      ray.intersectPlane(ground, spot)
      m.move = null
      held = { m, dx: m.g.position.x - spot.x, dz: m.g.position.z - spot.z }
      m.body.position.y = LIFT
      wake()
    },
    drag(x, y) {
      if (!held) return -1
      const ray = stage.point(x, y)
      if (!ray.intersectPlane(ground, spot)) return -1
      const lim = EDGE + 0.2
      const px = THREE.MathUtils.clamp(spot.x + held.dx, -lim, lim)
      const pz = THREE.MathUtils.clamp(spot.z + held.dz, -lim, lim)
      held.m.g.position.set(px, 0, pz)
      wake()
      return squareOf(px, pz)
    },
    release() {
      if (!held) return
      const { m } = held
      held = null
      slide(m, m.sq, 0, 170)
    },
    where(i) {
      const { x, z } = place(i)
      return stage.onPage(spot.set(x, 0, z))
    },
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
