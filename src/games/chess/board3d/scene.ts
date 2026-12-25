import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { kindOf, type Kind, type Last } from '../engine'
import { TALL, makeShapes } from './shapes'

/*
 * The chess board as a real one, seen from above your own side. It only draws, animates and says what's
 * under a finger; Board.tsx owns the rules and the taps. Like the letter tiles (lib/tiles3d) it draws only
 * while something moves, drops detail if frames come slowly, and gives up (onFail: the flat board) if
 * that isn't enough or the phone takes the graphics away.
 */

/** px of canvas past the board all round, so shadows and tall pieces aren't cut off (matches chess.css) */
const BLEED = 10
const HALF = 4
/** from the middle to the frame's outer edge */
const EDGE = 4.5
const LIFT = 0.45

const C = { light: '#dfe5de', dark: '#2f7678', frame: '#2b363c', line: '#a9bcbb', ivory: '#f0e3cb', black: '#0c0c0f', red: '#e33a2c', last: '#ffd23f', dot: '#10262a' }

export interface Position {
  board: string
  /** counts up by one a move: one more than before means `last` is played out, anything else is set up afresh */
  turns: number
  last?: Last
  flipped: boolean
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
  sq: number
  move: { x0: number; z0: number; x1: number; z1: number; y0: number; arc: number; at: number; dur: number; becomes?: string } | null
  /** taken: shrinking away from this moment */
  gone: number | null
  /** falling over from this moment */
  fall: number | null
}

const LEVELS = [{ px: 2, shadow: true }, { px: 1.5, shadow: true }, { px: 1.5, shadow: false }, { px: 1, shadow: false }]
const SAMPLE = 30
const SLOW_MS = 24
const HOPELESS_MS = 50

export async function createBoardScene(host: HTMLElement, onFail: () => void): Promise<BoardScene> {
  await document.fonts.load('60px "Bowlby One"').catch(() => {})
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  canvas.className = 'ch3d__canvas'
  canvas.setAttribute('aria-hidden', 'true')
  host.append(canvas)
  let level = 0
  renderer.setPixelRatio(Math.min(devicePixelRatio, LEVELS[0].px))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const lost = (e: Event) => {
    e.preventDefault()
    onFail()
  }
  canvas.addEventListener('webglcontextlost', lost)

  const trash: { dispose(): void }[] = []
  const keep = <T extends { dispose(): void }>(x: T) => (trash.push(x), x)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(27, 1, 0.5, 60)

  // a room to reflect, so the black pieces shine and their edges show
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = keep(pmrem.fromScene(room, 0.04)).texture
  scene.environmentIntensity = 0.3
  room.dispose()
  pmrem.dispose()
  // over the left shoulder, so shadows fall away to the right like the rest of the site
  const sun = new THREE.DirectionalLight('#fff1dc', 1.75)
  sun.position.set(-5, 10, 2.5)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(2048)
  Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 2, far: 22 })
  sun.shadow.normalBias = 0.025
  sun.shadow.radius = 4
  scene.add(sun)
  scene.add(new THREE.HemisphereLight('#ffffff', '#6f7d7a', 0.3))

  /* ── the board ── */
  const slab = new THREE.Mesh(keep(new RoundedBoxGeometry(EDGE * 2, 0.5, EDGE * 2, 4, 0.09)), keep(new THREE.MeshStandardMaterial({ color: C.frame, roughness: 0.6 })))
  slab.position.y = -0.262
  slab.receiveShadow = true
  scene.add(slab)
  const table = new THREE.Mesh(keep(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2)), keep(new THREE.ShadowMaterial({ opacity: 0.32 })))
  table.position.y = -0.5
  table.receiveShadow = true
  slab.castShadow = true
  scene.add(table)

  const sheet = (px: number) => {
    const c = document.createElement('canvas')
    c.width = c.height = px
    const t = keep(new THREE.CanvasTexture(c))
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = renderer.capabilities.getMaxAnisotropy()
    return { g: c.getContext('2d')!, t }
  }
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
  const ivory = keep(new THREE.MeshStandardMaterial({ color: C.ivory, roughness: 0.48, vertexColors: true }))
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
    const man: Man = { g, body, blob, v, sq, move: null, gone: null, fall: null }
    men.push(man)
    return man
  }
  const on = (sq: number) => men.find((m) => m.sq === sq && m.gone === null)
  const slide = (m: Man, sq: number, arc: number, dur: number, becomes?: string) => {
    m.sq = sq
    const { x, z } = place(sq)
    m.move = { x0: m.g.position.x, z0: m.g.position.z, x1: x, z1: z, y0: m.body.position.y, arc, at: performance.now(), dur: calm ? 1 : dur, becomes }
    wake()
  }

  /* ── drawing ── */
  let raf = 0
  let drawn = 0
  let last = 0
  let spent = 0
  let counted = 0
  let ms = 0
  let finished = false
  /** a run of slow frames: less detail, and when there's none left to drop, the flat board */
  const cope = (dt: number) => {
    if (dt > 250) return // the phone was busy elsewhere
    spent += dt
    if (++counted < SAMPLE) return
    ms = spent / counted
    spent = counted = 0
    // a phone saving its battery draws 30 a second whatever's on screen: less detail wouldn't change that
    if (ms < SLOW_MS || (ms > 31 && ms < 36)) return
    if (level === LEVELS.length - 1) return ms > HOPELESS_MS ? onFail() : undefined
    level++
    renderer.setPixelRatio(Math.min(devicePixelRatio, LEVELS[level].px))
    sun.castShadow = LEVELS[level].shadow
    fit()
  }
  const tick = (now: number) => {
    if (last) cope(now - last)
    if (finished) return
    last = now
    let busy = false
    for (const m of [...men]) {
      const a = m.move
      if (a) {
        const k = Math.min(1, Math.max(0, (now - a.at) / a.dur))
        const e = k * k * (3 - 2 * k)
        m.g.position.x = a.x0 + (a.x1 - a.x0) * e
        m.g.position.z = a.z0 + (a.z1 - a.z0) * e
        m.body.position.y = a.y0 * (1 - e) + a.arc * 4 * k * (1 - k)
        if (k === 1) {
          m.move = null
          if (a.becomes) {
            m.v = a.becomes
            m.body.geometry = shapes[kindOf(a.becomes)]
          }
        } else busy = true
      }
      if (m.gone !== null) {
        const k = Math.min(1, Math.max(0, (now - m.gone) / (calm ? 1 : 190)))
        m.g.scale.setScalar(Math.max(0.001, 1 - k * k))
        if (k === 1) {
          scene.remove(m.g)
          men = men.filter((x) => x !== m)
        } else busy = true
      }
      if (m.fall !== null) {
        const k = Math.min(1, Math.max(0, (now - m.fall) / (calm ? 1 : 620)))
        // tips slowly, drops, and rocks once
        const e = k < 0.75 ? (k / 0.75) ** 2.4 : 1 - 0.07 * Math.sin(((k - 0.75) / 0.25) * Math.PI)
        m.body.rotation.z = (-Math.PI / 2 + 0.13) * e
        m.body.position.y = 0.3 * e
        m.body.position.x = -0.45 * e
        if (k === 1) m.fall = null
        else busy = true
      }
    }
    renderer.render(scene, camera)
    drawn++
    raf = busy ? requestAnimationFrame(tick) : 0
  }
  function wake() {
    if (raf || finished) return
    last = 0
    raf = requestAnimationFrame(tick)
  }

  /* ── the camera: high over your own side, backing off until the whole board fits ── */
  const from = new THREE.Vector3(0, 1, 0.4).normalize()
  const corners: THREE.Vector3[] = []
  for (const x of [-EDGE, EDGE]) for (const z of [-EDGE, EDGE]) corners.push(new THREE.Vector3(x, 0, z))
  for (const x of [-3.7, 3.7]) corners.push(new THREE.Vector3(x, TALL.k, -3.5))
  corners.push(new THREE.Vector3(0, -0.45, EDGE))
  const fit = () => {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    const aim = new THREE.Vector3()
    const v = new THREE.Vector3()
    const look = (d: number) => {
      camera.position.copy(aim).addScaledVector(from, d)
      camera.lookAt(aim)
      camera.updateMatrixWorld()
    }
    const reach = () => {
      let x = 0
      let lo = 9
      let hi = -9
      for (const c of corners) {
        v.copy(c).project(camera)
        x = Math.max(x, Math.abs(v.x))
        lo = Math.min(lo, v.y)
        hi = Math.max(hi, v.y)
      }
      return { x, lo, hi }
    }
    const mx = 1 - (2 * BLEED) / w
    const my = 1 - (2 * BLEED) / h
    let d = 9
    for (; d < 60; d += 0.15) {
      look(d)
      // slide the view up or down so the board sits in the middle
      for (let k = 0; k < 3; k++) {
        const r = reach()
        aim.z -= ((r.lo + r.hi) / 2) * d * 0.3
        look(d)
      }
      const r = reach()
      if (r.x <= mx && r.hi <= my && r.lo >= -my) break
    }
    // at once: a resized canvas is blank until it's drawn again
    renderer.render(scene, camera)
    wake()
  }
  const ro = new ResizeObserver(fit)
  ro.observe(canvas)

  /* ── fingers ── */
  const ray = new THREE.Raycaster()
  const point = (x: number, y: number) => {
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), camera)
  }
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
      const key = `${p.board}${p.flipped}`
      const step = p.last && p.turns === turns + 1 && p.flipped === flipped ? p.last : undefined
      const mover = step && on(step.from)
      if (step && mover) {
        if (step.tookAt !== undefined) {
          const taken = on(step.tookAt)
          // it goes as the other piece arrives
          if (taken) taken.gone = performance.now() + (held?.m === mover ? 0 : 150)
        }
        const a = place(step.from)
        const b = place(step.to)
        const far = Math.hypot(a.x - b.x, a.z - b.z)
        const becomes = step.promo && (isWhite(mover.v) ? step.promo.toUpperCase() : step.promo)
        const byHand = mover.body.position.y > 0.05
        held = null
        // knights jump; the rest are carried just clear of the board
        slide(mover, step.to, byHand ? 0 : kindOf(mover.v) === 'n' ? 1.1 : 0.16, byHand ? 130 : 210 + far * 24, becomes)
        const rook = step.rook && on(step.rook[0])
        if (rook) slide(rook, step.rook![1], 1.2, 380)
      } else if (key !== known) {
        men.forEach((m) => scene.remove(m.g))
        men = []
        held = null
        if (p.flipped !== flipped || turns === -1) {
          flipped = p.flipped
          letter(flipped)
        }
        ;[...p.board].forEach((v, i) => v !== '.' && add(v, i))
      }
      known = key
      turns = p.turns
      const king = p.fallen === undefined ? undefined : on(p.fallen)
      if (king && king.fall === null && king.body.rotation.z === 0) king.fall = performance.now() + (step ? 520 : 0)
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
      checked = m.check?.king ?? null
      tint()
      wake()
    },
    pick(x, y) {
      point(x, y)
      let piece = -1
      let near = Infinity
      for (const m of men) {
        if (m.gone !== null) continue
        // a slim box round each piece: its head can be taken hold of, not the air beside it
        const { x: px, z: pz } = place(m.sq)
        const k = kindOf(m.v) as Kind
        box.min.set(px - 0.24, 0, pz - 0.24)
        box.max.set(px + 0.24, TALL[k], pz + 0.24)
        if (!ray.ray.intersectBox(box, hit)) continue
        const d = hit.distanceTo(ray.ray.origin)
        if (d < near) (near = d), (piece = m.sq)
      }
      if (!ray.ray.intersectPlane(ground, spot)) return { piece, floor: -1, centred: false }
      const floor = squareOf(spot.x, spot.z)
      if (floor < 0) return { piece, floor, centred: false }
      const c = place(floor)
      return { piece, floor, centred: Math.hypot(spot.x - c.x, spot.z - c.z) < 0.37 }
    },
    grab(i, x, y) {
      const m = on(i)
      if (!m) return
      point(x, y)
      ray.ray.intersectPlane(ground, spot)
      m.move = null
      held = { m, dx: m.g.position.x - spot.x, dz: m.g.position.z - spot.z }
      m.body.position.y = LIFT
      wake()
    },
    drag(x, y) {
      if (!held) return -1
      point(x, y)
      if (!ray.ray.intersectPlane(ground, spot)) return -1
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
      spot.set(x, 0, z).project(camera)
      const r = canvas.getBoundingClientRect()
      return { x: r.left + ((spot.x + 1) / 2) * r.width, y: r.top + ((1 - spot.y) / 2) * r.height }
    },
    stats: () => ({ drawn, level, ms }),
    dispose() {
      finished = true // nothing may start drawing again
      cancelAnimationFrame(raf)
      ro.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      trash.forEach((x) => x.dispose())
      sun.shadow.map?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
