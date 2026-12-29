import * as THREE from 'three'
import { createStage } from '../../../match/board3d/stage'
import type { Pull, View } from '../Board'
import type { Seat } from '../../../lobby/rooms'
import { R, WALL, inPoly, nearest, wallsOf, type Ev, type Hole, type Pt } from '../physics'
import { BALL, CUP_DEPTH, KERB, buildCourse, type Course } from './course'
import { wx, wz } from './obstacles'
import { THEMES } from './themes'

/*
 * Mini Golf in 3D: the balls, the camera and the aiming, over whichever hole is being played (course.ts). It draws where
 * the match says everything is; the shots are physics.ts, the same with or without it. The far end of a hole is
 * away from the camera, for both players.
 */

export type GolfScene = Awaited<ReturnType<typeof createGolfScene>>

const FOV = 38
const DOTS = 14
const RING = 48
const SINK_S = 0.42
const COLOURS = ['#ff5a1f', '#2d5bff']

export async function createGolfScene(host: HTMLElement, onFail: () => void, first: Hole, phase: () => number) {
  const phone = matchMedia('(pointer: coarse)').matches
  const stage = await createStage(host, onFail, { background: '#dff2dc', fog: [34, 82], exposure: 1, environment: 0, plain: true, from: [0, 1, 0.7], corners: [], own }, step)
  const { calm, scene, keep, sheet } = stage
  const born = performance.now()

  /* ── light: a sun over the left shoulder of the far end, and a softer one from the tee, or every side facing you would be in the shade ── */
  const air = new THREE.HemisphereLight()
  const sun = stage.addDaylight(13, phone ? 1536 : 2048)
  const fill = new THREE.DirectionalLight()
  fill.position.set(3, 5, 12)
  scene.add(air, fill)

  /* ── the hole being played ── */
  const world = new THREE.Group()
  scene.add(world)
  let hole = first
  let course!: Course
  let segs = wallsOf(first)
  const build = (h: Hole) => {
    course?.dispose()
    hole = h
    segs = wallsOf(h)
    const theme = THEMES.find((t) => t.id === h.place) ?? THEMES[0]
    course = buildCourse(world, h, theme, calm)
    air.color.set(theme.hemi.sky)
    air.groundColor.set(theme.hemi.ground)
    air.intensity = theme.hemi.power
    sun.color.set(theme.sun.color)
    sun.intensity = theme.sun.power
    sun.position.set(...theme.sun.at)
    fill.color.set(theme.fill.color)
    fill.intensity = theme.fill.power
    ;(scene.background as THREE.Color).set(theme.sky[1])
    const fog = scene.fog as THREE.Fog
    fog.color.set(theme.sky[1])
    ;[fog.near, fog.far] = theme.fog ?? [34, 82]
    for (const b of balls) b.mat.emissiveIntensity = theme.glow ? 0.55 : 0
    fitted = 0
  }

  /* ── the balls: a stripe and dots, so you see them roll ── */
  const shape = keep(new THREE.SphereGeometry(BALL, 32, 20))
  const balls = COLOURS.map((colour) => {
    const { g, t } = sheet(256, 128)
    g.fillStyle = colour
    g.fillRect(0, 0, 256, 128)
    g.fillStyle = '#fff3e0'
    g.fillRect(0, 54, 256, 20)
    for (const x of [64, 192]) {
      g.beginPath()
      g.ellipse(x, 18, 26, 9, 0, 0, 7)
      g.ellipse(x, 110, 26, 9, 0, 0, 7)
      g.fill()
    }
    const mat = keep(new THREE.MeshStandardMaterial({ map: t, roughness: 0.25, emissive: '#ffffff', emissiveMap: t }))
    const m = new THREE.Mesh(shape, mat)
    m.castShadow = m.receiveShadow = true
    m.rotation.set(0.5, 0.3, 0.9)
    m.visible = false
    scene.add(m)
    /** `sank`: when it went in the cup or the water; `hidden`: in a pipe until then; `pop`: when it was put back */
    return { m, mat, at: [0, 0] as Pt, on: false, sank: 0, wet: false, hidden: 0, pop: 0 }
  })
  const axis = new THREE.Vector3()
  const spin = new THREE.Quaternion()
  const setBall = (s: Seat, x: number, y: number) => {
    const b = balls[s]
    b.at = [x, y]
    b.m.position.set(wx(x), BALL + course.ground(x, y), wz(y))
  }

  /* ── aiming: dots along the ground the way it'll go, and a ring that fills with the power ── */
  const flat = (color: string) => keep(new THREE.MeshBasicMaterial({ color, transparent: true, fog: false }))
  const lay = (inner: number, outer: number) => keep(new THREE.RingGeometry(inner, outer, RING).rotateX(-Math.PI / 2))
  const dots = keep(new THREE.InstancedMesh(keep(new THREE.CircleGeometry(0.085, 14).rotateX(-Math.PI / 2)), flat('#ffffff'), DOTS))
  dots.frustumCulled = false
  const ringMat = flat('#ffd23f')
  const ringGeo = lay(BALL + 0.16, BALL + 0.27)
  const ring = new THREE.Mesh(ringGeo, ringMat)
  const ringBack = new THREE.Mesh(lay(BALL + 0.13, BALL + 0.3), flat('#121016'))
  const readyMat = flat('#ffd23f')
  const ready = new THREE.Mesh(lay(BALL + 0.1, BALL + 0.18), readyMat)
  dots.visible = ring.visible = ringBack.visible = ready.visible = false
  ringBack.renderOrder = 1
  ring.renderOrder = 2
  scene.add(dots, ring, ringBack, ready)
  const m4 = new THREE.Matrix4()
  let aim: Pull | null = null
  let active: Seat = 0
  let mine = false

  /* ── the camera: over the whole hole, or low behind the ball ── */
  let view: View = 'whole'
  const eye = new THREE.Vector3()
  const look = new THREE.Vector3()
  const wantEye = new THREE.Vector3()
  const wantLook = new THREE.Vector3()
  const wholeEye = new THREE.Vector3()
  const wholeLook = new THREE.Vector3()
  const facing = new THREE.Vector2(0, -1)
  /** the shape of the screen the whole hole was last fitted to (0: do it again) */
  let fitted = 0
  /** when the camera set off from the flag to the tee */
  let arrived = born
  let rolling = false
  const faceCup = () => {
    const p = balls[active].m.position
    facing.set(wx(hole.cup[0]) - p.x, wz(hole.cup[1]) - p.z)
    if (facing.length() < 0.01) facing.set(0, -1)
    facing.normalize()
  }
  /** back off just far enough for the whole hole to fit in its place on the page */
  const fitWhole = (aspect: number) => {
    fitted = aspect
    const pts: THREE.Vector3[] = []
    for (const [x, y] of hole.green) for (const h of [0, KERB]) pts.push(new THREE.Vector3(wx(x), h, wz(y)))
    pts.push(new THREE.Vector3(wx(hole.cup[0]), 2.9, wz(hole.cup[1])))
    const cam = new THREE.PerspectiveCamera(FOV, aspect, 0.1, 120)
    const v = new THREE.Vector3()
    const pitch = THREE.MathUtils.degToRad(aspect > 1 ? 50 : 57)
    let lz = 0
    for (let d = 12; d < 70; d += 0.4) {
      let [lo, hi, wide] = [0, 0, 0]
      for (let i = 0; i < 6; i++) {
        cam.position.set(0, Math.sin(pitch) * d, lz + Math.cos(pitch) * d)
        cam.lookAt(0, 0, lz)
        cam.updateMatrixWorld()
        ;[lo, hi, wide] = [9, -9, 0]
        for (const p of pts) {
          v.copy(p).project(cam)
          lo = Math.min(lo, v.y)
          hi = Math.max(hi, v.y)
          wide = Math.max(wide, Math.abs(v.x))
        }
        // slide along the hole until it sits in the middle
        lz -= ((lo + hi) / 2) * d * 0.4
      }
      wholeEye.copy(cam.position)
      wholeLook.set(0, 0, lz)
      if (hi <= 1 && lo >= -1 && wide <= 0.98) break
    }
  }
  const aimCamera = () => {
    if (view === 'whole') {
      wantEye.copy(wholeEye)
      wantLook.copy(wholeLook)
      return
    }
    const p = balls[active].m.position
    wantEye.set(p.x - facing.x * 5.6, 3.5, p.z - facing.y * 5.6)
    wantLook.set(p.x + facing.x * 3.4, 0, p.z + facing.y * 3.4)
  }
  /** the way in: from over the flag back to the tee */
  const swoop = () => {
    arrived = performance.now()
    if (calm) return
    eye.set(wx(hole.cup[0]) + 3.2, 3.6, wz(hole.cup[1]) + 5.5)
    look.set(wx(hole.cup[0]), 0.6, wz(hole.cup[1]))
  }
  function own(camera: THREE.PerspectiveCamera, _: number, aspect: number) {
    if (!course) return
    if (fitted !== aspect) fitWhole(aspect)
    camera.fov = FOV
    camera.near = 0.3
    camera.far = 190
    camera.position.copy(eye)
    camera.lookAt(look)
  }

  /* ── every frame ── */
  let last = born
  function step(now: number): boolean | 'idle' {
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    const t = (now - born) / 1000
    let busy = false
    balls.forEach((b, i) => {
      const p = b.m.position
      b.m.visible = b.on && now >= b.hidden
      if (b.sank) {
        const s = (now - b.sank) / 1000
        const [x, y] = b.at
        p.y = Math.max(b.wet ? -1.2 : BALL - CUP_DEPTH, BALL + course.ground(x, y) - 11 * s * s)
        if (b.wet && p.y < -0.55) b.m.visible = false
        busy ||= s < SINK_S + 0.4
      }
      const pop = b.pop ? Math.min(1, (now - b.pop) / 260) : 1
      b.m.scale.setScalar(0.2 + 0.8 * pop)
      if (pop < 1) busy = true
      // both on one spot (the tee): only the one to play next
      const o = balls[1 - i]
      if (i !== active && o.on && Math.hypot(b.at[0] - o.at[0], b.at[1] - o.at[1]) < R) b.m.visible = false
    })
    const near = balls.some((b) => b.on && Math.hypot(b.at[0] - hole.cup[0], b.at[1] - hole.cup[1]) < 0.17)
    if (course.tick(now, t, dt, phase(), near)) busy = true

    const p = balls[active].m.position
    const gy = p.y - BALL
    ready.visible = mine && !aim && !rolling
    ready.position.set(p.x, gy + 0.03, p.z)
    const beat = calm ? 0.5 : 0.5 + 0.5 * Math.sin(t * 4)
    ready.scale.setScalar(1 + beat * 0.14)
    readyMat.opacity = 1 - beat * 0.45
    ringBack.position.set(p.x, gy + 0.03, p.z)
    ring.position.set(p.x, gy + 0.04, p.z)

    aimCamera()
    // slower on the way in, quick once you're playing
    const since = (now - arrived) / 1000
    const k = calm ? 1 : 1 - Math.exp(-dt * (since < 1.6 ? 0.6 + since * 3 : 5.5))
    eye.lerp(wantEye, k)
    look.lerp(wantLook, k)
    if (eye.distanceTo(wantEye) > 0.02) busy = true
    course.clear(eye, look, view === 'whole')
    return busy || rolling || !!aim ? true : 'idle'
  }

  build(first)
  fitWhole(0.75)
  aimCamera()
  eye.copy(wantEye)
  look.copy(wantLook)
  swoop()
  await stage.warm()

  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const hit = new THREE.Vector3()
  return {
    /** on to another hole */
    play(h: Hole) {
      if (h === hole) return
      for (const b of balls) b.on = false
      build(h)
      swoop()
      stage.wake()
    },
    /** where a ball is, at rest (`on`: to be seen) */
    put(s: Seat, x: number, y: number, on: boolean) {
      const b = balls[s]
      const moved = Math.hypot(b.at[0] - x, b.at[1] - y) > 0.02
      if (on && b.on && b.wet && b.sank) b.pop = performance.now()
      b.on = on
      b.sank = b.hidden = 0
      b.wet = false
      setBall(s, x, y)
      if (moved && s === active) faceCup()
      stage.wake()
    },
    /** where it is while it rolls */
    roll(s: Seat, x: number, y: number) {
      const b = balls[s]
      const [px, pz] = [b.m.position.x, b.m.position.z]
      b.on = true
      setBall(s, x, y)
      const [mx, mz] = [b.m.position.x - px, b.m.position.z - pz]
      const far = Math.hypot(mx, mz)
      if (far > 1e-5 && far < 2) b.m.quaternion.premultiply(spin.setFromAxisAngle(axis.set(mz / far, 0, -mx / far), far / BALL))
      stage.wake()
    },
    event(s: Seat, e: Ev) {
      const now = performance.now()
      const b = balls[s]
      const p = b.m.position
      if (e.k === 'bump') course.bump(now, p.x, p.z)
      else if (e.k === 'pipe') b.hidden = now + (e.until - e.t) * 1000
      else if (e.k === 'in') b.sank = now
      else if (e.k === 'splash') {
        b.sank = now
        b.wet = true
        course.splash(now, p.x, p.z)
      }
      stage.wake()
    },
    /** whose ball the camera and the aiming are on; `yours`: it can be played now */
    turn(s: Seat, yours: boolean, moving: boolean) {
      const swap = s !== active
      active = s
      mine = yours
      if (swap || (rolling && !moving)) faceCup()
      rolling = moving
      stage.wake()
    },
    look(v: View) {
      if (v === view) return
      view = v
      faceCup()
      stage.wake()
    },
    aim(p: Pull | null) {
      aim = p
      dots.visible = ring.visible = ringBack.visible = !!p
      stage.wake()
      if (!p) return
      const at = balls[active].at
      const reach = 0.08 + p.power * 0.5
      let n = 0
      for (let i = 0; i < DOTS; i++) {
        const d = R + 0.05 + i * 0.042
        if (d > reach) break
        const x = at[0] + Math.cos(p.angle) * d
        const y = at[1] + Math.sin(p.angle) * d
        // stop at the first wall: the bounce is yours to judge
        if (!inPoly(hole.green, x, y) || segs.some((s) => { const q = nearest(s, x, y); return Math.hypot(x - q[0], y - q[1]) < WALL + 0.008 })) break
        dots.setMatrixAt(n++, m4.makeTranslation(wx(x), course.ground(x, y) + 0.04, wz(y)))
      }
      dots.count = n
      dots.instanceMatrix.needsUpdate = true
      ringGeo.setDrawRange(0, Math.round(p.power * RING) * 6)
      ringMat.color.set(p.power > 0.95 ? '#ff4a3a' : '#ffd23f')
    },
    /** from a pull on the screen (px) to a way along the ground */
    angleOf(dx: number, dy: number) {
      const d = Math.hypot(dx, dy) || 1
      const p = balls[active].m.position
      const s = stage.onPage(new THREE.Vector3(p.x, 0, p.z))
      // 30 px on from the ball the way you're pointing, dropped onto the ground
      if (!stage.point(s.x + (dx / d) * 30, s.y + (dy / d) * 30).intersectPlane(floor, hit)) return Math.atan2(dy, dx)
      return Math.atan2(hit.z - p.z, hit.x - p.x)
    },
    /** where a spot on the course is on the page, for the tests */
    where: (x: number, y: number) => stage.onPage(new THREE.Vector3(wx(x), 0, wz(y))),
    stats: stage.stats,
    dispose() {
      course.dispose()
      stage.dispose()
    },
  }
}
