import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/*
 * Letter tiles as real blocks, for Word Hunt (a 4x4 board) and Anagram (a tray with a sloped rack behind
 * it). It only draws and animates; the games own the rules. Built for phones: it draws only while
 * something is moving, turns its own detail down if frames come slowly, and gives up (onFail, and the
 * game shows its flat board) if that isn't enough or the phone takes the graphics away.
 */

const H = 0.44
const PITCH = 1.1
/** px of canvas around the drawing (matches styles/tiles3d.css) */
const BLEED = 16
const SINK = 0.17
/** how far the rack leans towards you */
const LEAN = 0.6

const C = { cream: '#f3ead8', hit: '#ffd23f', good: '#35b56c', bad: '#e8291c', board: '#1d1a24', well: '#0e0d12', path: '#ff5a1f', dupe: '#b9b0a6', locked: '#8f897f' }
type Tint = 'cream' | 'hit' | 'good' | 'bad' | 'dupe' | 'locked'

interface Move { from: THREE.Vector3; to: THREE.Vector3; r0: number; r1: number; at: number; dur: number; arc: number; shake: number }
interface Tile { g: THREE.Group; mat: THREE.MeshStandardMaterial; rest: THREE.Vector3; lean: number; move: Move | null; tint: THREE.Color; tints: { at: number; c: THREE.Color }[] }

export interface TileScene {
  /** new letters, face down; reveal() turns them over */
  deal(letters: readonly string[]): void
  reveal(): void
  /** time's up: the tiles go grey */
  lock(on: boolean): void
  /** the Word Hunt square under a point on the page, or -1 (near a corner counts as neither) */
  squareAt(x: number, y: number): number
  /** the Anagram tile resting nearest a point on the page, or -1. Goes by where tiles rest, so one in flight can't get in the way */
  tileAt(x: number, y: number): number
  /** Word Hunt: the squares pressed down, in order */
  press(path: number[]): void
  /** Word Hunt: a word was let go of */
  result(path: number[], kind: 'good' | 'bad' | 'dupe'): void
  /** Anagram: which letters are on the rack, and the order of those in the tray */
  arrange(picked: number[], order: number[], shuffled?: boolean): void
  /** Anagram: the whole rack is right or wrong */
  verdict(picked: number[], good: boolean): void
  /** an Ultimate hit the board: a tile crumbles away and comes back, or jumps */
  dust(i: number, away: boolean): void
  jump(i: number): void
  /** how it's coping, for the tests */
  stats(): { drawn: number; level: number; ms: number }
  dispose(): void
}

/** detail, from best to barest: device pixels per pixel, and shadows, which go first so the letters stay sharp */
const LEVELS = [{ px: 2, shadow: true }, { px: 1.5, shadow: true }, { px: 1.5, shadow: false }, { px: 1, shadow: false }]
/** frames measured before deciding, and the average (ms) that's too slow */
const SAMPLE = 30
const SLOW_MS = 24
const HOPELESS_MS = 50

export async function createTileScene(host: HTMLElement, kind: 'board' | 'rack', onFail: () => void): Promise<TileScene> {
  await document.fonts.load('100px "Bowlby One"')
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  // its own canvas each time: phones allow only a few at once, so a finished one is given back completely
  const canvas = document.createElement('canvas')
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  canvas.className = 't3d__canvas'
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
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 80)

  // from over the left shoulder, so shadows fall down and right like the rest of the site
  scene.add(new THREE.HemisphereLight('#ffffff', '#b9a98a', 1.35))
  const sun = new THREE.DirectionalLight('#fff3dc', 1.95)
  sun.position.set(-4, 9, -3.2)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(1024)
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 24 })
  sun.shadow.normalBias = 0.02
  sun.shadow.radius = 4
  scene.add(sun)
  const front = new THREE.DirectionalLight('#ffffff', 0.7)
  front.position.set(2, 4, 9)
  scene.add(front)

  /** kept for the whole match, and what belongs to the current letters only */
  const trash: { dispose(): void }[] = []
  const keep = <T extends { dispose(): void }>(x: T) => (trash.push(x), x)
  let set = new THREE.Group()
  let setTrash: { dispose(): void }[] = []
  const own = <T extends { dispose(): void }>(x: T) => (setTrash.push(x), x)
  const solid = (g: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, rx = 0) => {
    const m = new THREE.Mesh(own(g), own(new THREE.MeshStandardMaterial({ color, roughness: 0.75 })))
    m.position.set(x, y, z)
    m.rotation.x = rx
    m.castShadow = m.receiveShadow = true
    set.add(m)
    return m
  }
  /** the same shallow square many times over, drawn in one go */
  const wells = (at: THREE.Vector3[], size: number, color: string, rx = 0) => {
    const m = new THREE.InstancedMesh(own(new THREE.BoxGeometry(size, 0.04, size)), own(new THREE.MeshStandardMaterial({ color, roughness: 0.75 })), at.length)
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), rx)
    at.forEach((p, i) => m.setMatrixAt(i, new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1))))
    m.receiveShadow = true
    own(m)
    set.add(m)
  }

  /* ── what they sit on ── */
  let wide = 4
  let span = 0
  const colX = (c: number) => (c - (wide - 1) / 2) * PITCH
  const floor = new THREE.Mesh(keep(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2)), keep(new THREE.ShadowMaterial({ opacity: 0.3 })))
  floor.receiveShadow = true
  floor.position.y = -0.5
  scene.add(floor)

  const normal = new THREE.Vector3(0, Math.cos(LEAN), Math.sin(LEAN))
  const down = new THREE.Vector3(0, -Math.sin(LEAN), Math.cos(LEAN))
  const shelf = new THREE.Vector3(0, 0.42, -0.95)
  const trayZ = 0.85
  /* ── the tiles ── */
  const block = keep(new RoundedBoxGeometry(1, H, 1, 3, 0.1))
  const foot = keep(new RoundedBoxGeometry(1.012, 0.12, 1.012, 2, 0.05))
  const footMat = keep(new THREE.MeshStandardMaterial({ color: '#cbb98f', roughness: 0.8 }))
  const face = keep(new THREE.PlaneGeometry(0.86, 0.86).rotateX(-Math.PI / 2))
  const print = (l: string) => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    g.font = '168px "Bowlby One"'
    g.textAlign = 'center'
    const m = g.measureText(l)
    const y = 128 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
    // a pale edge below the ink, so the letter looks pressed into the block
    g.fillStyle = 'rgba(255,255,255,.75)'
    g.fillText(l, 130, y + 4)
    g.fillStyle = '#121016'
    g.fillText(l, 128, y)
    const t = keep(new THREE.CanvasTexture(c))
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = renderer.capabilities.getMaxAnisotropy()
    return t
  }
  const prints = new Map<string, THREE.Material>()
  const inTray = (k: number) => new THREE.Vector3(colX(k), H / 2 + 0.02, trayZ)
  const onRack = (k: number) => shelf.clone().addScaledVector(normal, H / 2 + 0.02).setX(colX(k))
  let tiles: Tile[] = []
  // the orange line between pressed tiles
  const linkBox = keep(new THREE.BoxGeometry(0.17, 0.05, 1))
  const linkMat = keep(new THREE.MeshStandardMaterial({ color: C.path, roughness: 0.75 }))
  const links = Array.from({ length: 16 }, () => {
    const m = new THREE.Mesh(linkBox, linkMat)
    m.visible = false
    scene.add(m)
    return m
  })

  /* ── moving ── */
  const go = (t: Tile, to: THREE.Vector3, lean: number, o: { dur?: number; delay?: number; arc?: number; turns?: number; shake?: number } = {}) => {
    const still = calm || o.dur === 0
    t.rest = to.clone()
    t.lean = lean
    // whole turns already made don't need undoing
    t.g.rotation.x = ((t.g.rotation.x + Math.PI) % (2 * Math.PI)) - Math.PI
    t.move = { from: t.g.position.clone(), to: t.rest, r0: t.g.rotation.x, r1: lean - (still ? 0 : (o.turns ?? 0) * 2 * Math.PI), at: performance.now() + (still ? 0 : (o.delay ?? 0)), dur: still ? 1 : (o.dur ?? 200), arc: still ? 0 : (o.arc ?? 0), shake: still ? 0 : (o.shake ?? 0) }
    wake()
  }
  const paint = (t: Tile, c: Tint, delay = 0, backAfter = 0) => {
    const at = performance.now() + delay
    t.tints = [{ at, c: new THREE.Color(C[c]) }]
    if (backAfter) t.tints.push({ at: at + backAfter, c: new THREE.Color(C[plain()]) })
    wake()
  }

  let locked = false
  const plain = (): Tint => (locked ? 'locked' : 'cream')

  let raf = 0
  let drawn = 0
  let last = 0
  let spent = 0
  let counted = 0
  let ms = 0
  let gone = false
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
    // the first frame after a rest says nothing about speed
    if (last) cope(now - last)
    if (gone) return
    const dt = last ? Math.min(50, now - last) : 16
    last = now
    let busy = false
    for (const t of tiles) {
      const m = t.move
      if (m) {
        const k = Math.min(1, Math.max(0, (now - m.at) / m.dur))
        const e = 1 - (1 - k) ** 3
        t.g.position.lerpVectors(m.from, m.to, m.arc ? k * k * (3 - 2 * k) : e)
        t.g.position.y += m.arc * 4 * k * (1 - k)
        if (m.shake) t.g.position.x += Math.sin(k * Math.PI * 5) * m.shake * (1 - k)
        t.g.rotation.x = m.r0 + (m.r1 - m.r0) * (k * k * (3 - 2 * k))
        if (k === 1) t.move = null
        else busy = true
      }
      while (t.tints.length && now >= t.tints[0].at) t.tint = t.tints.shift()!.c
      if (t.tints.length) busy = true
      if (!t.mat.color.equals(t.tint)) {
        t.mat.color.lerp(t.tint, 1 - Math.exp(-dt / 40))
        const d = t.mat.color
        if (Math.abs(d.r - t.tint.r) + Math.abs(d.g - t.tint.g) + Math.abs(d.b - t.tint.b) < 0.01) d.copy(t.tint)
        busy = true
      }
    }
    renderer.render(scene, camera)
    drawn++
    raf = busy ? requestAnimationFrame(tick) : 0
  }
  function wake() {
    if (raf || gone) return
    last = 0
    raf = requestAnimationFrame(tick)
  }

  let pressed: number[] = []

  /* ── the camera backs off until everything fits ── */
  const box = () => (kind === 'board' ? { x: span / 2 + 0.2, z0: -span / 2 - 0.2, z1: span / 2 + 0.2, y: 0.5 } : { x: span / 2 + 0.2, z0: -1.55, z1: trayZ + 0.75, y: 1 })
  const aim = kind === 'board' ? new THREE.Vector3(0, 0, 0.05) : new THREE.Vector3(0, 0.1, -0.1)
  const from = kind === 'board' ? new THREE.Vector3(0, 1, 0.36).normalize() : new THREE.Vector3(0, 1, 0.8).normalize()
  const fit = () => {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    const v = new THREE.Vector3()
    const b = box()
    // the canvas reaches past the column on every side, so shadows and flying tiles aren't cut off
    const mx = 1 - (2 * BLEED) / w
    const my = 1 - (2 * BLEED) / h
    for (let d = 5; d < 60; d += 0.2) {
      camera.position.copy(aim).addScaledVector(from, d)
      camera.lookAt(aim)
      camera.updateMatrixWorld()
      const out = [-b.x, b.x].some((x) => [b.z0, b.z1].some((z) => [-0.4, b.y].some((y) => (v.set(x, y, z).project(camera), Math.abs(v.x) > mx || Math.abs(v.y) > my))))
      if (!out) break
    }
    // at once: a resized canvas is blank until it's drawn again
    renderer.render(scene, camera)
    wake()
  }
  const ro = new ResizeObserver(fit)

  const build = (letters: readonly string[]) => {
    setTrash.forEach((x) => x.dispose())
    setTrash = []
    scene.remove(set)
    set = new THREE.Group()
    scene.add(set)
    wide = kind === 'board' ? 4 : letters.length
    span = wide * PITCH
    pressed = []
    if (kind === 'board') {
      solid(new RoundedBoxGeometry(span + 0.34, 0.5, span + 0.34, 4, 0.12), C.board, 0, -0.25, 0)
      wells(Array.from({ length: 16 }, (_, i) => new THREE.Vector3(colX(i % 4), 0.005, colX(i >> 2))), 1.04, C.well)
    } else {
      solid(new RoundedBoxGeometry(span + 0.34, 0.5, PITCH + 0.3, 4, 0.12), C.board, 0, -0.25, trayZ)
      wells(Array.from({ length: wide }, (_, i) => new THREE.Vector3(colX(i), 0.005, trayZ)), 1.04, C.well)
      // the rack: a wedge with a lip along the front to hold the tiles
      const a = shelf.clone().addScaledVector(down, 0.62)
      const b = shelf.clone().addScaledVector(down, -0.62)
      const side = new THREE.Shape([new THREE.Vector2(-a.z, -0.5), new THREE.Vector2(-b.z, -0.5), new THREE.Vector2(-b.z, b.y), new THREE.Vector2(-a.z, a.y)])
      solid(new THREE.ExtrudeGeometry(side, { depth: span + 0.34, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-(span + 0.34) / 2, 0, 0), '#a9743f')
      const lip = shelf.clone().addScaledVector(down, 0.63).addScaledVector(normal, 0.07)
      solid(new RoundedBoxGeometry(span + 0.34, 0.26, 0.17, 3, 0.05), '#8d5c2e', 0, lip.y, lip.z, LEAN)
      wells(Array.from({ length: wide }, (_, i) => shelf.clone().setX(colX(i))), 0.98, '#7d5026', LEAN)
    }
    tiles = letters.map((l, i) => {
      const mat = own(new THREE.MeshStandardMaterial({ color: C.cream, roughness: 0.5 }))
      if (!prints.has(l)) prints.set(l, keep(new THREE.MeshBasicMaterial({ map: print(l), transparent: true })))
      const g = new THREE.Group()
      const body = new THREE.Mesh(block, mat)
      const base = new THREE.Mesh(foot, footMat)
      base.position.y = -H / 2 + 0.045 // a touch below the block, so the two undersides never fight
      const top = new THREE.Mesh(face, prints.get(l))
      top.position.y = H / 2 + 0.002
      body.castShadow = body.receiveShadow = true
      g.add(body, base, top)
      set.add(g)
      const rest = kind === 'board' ? new THREE.Vector3(colX(i % 4), H / 2 + 0.02, colX(i >> 2)) : inTray(i)
      g.position.copy(rest)
      g.rotation.x = Math.PI // face down until reveal()
      return { g, mat, rest, lean: 0, move: null, tint: new THREE.Color(C.cream), tints: [] }
    })
    fit()
  }

  const ray = new THREE.Raycaster()
  const point = (x: number, y: number) => {
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), camera)
  }
  const top = new THREE.Plane(new THREE.Vector3(0, 1, 0), -H)
  const spot = new THREE.Vector3()

  const restAt = (i: number) => new THREE.Vector3(colX(i % 4), H / 2 + 0.02, colX(i >> 2))
  ro.observe(canvas)

  return {
    deal(letters) {
      locked = false
      links.forEach((m) => (m.visible = false))
      build(letters)
    },
    reveal() {
      // all of them over within a third of a second: this is a race
      tiles.forEach((t, i) => go(t, t.rest, t.lean, { dur: 230, delay: i * 9, arc: 0.45 }))
    },
    lock(on) {
      if (on === locked) return
      locked = on
      tiles.forEach((t) => paint(t, plain()))
    },
    squareAt(x, y) {
      point(x, y)
      if (!ray.ray.intersectPlane(top, spot)) return -1
      const c = Math.round(spot.x / PITCH + 1.5)
      const r = Math.round(spot.z / PITCH + 1.5)
      if (c < 0 || c > 3 || r < 0 || r > 3) return -1
      // the same catching circle as the flat board, so a diagonal slide can't clip the tiles beside it
      return Math.hypot(spot.x - colX(c), spot.z - colX(r)) <= PITCH * 0.42 ? r * 4 + c : -1
    },
    tileAt(x, y) {
      const r = canvas.getBoundingClientRect()
      const size = (r.width - 2 * BLEED) / (wide + 0.4)
      let best = -1
      let near = size * 0.68
      tiles.forEach((t, i) => {
        spot.copy(t.rest).project(camera)
        const d = Math.hypot(r.left + ((spot.x + 1) / 2) * r.width - x, r.top + ((1 - spot.y) / 2) * r.height - y)
        if (d < near) (best = i), (near = d)
      })
      return best
    },
    press(path) {
      for (const i of path) if (!pressed.includes(i)) (go(tiles[i], restAt(i).setY(H / 2 + 0.02 - SINK), 0, { dur: 90 }), paint(tiles[i], 'hit'))
      for (const i of pressed) if (!path.includes(i)) (go(tiles[i], restAt(i), 0, { dur: 140 }), paint(tiles[i], plain()))
      pressed = [...path]
      links.forEach((m, k) => {
        m.visible = k < path.length - 1
        if (!m.visible) return
        const a = restAt(path[k])
        const b = restAt(path[k + 1])
        m.position.copy(a).lerp(b, 0.5).setY(H - SINK + 0.045)
        m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
        m.scale.z = a.distanceTo(b) > PITCH * 1.2 ? 0.66 : 0.42 // corner to corner, or side to side
      })
      wake()
    },
    result(path, res) {
      pressed = []
      links.forEach((m) => (m.visible = false))
      const big = path.length >= 5
      // quick, or you'd be waiting to read your own letters
      path.forEach((i, k) => {
        const t = tiles[i]
        if (res === 'good') {
          // a longer word throws its tiles higher and turns them over
          go(t, restAt(i), 0, { dur: big ? 400 : 260, delay: k * 24, arc: big ? 1.15 : 0.45, turns: big ? 1 : 0 })
          paint(t, 'good', k * 24, big ? 460 : 320)
        } else {
          go(t, restAt(i), 0, { dur: 260, shake: res === 'bad' ? 0.09 : 0 })
          paint(t, res, 0, 240)
        }
      })
      wake()
    },
    arrange(picked, order, shuffled) {
      picked.forEach((i, k) => {
        const to = onRack(k)
        if (tiles[i].rest.distanceTo(to) > 0.01) (go(tiles[i], to, LEAN, { dur: 210, arc: 0.6 }), paint(tiles[i], 'hit'))
      })
      order.forEach((i, k) => {
        if (picked.includes(i)) return
        const to = inTray(k)
        if (tiles[i].rest.distanceTo(to) > 0.01 || shuffled) (go(tiles[i], to, 0, { dur: shuffled ? 360 : 210, delay: shuffled ? k * 15 : 0, arc: shuffled ? 0.7 + (k % 3) * 0.4 : 0.6, turns: shuffled ? 1 : 0 }), paint(tiles[i], 'cream'))
      })
    },
    verdict(picked, good) {
      picked.forEach((i, k) => {
        go(tiles[i], onRack(k), LEAN, good ? { dur: 460, delay: 90 + k * 45, arc: 1, turns: 1 } : { dur: 300, shake: 0.09 })
        paint(tiles[i], good ? 'good' : 'bad', good ? 90 + k * 45 : 0)
      })
    },
    dust(i, away) {
      const t = tiles[i]
      if (!t) return
      go(t, t.rest.clone().setY(away ? -0.4 : H / 2 + 0.02), t.lean, { dur: 380, delay: away ? (i % 4) * 60 : 0 })
    },
    jump(i) {
      const t = tiles[i]
      if (t) go(t, t.rest, t.lean, { dur: 520, delay: (i % 4) * 30, arc: 1.1 + (i % 3) * 0.3, turns: 1 })
    },
    stats: () => ({ drawn, level, ms }),
    dispose() {
      gone = true // nothing may start drawing again
      cancelAnimationFrame(raf)
      ro.disconnect()
      canvas.removeEventListener('webglcontextlost', lost)
      setTrash.forEach((x) => x.dispose())
      trash.forEach((x) => x.dispose())
      sun.shadow.map?.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      canvas.remove()
    },
  }
}
