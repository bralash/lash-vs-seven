import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/*
 * What every board game played in a 3D place shares (chess, oware, checkers): a camera that keeps the board over
 * the element the page gave it while the place round it fills the screen, and a loop that draws only while
 * something moves, drops detail if frames come slowly, and gives up (onFail: the flat board) if that isn't
 * enough or the phone takes the graphics away.
 */

export type Keep = <T extends { dispose(): void }>(x: T) => T
export interface Pose {
  p: THREE.Vector3
  a: THREE.Vector3
}
export interface StageLook {
  background: string
  /** where the distance starts to fade into the background, and where it's gone */
  fog: [number, number]
  exposure: number
  /** how brightly the surroundings light things */
  environment: number
  /** the direction the camera looks from, over your own side */
  from: [number, number, number]
  /** the same on a wide screen, where a lower seat shows more of the place */
  fromWide?: [number, number, number]
  /** what has to fit in the board's place on the page */
  corners: THREE.Vector3[]
  /** the board stands up (connect four) instead of lying flat */
  upright?: boolean
  /** small things to tell apart (pool's balls): as sharp as the screen can show whenever nothing's moving */
  crisp?: boolean
  /** colours just as they're painted: no camera-like glare */
  plain?: boolean
  /** the game moves the camera itself, before every frame (`aspect`: the shape of its place on the page); `from` and `corners` don't matter then */
  own?: (camera: THREE.PerspectiveCamera, now: number, aspect: number) => void
}
export type Stage = Awaited<ReturnType<typeof createStage>>

/** px left free round the board, inside its place on the page */
const MARGIN = 4
const LEVELS = [{ px: 2, shadow: true }, { px: 1.5, shadow: true }, { px: 1.5, shadow: false }, { px: 1, shadow: false }]
const CRISP_LEVELS = [{ px: 2, shadow: true }, { px: 1.5, shadow: false }, { px: 1.25, shadow: false }]
/** the most dots a sharp still picture is drawn with */
const CRISP_DOTS = 6e6
const CRISP_AFTER_MS = 140
const SAMPLE = 30
const SLOW_MS = 24
const HOPELESS_MS = 50

/** a place that never quite stops (a sea) is drawn this often while nobody's doing anything */
const IDLE_MS = 26

/** `step` moves the game's own things along to `now`; true while any of them is still moving, 'idle' if it's only the place itself. */
export async function createStage(host: HTMLElement, onFail: () => void, look3d: StageLook, step: (now: number) => boolean | 'idle') {
  await document.fonts.load('60px "Bowlby One"').catch(() => {})
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  // like a camera: glare rolls off instead of turning flat white
  renderer.toneMapping = look3d.plain ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = look3d.exposure
  canvas.className = 'ch3d__canvas'
  canvas.setAttribute('aria-hidden', 'true')
  host.append(canvas)
  // it fades in (each game's css). An iPhone busy building the place can leave that stuck at the start, the place there but see-through: over by now, whatever the phone says
  const shown = setTimeout(() => (canvas.style.animation = 'none'), 1500)
  const levels = look3d.crisp ? CRISP_LEVELS : LEVELS
  let level = 0
  renderer.setPixelRatio(Math.min(devicePixelRatio, levels[0].px))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const lost = (e: Event) => {
    e.preventDefault()
    onFail()
  }
  canvas.addEventListener('webglcontextlost', lost)

  const trash: { dispose(): void }[] = []
  const keep: Keep = (x) => (trash.push(x), x)

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(look3d.background)
  scene.fog = new THREE.Fog(look3d.background, ...look3d.fog)
  const camera = new THREE.PerspectiveCamera(27, 1, 0.5, 90)

  // a room to reflect, so polished things shine and their edges show
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = keep(pmrem.fromScene(room, 0.04)).texture
  scene.environmentIntensity = look3d.environment
  room.dispose()
  pmrem.dispose()

  /** the light that casts the shadows (they go first when a phone can't keep up) */
  const suns: (THREE.SpotLight | THREE.DirectionalLight)[] = []
  const addSun = (color: string, strength: number, at: [number, number, number], angle: number, soft: number) => {
    const sun = new THREE.SpotLight(color, strength, 0, angle, soft, 0)
    sun.position.set(...at)
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(2048)
    sun.shadow.camera.near = 5
    sun.shadow.camera.far = 40
    sun.shadow.normalBias = 0.03
    sun.shadow.radius = 4
    scene.add(sun, sun.target)
    suns.push(sun)
    return sun
  }

  /** daylight over a whole landscape, with shadows `reach` out from the middle */
  const addDaylight = (reach: number, dots: number) => {
    const sun = new THREE.DirectionalLight()
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(dots)
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 42 })
    sun.shadow.bias = -0.0006
    sun.shadow.normalBias = 0.025
    sun.shadow.radius = 3
    scene.add(sun, sun.target)
    suns.push(sun)
    return sun
  }

  /** a canvas to paint on, and the texture it becomes */
  const sheet = (w: number, h = w) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const t = keep(new THREE.CanvasTexture(c))
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = renderer.capabilities.getMaxAnisotropy()
    return { g: c.getContext('2d')!, t }
  }
  /** a mesh standing in the scene */
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, casts = true) => {
    const m = new THREE.Mesh(keep(geo), mat)
    m.position.set(x, y, z)
    m.castShadow = casts
    m.receiveShadow = true
    scene.add(m)
    return m
  }

  /* ── drawing ── */
  let raf = 0
  let nap: ReturnType<typeof setTimeout> | undefined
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
    if (level === levels.length - 1) return ms > HOPELESS_MS ? onFail() : undefined
    level++
    renderer.setPixelRatio(Math.min(devicePixelRatio, levels[level].px))
    for (const s of suns) s.castShadow = levels[level].shadow
    fit()
  }
  /**
   * The page behind takes the colour of the scene's own bottom edge (--floor, play.css): a phone's browser can show a
   * strip of it below everything else, and tints its bar with it. Looked at whenever things come to rest, and now and then in between: some places change.
   */
  let looked = 0
  const readFloor = (now: number, resting: boolean) => {
    if (now - looked < (resting ? 300 : 4000) || !canvas.width) return
    looked = now
    const gl = renderer.getContext()
    const row = new Uint8Array(canvas.width * 4)
    gl.readPixels(0, 0, canvas.width, 1, gl.RGBA, gl.UNSIGNED_BYTE, row)
    const sum = [0, 0, 0]
    for (let i = 0; i < row.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += row[i + k]
    // (the edges of the screen are shaded a little)
    document.documentElement.style.setProperty('--floor', `rgb(${sum.map((x) => Math.round((x / canvas.width) * 0.86)).join(' ')})`)
  }
  const tick = (now: number) => {
    if (last) cope(now - last)
    if (finished) return
    last = now
    // (a scene that never rests has to notice for itself that its place on the page has moved)
    if (drawn % 20 === 1 && where() !== placed) fit()
    let busy = step(now)
    if (aimCamera(now)) busy = true
    // the gap before a drowsy frame says nothing about how fast this phone is
    if (busy === 'idle') last = 0
    renderer.render(scene, camera)
    if (drawn > 2 || !busy) readFloor(now, !busy)
    drawn++
    raf = busy === true ? requestAnimationFrame(tick) : 0
    if (busy === 'idle') nap = setTimeout(wake, IDLE_MS)
    else if (!busy && look3d.crisp) still = setTimeout(sharpen, CRISP_AFTER_MS)
  }
  let still: ReturnType<typeof setTimeout> | undefined
  let sharp = false
  /** one frame with every dot this screen has (two for each on a plain one), up until something moves again */
  function sharpen() {
    if (raf || finished) return
    const { width, height } = canvas.getBoundingClientRect()
    const px = Math.min(devicePixelRatio < 2 ? devicePixelRatio * 2 : Math.min(devicePixelRatio, 3), Math.sqrt(CRISP_DOTS / (width * height || 1)))
    if (px <= renderer.getPixelRatio()) return
    sharp = true
    renderer.setPixelRatio(px)
    renderer.render(scene, camera)
  }
  function wake(): void {
    if (raf || finished) return
    // the page may have moved the board's place without resizing it
    if (where() !== placed) return fit()
    clearTimeout(nap)
    clearTimeout(still)
    if (sharp) {
      sharp = false
      renderer.setPixelRatio(Math.min(devicePixelRatio, levels[level].px))
    }
    last = 0
    raf = requestAnimationFrame(tick)
  }

  /* ── the camera: over your own side, backing off until the whole board fits ── */
  const from = new THREE.Vector3(...look3d.from).normalize()
  let corners = look3d.corners
  /** where across the scene the middle of the view is */
  let middle = 0
  const pose = (): Pose => ({ p: new THREE.Vector3(), a: new THREE.Vector3() })
  /** where you sit and play from; where the camera is now; where it's going, or stays */
  const seat = pose()
  const eye = pose()
  let rest = seat
  let flight: { from: Pose; at: number; dur: number } | null = null
  /** a quick lean towards something, and back */
  let lean: { x: number; z: number; at: number } | null = null
  /** a knock that rattles the view and dies away */
  let jolt: { by: number; at: number } | null = null
  const fly = (to: Pose, dur: number, wait = 0) => {
    if (calm) return
    rest = to
    flight = { from: { p: eye.p.clone(), a: eye.a.clone() }, at: performance.now() + wait, dur }
    wake()
  }
  /** puts the camera where it should be by now; true while it's still moving */
  function aimCamera(now: number) {
    if (look3d.own) {
      look3d.own(camera, now, shape)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      return false
    }
    let busy = false
    if (flight) {
      const k = Math.min(1, Math.max(0, (now - flight.at) / flight.dur))
      const e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2
      eye.p.lerpVectors(flight.from.p, rest.p, e)
      eye.a.lerpVectors(flight.from.a, rest.a, e)
      if (k === 1) flight = null
      else busy = true
    } else {
      eye.p.copy(rest.p)
      eye.a.copy(rest.a)
    }
    camera.position.copy(eye.p)
    const look = eye.a.clone()
    if (lean) {
      const k = Math.min(1, Math.max(0, (now - lean.at) / 1100))
      const e = Math.sin(Math.PI * k ** 0.6) * 0.09
      const to = new THREE.Vector3(lean.x, 0.5, lean.z)
      camera.position.lerp(to, e)
      look.lerp(to, e * 1.2)
      if (k === 1) lean = null
      else busy = true
    }
    if (jolt) {
      const k = (now - jolt.at) / 420
      if (k >= 1) jolt = null
      else if (k > 0) {
        const e = jolt.by * (1 - k) ** 2
        look.x += Math.sin(now * 0.09) * e
        look.z += Math.cos(now * 0.073) * e
        busy = true
      } else busy = true
    }
    camera.lookAt(look)
    camera.updateMatrixWorld()
    return busy
  }
  const slot = host.parentElement!
  let placed = ''
  let shape = 1
  const boxes = () => {
    const c = canvas.getBoundingClientRect()
    const s = slot.getBoundingClientRect()
    return { w: c.width, h: c.height, x: s.left - c.left, y: s.top - c.top, sw: s.width, sh: s.height }
  }
  function where() {
    // an ultimate has the whole page upside down for a moment (match/ultSeconds.tsx): the board hasn't gone anywhere
    if (placed && document.documentElement.classList.contains('ult-turned')) return placed
    return Object.values(boxes()).map(Math.round).join()
  }
  function fit(): void {
    const { w: W, h: H, x: left, y: top, sw: w, sh: h } = boxes()
    placed = where()
    if (!W || !H || !w || !h) return
    renderer.setSize(W, H, false)
    shape = w / h
    if (look3d.own) {
      camera.aspect = shape
      camera.setViewOffset(w, h, -left, -top, W, H)
      aimCamera(performance.now())
      renderer.render(scene, camera)
      return wake()
    }
    from.set(...(W > H * 1.2 && look3d.fromWide ? look3d.fromWide : look3d.from)).normalize()
    // aim at the board's own place first, then widen the view to the whole screen round it
    camera.clearViewOffset()
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    const aim = new THREE.Vector3(middle, 0, 0)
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
        v.copy(c)
        v.x += middle
        v.project(camera)
        x = Math.max(x, Math.abs(v.x))
        lo = Math.min(lo, v.y)
        hi = Math.max(hi, v.y)
      }
      return { x, lo, hi }
    }
    const mx = 1 - (2 * MARGIN) / w
    const my = 1 - (2 * MARGIN) / h
    let d = 9
    for (; d < 60; d += 0.15) {
      look(d)
      // slide the view up or down so the board sits in the middle
      for (let k = 0; k < 3; k++) {
        const r = reach()
        const by = ((r.lo + r.hi) / 2) * d * (look3d.upright ? 0.2 : 0.3)
        if (look3d.upright) aim.y += by
        else aim.z -= by
        look(d)
      }
      const r = reach()
      if (r.x <= mx && r.hi <= my && r.lo >= -my) break
    }
    seat.p.copy(camera.position)
    seat.a.copy(aim)
    camera.setViewOffset(w, h, -left, -top, W, H)
    aimCamera(performance.now())
    // at once: a resized canvas is blank until it's drawn again
    renderer.render(scene, camera)
    wake()
  }
  const ro = new ResizeObserver(fit)
  ro.observe(canvas)
  ro.observe(slot)

  /* ── fingers ── */
  const ray = new THREE.Raycaster()
  const point = (x: number, y: number) => {
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), camera)
    return ray.ray
  }

  return {
    calm,
    camera,
    scene,
    keep,
    put,
    sheet,
    addSun,
    addDaylight,
    anisotropy: renderer.capabilities.getMaxAnisotropy(),
    wake,
    fly,
    /** looks at another part of the scene from now on: what has to fit, measured from `x` */
    frame(what: THREE.Vector3[], x: number, dur: number) {
      corners = what
      middle = x
      rest = seat
      flight = dur && !calm ? { from: { p: eye.p.clone(), a: eye.a.clone() }, at: performance.now(), dur } : null
      fit()
    },
    /** gets everything in the scene ready to draw before it's shown, so its first frame doesn't freeze the page */
    warm: () => renderer.compileAsync(scene, camera).then(() => renderer.render(scene, camera), () => {}),
    /** where you play from, as things stand */
    seat: (): Pose => ({ p: seat.p.clone(), a: seat.a.clone() }),
    /** back to your seat, or a lean from it; both only matter when the camera has been away, or hasn't */
    sit: (dur: number) => rest !== seat && fly(seat, dur),
    leanTo(x: number, z: number, wait: number) {
      if (rest === seat && !calm) lean = { x, z, at: performance.now() + wait }
    },
    shake(by: number) {
      if (!calm) jolt = { by, at: performance.now() }
    },
    /** the first look: from somewhere in the place, down to your own seat */
    enter(p: [number, number, number], a: [number, number, number], dur: number) {
      if (calm) return
      fit()
      eye.p.set(...p)
      eye.a.set(...a)
      fly(rest, dur)
    },
    point,
    /** where a spot in the scene is on the page, for the tests */
    onPage(v: THREE.Vector3) {
      const s = v.clone().project(camera)
      const r = canvas.getBoundingClientRect()
      return { x: r.left + ((s.x + 1) / 2) * r.width, y: r.top + ((1 - s.y) / 2) * r.height }
    },
    stats: () => ({ drawn, level, ms, px: renderer.getPixelRatio() }),
    dispose() {
      finished = true // nothing may start drawing again
      document.documentElement.style.removeProperty('--floor')
      cancelAnimationFrame(raf)
      clearTimeout(nap)
      clearTimeout(still)
      clearTimeout(shown)
      ro.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      trash.forEach((x) => x.dispose())
      for (const s of suns) s.shadow.map?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
