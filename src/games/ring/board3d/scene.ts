import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { createStage } from '../../../match/board3d/stage'
import { CHAIN, where, type Seat } from '../engine'
import { LAPS_PER_SKY, OFF, R, WALL, isOut, itemsAt, sideNow, stopped, type View } from '../ways'
import { GROUND, buildFair } from './fair'

/*
 * Ring Dash on a funfair wheel: the players' own characters run round its rim and tumble through it, past
 * candy-striped barriers, for gold stars. It draws whatever `read` says is happening, every frame, and decides
 * nothing: the run (engine.ts) is worked out the same with or without it.
 */

export interface WheelScene {
  /** a player's face, running and after a crash */
  face(seat: Seat, run: HTMLImageElement, ouch: HTMLImageElement): void
  stats(): { drawn: number; level: number; ms: number }
  dispose(): void
}

/** a unit of the ring as it's worked out, in the scene */
const U = 0.04
const RIM = R * U
const SKIN = ['#ff5a1f', '#2d5bff']
const PLUM = '#33195c'
const TRAIL = 14
const BITS = 150

const spot = (f: number, r: number) => ({ x: Math.sin(f * Math.PI * 2) * r * U, y: Math.cos(f * Math.PI * 2) * r * U })

export async function createWheelScene(host: HTMLElement, onFail: () => void, read: () => View): Promise<WheelScene> {
  await document.fonts.load('800 60px "Bricolage Grotesque"').catch(() => {})
  const E = 5.35
  const corners = [-E, E].flatMap((x) => [new THREE.Vector3(x, -E, 0), new THREE.Vector3(x, E, 0)])
  const stage = await createStage(host, onFail, { background: '#8fd0ee', fog: [34, 85], exposure: 1, environment: 0.25, from: [0, 0.03, 1], corners, upright: true }, step)
  const { calm, scene, keep, put, sheet } = stage
  const fair = buildFair(stage)
  const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...extra }))
  const flat = (color: string, extra: THREE.MeshBasicMaterialParameters = {}) => keep(new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false, ...extra }))

  /* ── the wheel: legs, turning spokes, the rim you run on ── */
  const steel = std('#2a9d90')
  for (const s of [-1, 1]) {
    const leg = put(new RoundedBoxGeometry(0.42, 10, 0.4, 2, 0.1), steel, s * 1.75, GROUND / 2, -1.5, false)
    leg.rotation.z = s * 0.37
  }
  const spokes = new THREE.Group()
  const spoke = std('#8a6bc4')
  for (let k = 0; k < 12; k++) {
    const m = new THREE.Mesh(k ? (spokes.children[0] as THREE.Mesh).geometry : keep(new THREE.BoxGeometry(0.07, RIM * 2, 0.07)), spoke)
    m.rotation.z = (k * Math.PI) / 12
    spokes.add(m)
  }
  spokes.position.z = -0.7
  scene.add(spokes)
  put(new THREE.TorusGeometry(RIM, 0.2, 12, 120), std(PLUM), 0, 0, -0.14, false)
  const rimM = std('#fff3dc', { emissive: '#ffdca0', emissiveIntensity: 0 })
  put(new THREE.TorusGeometry(RIM, 0.14, 14, 120), rimM, 0, 0, 0, false)

  const o = new THREE.Object3D()
  const tint = new THREE.Color()
  const warm = new THREE.Color('#ffb52e')
  const lit = new THREE.Color('#fff7cf')
  const BULBS = 48
  const bulbs = keep(new THREE.InstancedMesh(keep(new THREE.SphereGeometry(0.062, 10, 8)), flat('#ffffff'), BULBS))
  for (let i = 0; i < BULBS; i++) {
    const p = spot(i / BULBS, R)
    o.position.set(p.x, p.y, 0.14)
    o.updateMatrix()
    bulbs.setMatrixAt(i, o.matrix)
    bulbs.setColorAt(i, warm)
  }
  scene.add(bulbs)

  /* ── the hub: the score, and a lamp for each star in a row ── */
  put(new THREE.CylinderGeometry(1.95, 1.95, 0.4, 56).rotateX(Math.PI / 2), std(PLUM, { roughness: 0.6 }), 0, 0, -0.5, false)
  put(new THREE.TorusGeometry(1.95, 0.1, 10, 72), std('#ffc531', { roughness: 0.35 }), 0, 0, -0.3, false)
  const board = sheet(512)
  put(new THREE.PlaneGeometry(2.7, 2.7), flat('#ffffff', { map: board.t, transparent: true }), 0, 0, -0.28, false)
  const row = Array.from({ length: CHAIN }, (_, i) => {
    const a = i / CHAIN
    return put(new THREE.SphereGeometry(0.115, 12, 10), flat('#5b3b8f'), Math.sin(a * Math.PI * 2) * 1.62, Math.cos(a * Math.PI * 2) * 1.62, -0.26, false)
  })
  let written = ''
  const write = (n: string, note: string) => {
    if (written === `${n}|${note}`) return
    written = `${n}|${note}`
    const { g, t } = board
    g.clearRect(0, 0, 512, 512)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = '#fffaf0'
    g.font = `800 ${n.length > 2 ? 210 : 270}px "Bricolage Grotesque", sans-serif`
    g.fillText(n, 256, note ? 226 : 268)
    if (note) {
      g.fillStyle = '#ffd35c'
      g.font = '700 62px "Bricolage Grotesque", sans-serif'
      g.fillText(note, 256, 392, 330)
    }
    t.needsUpdate = true
  }

  /* ── the barriers and the stars ── */
  const candy = sheet(64, 256)
  candy.g.fillStyle = '#e8112d'
  candy.g.fillRect(0, 0, 64, 256)
  candy.g.fillStyle = '#fff6e6'
  for (let y = -64; y < 256; y += 86) {
    candy.g.beginPath()
    candy.g.moveTo(0, y + 64)
    candy.g.lineTo(64, y)
    candy.g.lineTo(64, y + 26)
    candy.g.lineTo(0, y + 90)
    candy.g.fill()
  }
  // (their own colours, whatever the light: they have to be seen at a glance)
  const wallM = std('#ffffff', { map: candy.t, emissive: '#ffffff', emissiveMap: candy.t, emissiveIntensity: 0.1, toneMapped: false, envMapIntensity: 0 })
  const hitM = flat('#fff2a8')
  const long = WALL * U
  const wallG = keep(new RoundedBoxGeometry(0.3, long, 0.62, 3, 0.1).translate(0, long / 2, 0))
  const shape = new THREE.Shape()
  for (let k = 0; k < 10; k++) {
    const r = k % 2 ? 0.17 : 0.34
    shape[k ? 'lineTo' : 'moveTo'](Math.sin((k * Math.PI) / 5) * r, Math.cos((k * Math.PI) / 5) * r)
  }
  const starG = keep(new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.04, bevelSegments: 2 }).translate(0, 0, -0.05))
  const starM = std('#ffc21f', { roughness: 0.3, emissive: '#ff9d00', emissiveIntensity: 0.3, toneMapped: false })
  const pool = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const all: THREE.Mesh[] = []
    let used = 0
    const next = () => {
      if (used === all.length) {
        const m = new THREE.Mesh(geo, mat)
        scene.add(m)
        all.push(m)
      }
      const m = all[used++]
      m.visible = true
      return m
    }
    const rest = () => {
      for (let i = used; i < all.length; i++) all[i].visible = false
      used = 0
    }
    // some ready from the start, so the first lap makes nothing
    for (let i = 0; i < 16; i++) next()
    rest()
    return { next, rest }
  }
  const walls = pool(wallG, wallM)
  const stars = pool(starG, starM)

  /* ── the runner ── */
  const runner = new THREE.Group()
  const back = new THREE.Mesh(keep(new THREE.CircleGeometry(0.55, 40)), flat('#fffaf0'))
  back.position.z = -0.03
  const discs = SKIN.map((c) => flat(c))
  const disc = new THREE.Mesh(keep(new THREE.CircleGeometry(0.48, 40)), discs[0])
  // (a blank picture until theirs come, so nothing has to be made ready again)
  const headM = flat('#ffffff', { map: sheet(4).t, transparent: true, alphaTest: 0.02 })
  const head = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.98, 0.98)), headM)
  head.position.z = 0.03
  head.visible = false
  const top = new THREE.Group()
  top.add(back, disc, head)
  const shoes = [-1, 1].map(() => {
    const m = new THREE.Mesh(keep(new THREE.SphereGeometry(0.13, 12, 10)), std('#2a1746'))
    m.scale.set(1.25, 0.75, 1)
    return m
  })
  runner.add(top, ...shoes)
  scene.add(runner)
  const pictures: ({ run: THREE.Texture; ouch: THREE.Texture } | undefined)[] = []

  const dot = keep(new THREE.CircleGeometry(0.36, 24))
  const trail = Array.from({ length: TRAIL }, (_, i) => {
    const m = new THREE.Mesh(dot, flat('#ffffff', { transparent: true, opacity: 0.42 * (1 - i / TRAIL), depthWrite: false }))
    m.scale.setScalar(1 - (i / TRAIL) * 0.75)
    scene.add(m)
    return m
  })

  /* ── bits of paper: a star taken, a crash, a row of eight ── */
  const bits = Array.from({ length: BITS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, at: 0, life: 0, size: 0 }))
  const paper = keep(new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(0.2, 0.14)), flat('#ffffff', { side: THREE.DoubleSide }), BITS))
  paper.frustumCulled = false
  for (let i = 0; i < BITS; i++) paper.setColorAt(i, tint.set('#fff'))
  scene.add(paper)
  let bit = 0
  const burst = (now: number, x: number, y: number, z: number, n: number, speed: number, colours: string[], life: number, size = 1) => {
    if (calm) return
    for (let k = 0; k < n; k++) {
      const i = bit++ % BITS
      const a = Math.random() * Math.PI * 2
      const v = speed * (0.35 + Math.random() * 0.65)
      bits[i] = { x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: Math.random() * speed * 0.3, spin: Math.random() * 12, at: now, life: life * (0.6 + Math.random() * 0.4), size }
      paper.setColorAt(i, tint.set(colours[k % colours.length]))
    }
    paper.instanceColor!.needsUpdate = true
  }
  const PARTY = ['#ffc531', '#ff6f4a', '#4ac1a2', '#f0567f', '#fffaf0', '#7f9bff']

  /* ── every frame ── */
  let shown = ''
  let last: string | null = null
  let crashed = false
  let flashFrom = -9999
  let rockets: { at: number; x: number; y: number }[] = []
  function step(now: number) {
    const v = read()
    const at = stopped(v)
    const out = isOut(v)
    const { lap, f } = where(at)
    const k = sideNow(v.taps, at)
    const here = spot(f, R + k * OFF)

    // another run on the wheel: nothing that already happened in it is news
    const key = `${v.g}:${v.seat}`
    if (key !== shown) {
      shown = key
      last = v.run.last?.id ?? null
      crashed = out
      disc.material = discs[v.seat]
      trail.forEach((m) => (m.material as THREE.MeshBasicMaterial).color.set(SKIN[v.seat]))
    }
    if (v.run.last && v.run.last.id !== last) {
      last = v.run.last.id
      burst(now, here.x, here.y, 0.4, v.run.last.bonus ? 26 : 9, v.run.last.bonus ? 6 : 3.4, v.run.last.bonus ? PARTY : ['#ffc531', '#fff3b0'], 520)
      if (v.run.last.bonus) {
        flashFrom = now
        fair.cheer(now)
        rockets = [0, 220, 430].map((d, i) => ({ at: now + d, x: [-5, 5.4, -1][i], y: [6.4, 7.4, 8.6][i] }))
      }
    }
    if (out && !crashed) {
      crashed = true
      stage.shake(0.3)
      fair.cheer(now)
      burst(now, here.x, here.y, 0.5, 30, 7, [SKIN[v.seat], '#ff2f45', '#fff6e6', '#ffc531'], 800)
    }
    rockets = rockets.filter((r) => r.at > now || void burst(now, r.x, r.y, -6, 26, 7, PARTY, 1100, 1.5))

    const night = fair.step(now, Math.floor(lap / LAPS_PER_SKY))
    wallM.emissiveIntensity = 0.1 + night * 0.75
    rimM.emissiveIntensity = night * 0.5
    starM.emissiveIntensity = 0.3 + night * 0.6

    /* the wheel */
    spokes.rotation.z = calm ? 0 : -now * 0.00022
    const flash = now - flashFrom < 900 && !calm
    for (let i = 0; i < BULBS; i++) {
      const on = flash ? (i + Math.floor(now / 90)) % 2 : ((i - now * 0.012) % 6 + 6) % 6 < 2 ? 1 : 0
      bulbs.setColorAt(i, tint.copy(warm).multiplyScalar(0.72 + night * 0.28).lerp(lit, on && !calm ? 1 : 0))
    }
    bulbs.instanceColor!.needsUpdate = true
    const inRow = v.run.chain % CHAIN
    row.forEach((m, i) => (m.material as THREE.MeshBasicMaterial).color.set(flash ? (Math.floor(now / 90) % 2 ? '#ffd35c' : '#fffaf0') : i < inRow ? '#ffd35c' : '#5b3b8f'))
    write(v.t < 0 ? String(Math.ceil(-v.t / 1000)) : String(v.run.score), v.note ?? '')

    /* what's on it: barriers grow out of the rim as the next lap comes in */
    for (const { it, o: come } of itemsAt(v)) {
      const outer = it.side === 'out'
      if (it.kind === 'wall') {
        const m = walls.next()
        const p = spot(it.a, R)
        m.position.set(p.x, p.y, 0)
        m.rotation.z = -it.a * Math.PI * 2 + (outer ? 0 : Math.PI)
        m.scale.set(1, Math.max(0.001, come), 1)
        m.material = out && v.run.hit === it.id && Math.floor((v.t - v.run.crash!) / 90) % 2 === 0 && v.t - v.run.crash! < 720 ? hitM : wallM
      } else {
        const m = stars.next()
        const p = spot(it.a, R + (outer ? OFF : -OFF))
        m.position.set(p.x, p.y, 0.1)
        m.rotation.set(0, calm ? 0 : Math.sin(now * 0.004 + it.a * 30) * 0.6, 0)
        m.scale.setScalar(Math.max(0.001, come))
      }
    }
    walls.rest()
    stars.rest()

    /* them: feet to the rim, turning over as they go through it */
    const lean = -f * Math.PI * 2 + ((1 - k) / 2) * Math.PI
    const pic = pictures[v.seat]
    head.visible = !!pic
    if (pic && headM.map !== (out ? pic.ouch : pic.run)) headM.map = out ? pic.ouch : pic.run
    if (out) {
      // knocked off, down in front of the wheel, to the ground
      const s = (v.t - v.run.crash!) / 1000
      const way = -Math.cos(f * Math.PI * 2)
      const floor = GROUND + 2.3
      const y = here.y + 5 * s - 13 * s * s
      runner.position.set(Math.max(-5, Math.min(5, here.x + way * Math.min(s, 1.4) * 1.6)), Math.max(floor, y), 0.3 + Math.min(3.6, s * 3))
      runner.rotation.z = y > floor ? lean - way * s * 7 : 0.35
    } else {
      runner.position.set(here.x, here.y, 0.3)
      runner.rotation.z = lean
    }
    const going = v.t > 0 && !out && !calm
    const stride = v.t * 0.022
    top.position.y = 0.08 + (going ? Math.abs(Math.sin(stride)) * 0.05 : 0)
    shoes.forEach((m, i) => {
      const a = stride + i * Math.PI
      m.position.set((i ? 0.17 : -0.17) * (going ? 0.3 : 1) + (going ? Math.sin(a) * 0.22 : 0), -0.43 + (going ? Math.max(0, Math.cos(a)) * 0.11 : 0), 0.04)
    })
    trail.forEach((m, i) => {
      const tt = at - (i + 1) * 20
      m.visible = tt > 0 && !out
      if (!m.visible) return
      const w = where(tt)
      const p = spot(w.f, R + sideNow(v.taps, tt) * OFF)
      m.position.set(p.x, p.y, 0.2 - i * 0.004)
    })

    /* the paper in the air */
    bits.forEach((b, i) => {
      const s = (now - b.at) / 1000
      const left = b.life ? 1 - (now - b.at) / b.life : 0
      o.position.set(b.x + b.vx * s, b.y + b.vy * s - 5 * s * s, b.z + b.vz * s)
      o.rotation.set(b.spin * s, b.spin * s * 0.7, b.spin)
      o.scale.setScalar(left > 0 ? b.size * Math.min(1, left * 2) : 0)
      o.updateMatrix()
      paper.setMatrixAt(i, o.matrix)
    })
    o.rotation.set(0, 0, 0)
    paper.instanceMatrix.needsUpdate = true
    return true
  }

  await stage.warm()
  if (read().t < -1200) stage.enter([5, -6.5, 15], [0, -3, 0], 1500)
  stage.wake()

  const texture = (im: HTMLImageElement) => {
    const { g, t } = sheet(256)
    g.drawImage(im, 0, 0, 256, 256)
    return t
  }
  return {
    face(seat, run, ouch) {
      pictures[seat] = { run: texture(run), ouch: texture(ouch) }
    },
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
