import * as THREE from 'three'
import { createStage } from '../../../match/board3d/stage'
import { CELLS, SIZE, cellsOf, type Placed, type ShipId, type Sunk } from '../engine'
import { paper } from './fold'
import { APART, OX, buildCoast, buildWater, swell } from './sea'
import { foldShip, shipLength, type Folded } from './ships'

/*
 * Both players' waters on one real sea, side by side: a shell goes up when a shot is fired and comes down once its answer is known,
 * as a column of water or a fire that stays. A ship that's sunk breaks in the middle and goes under. It only draws,
 * animates and says what's under a finger; Sea.tsx owns the taps.
 */

export type Impact = 'miss' | 'hit' | 'sunk'
export type Noise = 'shell' | 'splash' | 'blast' | 'sinking'
/** which sea: 0 the left one, 1 the right one */
export type Side = 0 | 1
export type Look = Side | 'both'
export interface SeaState {
  /** which battle this is: another one is laid out afresh, not animated into */
  key: string
  ships?: Placed[]
  sunk: Sunk[]
  shots: number[]
  hits: number[]
  pending?: number
  /** while a fleet is being placed: the ship in hand, and squares it can't go to */
  held?: { id: ShipId; cells: number[] }
  bad?: number[]
}
export interface SeaScene {
  set(both: [SeaState, SeaState]): void
  /** one sea fills the view, or both do */
  look(at: Look): void
  mark(side: Side, over: number | null): void
  pick(x: number, y: number): { side: Side; cell: number } | null
  where(side: Side, i: number): { x: number; y: number }
  stats(): { drawn: number; level: number; ms: number }
  dispose(): void
}

const EDGE = 5
const RISE = 330
const FALL = 330
const ease = (k: number) => k * k * (3 - 2 * k)
const clamp = (k: number) => Math.min(1, Math.max(0, k))
const INK = { hit: new THREE.Color('#d81e08'), sunk: new THREE.Color('#7a1322'), miss: new THREE.Color('#bfe9f5'), over: new THREE.Color('#ffe39a'), aim: new THREE.Color('#ffc531') }

interface Ship {
  id: ShipId
  len: number
  cells: number[]
  g: THREE.Group
  aft: THREE.Mesh
  fore: THREE.Mesh
  foam: THREE.Mesh
  sinking: number | null
  wreck: boolean
  /** on its way to where it was just put */
  sail: { p: THREE.Vector3; turn: number; at: number; dur: number } | null
  /** how far out of the water it's held, 0 to 1 */
  lift: number
}

/** Bits of folded paper thrown about: spray, smoke, sparks, planks. The oldest gives way when there are too many. */
function bits(mesh: THREE.InstancedMesh, max: number) {
  const list = Array.from({ length: max }, () => ({ born: 0, life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), fall: 0, from: 0, to: 0, a: new THREE.Color(), b: new THREE.Color(), spin: 0, long: 1 }))
  let next = 0
  const o = new THREE.Object3D()
  const c = new THREE.Color()
  mesh.frustumCulled = false
  for (let i = 0; i < max; i++) {
    mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0))
    mesh.setColorAt(i, c)
  }
  return {
    add(b: { p: THREE.Vector3; v: [number, number, number]; fall?: number; life: number; from: number; to: number; a: string; b?: string; born: number; long?: number }) {
      const s = list[next]
      next = (next + 1) % max
      s.p.copy(b.p)
      s.v.set(...b.v)
      s.a.set(b.a)
      s.b.set(b.b ?? b.a)
      Object.assign(s, { born: b.born, life: b.life, fall: b.fall ?? 0, from: b.from, to: b.to, spin: Math.random() * 6, long: b.long ?? 1 })
    },
    /** true while any are in the air */
    step(now: number) {
      let alive = false
      list.forEach((s, i) => {
        if (!s.life) return
        const t = (now - s.born) / 1000
        const k = t / s.life
        if (k >= 1) s.life = 0
        else alive = true
        const y = s.p.y + s.v.y * t - s.fall * t * t
        // small at birth, small at the end, and gone once it's back in the water
        const size = k < 0 || k >= 1 || y < -0.12 ? 0 : (s.from + (s.to - s.from) * k) * Math.min(1, k * 9) * Math.min(1, (1 - k) * 3)
        o.position.set(s.p.x + s.v.x * t, y, s.p.z + s.v.z * t)
        o.rotation.set(s.spin + t * 3, s.spin * 2 + t * 2, s.spin)
        o.scale.set(size * s.long, size, size)
        o.updateMatrix()
        mesh.setMatrixAt(i, o.matrix)
        mesh.setColorAt(i, c.lerpColors(s.a, s.b, clamp(k * 1.4)))
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
      return alive
    },
  }
}

export async function createSeaScene(host: HTMLElement, onFail: () => void, onLand: (how: Impact, cell: number, side: Side) => void, onNoise: (n: Noise) => void): Promise<SeaScene> {
  await document.fonts.load('700 60px "Bricolage Grotesque"').catch(() => {})
  const around = (half: number) => [-half, half].flatMap((x) => [new THREE.Vector3(x, 0, -EDGE - 0.62), new THREE.Vector3(x, 0, EDGE + 0.2)])
  const ONE = around(5.24)
  const BOTH = around(APART + 5.24)
  const stage = await createStage(host, onFail, { background: '#f6cfa0', fog: [36, 80], exposure: 0.92, environment: 0.3, from: [0, 1, 0.26], fromWide: [0, 1, 0.56], corners: ONE }, step)
  const { calm, scene, keep, sheet, wake } = stage
  const water = buildWater(stage)
  const canoes = buildCoast(stage)
  const rnd = (a: number, b: number) => a + Math.random() * (b - a)
  const level = (x: number, z: number, now: number) => swell(x, z, calm ? 0 : now / 1000)
  let view: Look | null = null

  /* ── what both seas share: letters, card, things that fly ── */
  const names = sheet(1024, 256)
  names.g.font = '700 92px "Bricolage Grotesque", system-ui, sans-serif'
  names.g.textAlign = 'center'
  names.g.textBaseline = 'middle'
  names.g.fillStyle = '#fffaec'
  for (let k = 0; k < 10; k++) {
    names.g.fillText('ABCDEFGHIJ'[k], k * 102.4 + 51, 64)
    names.g.fillText(String(k + 1), k * 102.4 + 51, 192)
  }
  const ink = keep(new THREE.MeshBasicMaterial({ map: names.t, transparent: true, depthWrite: false, toneMapped: false, fog: false }))
  const card = keep(paper())
  const burnt = keep(paper('#8d818c'))
  const froth = keep(new THREE.MeshBasicMaterial({ color: '#e8f7f5', transparent: true, opacity: 0.55, depthWrite: false }))
  const folded = new Map<ShipId, Folded & { ring: THREE.BufferGeometry }>()
  const fold = (id: ShipId) => {
    let f = folded.get(id)
    if (!f) {
      const made = foldShip(id)
      const ring = new THREE.ShapeGeometry(new THREE.Shape(made.outline.map((p) => new THREE.Vector2(p.x * 1.035, p.y * 1.2 + Math.sign(p.y) * 0.04)))).rotateX(-Math.PI / 2)
      folded.set(id, (f = { ...made, ring }))
      keep(f.aft), keep(f.fore), keep(ring)
    }
    return f
  }
  const inScene = <M extends THREE.InstancedMesh>(m: M) => {
    m.frustumCulled = false
    scene.add(m)
    return keep(m)
  }
  const spray = bits(inScene(new THREE.InstancedMesh(keep(new THREE.TetrahedronGeometry(1)), keep(new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.8, emissive: '#8fb6c0', emissiveIntensity: 0.35 })), 190)), 190)
  const smoke = bits(inScene(new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(1, 0)), keep(new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 })), 170)), 170)
  const sparks = bits(inScene(new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(1, 0)), keep(new THREE.MeshBasicMaterial({ toneMapped: false, fog: false })), 110)), 110)
  const ripples = Array.from({ length: 8 }, () => {
    const m = new THREE.Mesh(keep(new THREE.RingGeometry(0.78, 1, 26).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: '#f2fbfa', transparent: true, depthWrite: false })))
    m.visible = false
    m.renderOrder = 1
    scene.add(m)
    return { m, born: 0, size: 1, busy: false }
  })
  const ripple = (p: THREE.Vector3, size: number, born: number) => {
    const r = ripples.find((x) => !x.busy) ?? ripples[0]
    r.m.position.set(p.x, 0.1, p.z)
    Object.assign(r, { born, size, busy: true })
  }
  const column = new THREE.Mesh(keep(new THREE.ConeGeometry(0.34, 1, 7).translate(0, 0.5, 0)), keep(new THREE.MeshStandardMaterial({ color: '#f4fcfb', flatShading: true, roughness: 0.8, emissive: '#a9d3da', emissiveIntensity: 0.4 })))
  column.visible = false
  scene.add(column)
  let columnAt = -1e4
  const letter = keep(new THREE.PlaneGeometry(0.44, 0.55).rotateX(-Math.PI / 2))
  const float = keep(new THREE.IcosahedronGeometry(0.075, 0))
  const floatSkin = keep(new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.7 }))
  const flame = keep(new THREE.ConeGeometry(0.5, 1, 5).translate(0, 0.5, 0))
  const flameSkin = keep(new THREE.MeshBasicMaterial({ toneMapped: false }))
  const flameInk = ['#ff5a1f', '#ff9a2b', '#ffe06a'].map((c) => new THREE.Color(c))
  const buoy = keep(new THREE.OctahedronGeometry(0.17, 0))
  const buoySkin = keep(new THREE.MeshStandardMaterial({ color: '#fffdf4', flatShading: true, roughness: 0.7, emissive: '#fffdf4', emissiveIntensity: 0.25 }))
  const round = keep(new THREE.CapsuleGeometry(0.1, 0.3, 2, 6))
  const roundSkin = keep(new THREE.MeshStandardMaterial({ color: '#2b2f3b', flatShading: true, roughness: 0.5 }))
  const o = new THREE.Object3D()
  const UP = new THREE.Vector3(0, 1, 0)

  const splash = (p: THREE.Vector3, now: number) => {
    for (let k = 0; k < 26; k++) {
      const a = Math.random() * 7
      const r = rnd(0.25, 1.15)
      spray.add({ p, v: [Math.cos(a) * r, rnd(2.6, 5.4), Math.sin(a) * r], fall: 4.9, life: rnd(0.75, 1.25), from: rnd(0.07, 0.16), to: 0.05, a: k % 3 ? '#ffffff' : '#a5dbe6', born: now + rnd(0, 60) })
    }
    ripple(p, 0.95, now)
    ripple(p, 0.62, now + 170)
    column.position.set(p.x, -0.05, p.z)
    columnAt = now
  }
  const blast = (at: THREE.Vector3, now: number, size: number) => {
    const p = at.clone().setY(0.25)
    sparks.add({ p, v: [0, 0.4, 0], life: 0.26, from: 0.75 * size, to: 0.95 * size, a: '#fffbe0', b: '#ffc531', born: now })
    for (let k = 0; k < 13; k++) {
      const a = Math.random() * 7
      const r = rnd(0.3, 1.5) * size
      sparks.add({ p, v: [Math.cos(a) * r, rnd(0.8, 2.8), Math.sin(a) * r], fall: 1.3, life: rnd(0.35, 0.75), from: rnd(0.12, 0.27) * size, to: 0.05, a: k % 2 ? '#ffd23f' : '#ff8a2b', b: '#e23d1e', born: now })
    }
    for (let k = 0; k < 9; k++) {
      const a = Math.random() * 7
      smoke.add({ p, v: [Math.cos(a) * rnd(0.2, 0.7), rnd(0.8, 1.7), Math.sin(a) * rnd(0.2, 0.7)], life: rnd(0.9, 1.7), from: 0.14, to: rnd(0.24, 0.42) * size, a: '#5d5560', b: '#8f8790', born: now + 60 })
      // planks and card thrown clear
      spray.add({ p, v: [Math.cos(a) * rnd(0.8, 2), rnd(2, 4.4), Math.sin(a) * rnd(0.8, 2)], fall: 4.9, life: 1.1, from: rnd(0.06, 0.12), to: 0.07, a: k % 2 ? '#f3e6c8' : '#31405f', born: now, long: 1.9 })
    }
    ripple(at, 1.05 * size, now)
  }

  /* ── one player's sea ── */
  const makeSea = (side: Side) => {
    /** the middle of its squares */
    const cx = (side === 0 ? -APART : APART) + OX
    const at = (i: number) => new THREE.Vector3((i % SIZE) - 4.5 + cx, 0, Math.floor(i / SIZE) - 4.5)
    for (let k = 0; k < 20; k++) {
      const down = k > 9
      const n = k % 10
      const geo = keep(letter.clone())
      const uv = geo.attributes.uv
      for (let i = 0; i < 4; i++) uv.setXY(i, (n + uv.getX(i)) / 10, (down ? 0 : 0.5) + uv.getY(i) * 0.5)
      const m = new THREE.Mesh(geo, ink)
      m.position.set(down ? cx - EDGE - 0.36 : n - 4.5 + cx, 0.2, down ? n - 4.5 : -EDGE - 0.38)
      m.renderOrder = 3
      scene.add(m)
    }
    // a line of floats round the edge
    const FLOATS = 80
    const floats = inScene(new THREE.InstancedMesh(float, floatSkin, FLOATS))
    const floatAt = Array.from({ length: FLOATS }, (_, k) => {
      const s = Math.floor(k / 20)
      const u = (k % 20) / 2 - 5
      return s === 0 ? [u, -5] : s === 1 ? [5, u] : s === 2 ? [-u, 5] : [-5, -u]
    }).map(([x, z]) => [x + cx, z])
    floatAt.forEach((_, k) => floats.setColorAt(k, new THREE.Color(k % 2 ? '#fff6e2' : '#ff6a2b')))
    floats.castShadow = true
    const flames = inScene(new THREE.InstancedMesh(flame, flameSkin, 51))
    flames.count = 0
    const buoys = inScene(new THREE.InstancedMesh(buoy, buoySkin, CELLS))
    buoys.count = 0
    buoys.castShadow = true
    const shell = new THREE.Mesh(round, roundSkin)
    shell.castShadow = true
    /** where it will come down: the ring closes as it falls */
    const sight = new THREE.Mesh(keep(new THREE.RingGeometry(0.8, 1, 28).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: '#ffe39a', transparent: true, depthWrite: false, toneMapped: false })))
    sight.renderOrder = 2
    shell.visible = sight.visible = false
    scene.add(shell, sight)

    let known: SeaState | null = null
    let ships: Ship[] = []
    let fires: { i: number; p: THREE.Vector3; seed: number; puff: number }[] = []
    let missed: { p: THREE.Vector3; born: number }[] = []
    let over: number | null = null
    let flying: { i: number; born: number; /** when it starts down: once the answer's in */ drop: number | null; then: ((now: number) => void) | null } | null = null
    let plan: { when: number; run: (now: number) => void }[] = []
    /** the camera has gone to watch one of these ships go down */
    let away = false
    const later = (when: number, run: (now: number) => void) => plan.push({ when, run })

    /** where a ship lies on its squares */
    const berth = (cells: number[]) => ({ p: at(cells[0]).lerp(at(cells.at(-1)!), 0.5), turn: cells[1] - cells[0] === SIZE ? -Math.PI / 2 : 0 })
    const launch = (id: ShipId, cells: number[]): Ship => {
      const f = fold(id)
      const g = new THREE.Group()
      const [aft, fore] = [f.aft, f.fore].map((geo) => {
        const m = new THREE.Mesh(geo, card)
        m.castShadow = m.receiveShadow = true
        g.add(m)
        return m
      })
      const foam = new THREE.Mesh(f.ring, froth)
      foam.position.y = 0.05
      foam.renderOrder = 1
      g.add(foam)
      const b = berth(cells)
      g.position.copy(b.p)
      g.rotation.order = 'YXZ'
      g.rotation.y = b.turn
      scene.add(g)
      const s: Ship = { id, len: shipLength(id), cells, g, aft, fore, foam, sinking: null, wreck: false, sail: null, lift: 0 }
      ships.push(s)
      return s
    }
    /** `k`: how far gone it is, from afloat (0) to a wreck with both ends in the air (1) */
    const founder = (s: Ship, k: number) => {
      const e = ease(k)
      const tip = (0.62 - s.len * 0.06) * e
      s.aft.rotation.z = -tip
      s.fore.rotation.z = tip * 0.8
      s.fore.rotation.x = 0.26 * e
      s.aft.rotation.x = -0.16 * e
      // the broken middle goes under; the ends stay up to show where it was
      const deep = -(0.26 + s.len * 0.072) * e
      s.aft.position.set(-0.06 * e, deep, 0)
      s.fore.position.set(0.06 * e, deep, 0)
      s.foam.visible = k < 0.15
      if (k > 0.12 && !s.wreck) {
        s.wreck = true
        s.aft.material = s.fore.material = burnt
      }
    }

    const stains = () => {
      const s = known!
      const hits = new Set(s.hits)
      const down = new Set(s.sunk.flatMap((x) => x.cells))
      const held = new Set(s.held?.cells)
      for (let i = 0; i < CELLS; i++) {
        const n = side * 100 + i
        if (s.bad?.includes(i)) water.stain(n, INK.hit, 0.85)
        else if (held.has(i)) water.stain(n, INK.aim, 0.75)
        else if (down.has(i)) water.stain(n, INK.sunk, 0.8)
        else if (hits.has(i)) water.stain(n, INK.hit, 0.85)
        else if (flying?.i === i || s.pending === i) water.stain(n, INK.aim, 0.6)
        else if (s.shots.includes(i)) water.stain(n, INK.miss, 0.42)
        else water.stain(n, over === i ? INK.over : null, over === i ? 0.55 : 0)
      }
    }
    /** squares still burning: hit, and not yet part of a wreck */
    const kindle = () => {
      const down = new Set(known!.sunk.flatMap((x) => x.cells))
      fires = known!.hits.filter((i) => !down.has(i)).map((i) => fires.find((f) => f.i === i) ?? { i, p: at(i), seed: Math.random() * 9, puff: 0 })
    }
    const settle = () => {
      ships.forEach((s) => scene.remove(s.g))
      ships = []
      if (away) stage.sit(500)
      away = false
      plan = []
      flying = null
      shell.visible = sight.visible = false
      const s = known!
      const down = new Set(s.sunk.map((x) => x.id))
      for (const p of s.ships ?? []) {
        const ship = launch(p.id, cellsOf(p)!)
        if (down.has(p.id)) founder(ship, 1)
      }
      if (!s.ships) for (const x of s.sunk) founder(launch(x.id, x.cells), 1)
      const hits = new Set(s.hits)
      missed = s.shots.filter((i) => !hits.has(i)).map((i) => ({ p: at(i), born: -1e4 }))
      kindle()
      stains()
    }
    /** a fleet being placed: ships sail to where they're put, and the one in hand rides high */
    const arrange = (placed: Placed[]) => {
      const now = performance.now()
      for (const p of placed) {
        const s = ships.find((x) => x.id === p.id) ?? launch(p.id, cellsOf(p)!)
        const cells = cellsOf(p)!
        if (cells.join() !== s.cells.join()) {
          s.cells = cells
          s.sail = { p: s.g.position.clone(), turn: s.g.rotation.y, at: now, dur: calm ? 1 : 320 }
        }
      }
      stains()
    }

    const fire = (i: number) => {
      flying = { i, born: performance.now(), drop: null, then: null }
      if (!calm) onNoise('shell')
      stains()
    }
    const sink = (x: Sunk, now: number) => {
      const ship = ships.find((s) => s.id === x.id) ?? launch(x.id, x.cells)
      onNoise('sinking')
      if (calm) return founder(ship, 1)
      // it goes up from one end to the other, then breaks
      x.cells.forEach((i, k) => later(now + 60 + k * 95, (t) => {
        blast(at(i), t, 0.85)
        stage.shake(0.07)
      }))
      ship.sinking = now + 560
      if (view !== 'both' && view !== side) return // it's happening out of sight
      const c = ship.g.position
      const dir = new THREE.Vector3(c.x > cx ? -0.5 : 0.5, 0.5, 1).normalize()
      away = true
      stage.fly({ p: c.clone().addScaledVector(dir, 4.6 + ship.len * 1.6), a: c.clone().add(new THREE.Vector3(0, 0.1, -0.2)) }, 620, 40)
      later(now + 2600, () => {
        away = false
        stage.sit(850)
      })
    }
    /** the shot comes down: the sea changes only now, whenever its answer arrived */
    const land = (i: number, next: SeaState, now: number) => {
      const hit = next.hits.includes(i)
      const down = next.sunk.find((s) => s.cells.includes(i))
      flying = null
      shell.visible = sight.visible = false
      known = next
      if (!hit) {
        onNoise('splash')
        missed.push({ p: at(i), born: now + (calm ? -1e4 : 520) })
        if (!calm) splash(at(i), now)
      } else {
        onNoise('blast')
        if (!calm) {
          blast(at(i), now, 1.1)
          stage.shake(0.16)
          if (!down && view === side) stage.leanTo(at(i).x, at(i).z, 0)
        }
        if (down) sink(down, now)
      }
      kindle()
      stains()
      onLand(down ? 'sunk' : hit ? 'hit' : 'miss', i, side)
    }

    return {
      at,
      cx,
      over: (i: number | null) => {
        if (i === over) return
        over = i
        if (known) stains()
      },
      set(s: SeaState) {
        const was = known
        const same = !!was && was.key === s.key
        const more = same ? s.shots.length - was.shots.length : 0
        const shot = s.shots.at(-1)
        if (same && more === 1 && (!flying || flying.i === shot)) {
          // fired and answered in one go, or the answer to the one in the air
          if (!flying) fire(shot!)
          flying!.then = (now) => land(shot!, s, now)
        } else if (same && more === 0 && s.pending !== undefined && was.pending === undefined && !flying) {
          known = s
          fire(s.pending)
        } else if (same && more === 0 && !s.shots.length && was.ships && s.ships && s.pending === undefined) {
          known = s
          arrange(s.ships)
        } else if (!same || more !== 0 || JSON.stringify(s.ships) !== JSON.stringify(was.ships)) {
          known = s
          settle()
        }
      },
      step(now: number) {
        const t = now / 1000
        let busy = false
        const due = plan.filter((p) => p.when <= now)
        plan = plan.filter((p) => p.when > now)
        due.forEach((p) => p.run(now))
        if (plan.length) busy = true

        floatAt.forEach(([x, z], k) => {
          o.position.set(x, level(x, z, now) + 0.03, z)
          o.rotation.set(0, k, 0)
          o.scale.setScalar(1)
          o.updateMatrix()
          floats.setMatrixAt(k, o.matrix)
        })
        floats.instanceMatrix.needsUpdate = true

        for (const s of ships) {
          if (s.sail) {
            const b = berth(s.cells)
            const k = clamp((now - s.sail.at) / s.sail.dur)
            s.g.position.lerpVectors(s.sail.p, b.p, ease(k))
            s.g.rotation.y = s.sail.turn + (b.turn - s.sail.turn) * ease(k)
            if (k === 1) s.sail = null
            else busy = true
          }
          const held = known?.held?.id === s.id ? 1 : 0
          if (s.lift !== held) {
            s.lift = calm || Math.abs(held - s.lift) < 0.04 ? held : s.lift + (held - s.lift) * 0.22
            busy = true
          }
          const { x, z } = s.g.position
          s.g.position.y = level(x, z, now) * 0.6 + 0.03 + s.lift * 0.42
          s.g.scale.setScalar(1 + s.lift * 0.06)
          s.g.rotation.x = calm ? 0 : Math.sin(t * 0.8 + x * 2) * 0.03
          s.g.rotation.z = calm ? 0 : Math.sin(t * 0.63 + z * 2) * 0.014
          if (s.sinking !== null) {
            const k = clamp((now - s.sinking) / 1500)
            founder(s, k)
            if (k > 0 && k < 1 && Math.random() < 0.55) {
              const p = at(s.cells[Math.floor(Math.random() * s.cells.length)])
              spray.add({ p, v: [rnd(-0.5, 0.5), rnd(1, 2.4), rnd(-0.5, 0.5)], fall: 4.9, life: 0.7, from: rnd(0.05, 0.11), to: 0.03, a: '#ffffff', born: now })
            }
            if (k === 1) s.sinking = null
            else busy = true
          }
        }

        /* the shell: up, then down as soon as there's something to say. With both seas in view it crosses from the
           other one; otherwise it comes from behind you and goes out of sight. */
        if (flying) {
          busy = true
          const f = flying
          const p = at(f.i)
          if (f.drop === null && f.then && now >= f.born + (calm ? 0 : RISE)) f.drop = now
          const gone = f.drop !== null
          const k = gone ? clamp((now - f.drop!) / (calm ? 1 : FALL)) : clamp((now - f.born) / RISE)
          const from = view === 'both' ? new THREE.Vector3(-cx + OX * 2, 0.4, 0) : new THREE.Vector3(cx, 0.2, 9.5)
          const apex = new THREE.Vector3((p.x + from.x) / 2, view === 'both' ? 4.6 : 11, (p.z + from.z) / 2)
          const was = shell.position.clone()
          if (gone) shell.position.set(apex.x + (p.x - apex.x) * k, apex.y * (1 - k * k), apex.z + (p.z - apex.z) * k)
          else shell.position.set(from.x + (apex.x - from.x) * k, from.y + (apex.y - from.y) * (1 - (1 - k) ** 2), from.z + (apex.z - from.z) * k)
          const way = shell.position.clone().sub(was)
          if (way.lengthSq() > 1e-6) shell.quaternion.setFromUnitVectors(UP, way.normalize())
          shell.visible = !calm && (gone || k < 1)
          sight.visible = true
          sight.position.set(p.x, 0.13, p.z)
          sight.scale.setScalar(gone ? 0.46 - 0.3 * k : 0.46 + Math.sin(now / 90) * 0.03)
          if (shell.visible) smoke.add({ p: shell.position, v: [0, 0.1, 0], life: 0.38, from: 0.09, to: 0.03, a: '#fff3dc', b: '#d9cfc4', born: now })
          if (gone && k === 1) f.then!(now)
        }

        /* fires that stay */
        flames.count = fires.length * 3
        fires.forEach((f, n) => {
          const deck = ships.some((s) => s.cells.includes(f.i))
          const y = (deck ? 0.26 : 0.02) + level(f.p.x, f.p.z, now) * 0.6
          for (let j = 0; j < 3; j++) {
            const flick = calm ? 1 : 0.82 + 0.26 * Math.sin(t * (7 + j * 2.3) + f.seed + j * 2)
            o.position.set(f.p.x + [-0.13, 0.12, 0][j], y, f.p.z + [0.02, -0.05, 0.1][j])
            o.rotation.set(0, f.seed + j, calm ? 0 : Math.sin(t * 5 + f.seed + j) * 0.12)
            o.scale.set([0.6, 0.48, 0.34][j], [0.8, 0.66, 0.5][j] * flick, [0.6, 0.48, 0.34][j])
            o.updateMatrix()
            flames.setMatrixAt(n * 3 + j, o.matrix)
            flames.setColorAt(n * 3 + j, flameInk[j])
          }
          if (!calm && now > f.puff) {
            f.puff = now + 330 + fires.length * 26 + Math.random() * 160
            smoke.add({ p: f.p.clone().setY(y + 0.4), v: [0.24, 0.75, -0.2], life: 1.5, from: 0.08, to: 0.21, a: '#4d4650', b: '#8a828c', born: now })
          }
        })
        flames.instanceMatrix.needsUpdate = true
        if (flames.instanceColor) flames.instanceColor.needsUpdate = true

        buoys.count = missed.length
        missed.forEach((m, k) => {
          const e = clamp((now - m.born) / 260)
          o.position.set(m.p.x, level(m.p.x, m.p.z, now) + 0.07 + (1 - e) * 0.5, m.p.z)
          o.rotation.set(calm ? 0 : Math.sin(t * 1.3 + m.p.x) * 0.2, m.p.z, calm ? 0 : Math.cos(t * 1.1 + m.p.z) * 0.2)
          o.scale.setScalar(e)
          if (e < 1) busy = true
          o.updateMatrix()
          buoys.setMatrixAt(k, o.matrix)
        })
        buoys.instanceMatrix.needsUpdate = true
        return busy
      },
    }
  }
  const seas = [makeSea(0), makeSea(1)] as const

  function step(now: number): boolean | 'idle' {
    const t = now / 1000
    if (!calm) water.flow(t)
    for (const c of canoes) {
      const { x, z } = c.position
      const y = level(x, z, now)
      c.position.y = y + 0.06
      c.rotation.z = (level(x + 0.8, z, now) - y) * 0.5
      c.rotation.x = calm ? 0 : Math.sin(t * 0.9 + x) * 0.05
    }
    let busy = false
    for (const s of seas) if (s.step(now)) busy = true
    for (const r of ripples) {
      if (!r.busy) continue
      const k = (now - r.born) / 900
      r.m.visible = k > 0 && k < 1
      r.m.scale.setScalar(Math.max(0.01, 0.15 + r.size * (1 - (1 - clamp(k)) ** 2)))
      ;(r.m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - clamp(k))
      if (k >= 1) r.busy = false
      else busy = true
    }
    const ck = (now - columnAt) / 620
    column.visible = ck > 0 && ck < 1
    if (column.visible) {
      const up = Math.sin(Math.PI * ck ** 0.6)
      column.scale.set(0.75 + ck * 0.5, Math.max(0.01, up * 2), 0.75 + ck * 0.5)
      busy = true
    }
    if (spray.step(now)) busy = true
    if (sparks.step(now)) busy = true
    smoke.step(now)
    return busy ? true : calm ? false : 'idle'
  }

  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const spot = new THREE.Vector3()
  let entered = false
  return {
    look(at) {
      if (at === view) return
      const first = view === null
      view = at
      stage.frame(at === 'both' ? BOTH : ONE, at === 'both' ? 0 : at === 0 ? -APART : APART, first ? 0 : 900)
      wake()
    },
    set(both) {
      both.forEach((s, k) => seas[k].set(s))
      if (!entered) stage.enter([-9, 3.6, 17], [1, 1.2, -10], 2500)
      entered = true
      wake()
    },
    mark(side, i) {
      seas.forEach((s, k) => s.over(k === side ? i : null))
      wake()
    },
    pick(x, y) {
      if (!stage.point(x, y).intersectPlane(plane, spot)) return null
      const side: Side = spot.x < 0 ? 0 : 1
      const c = Math.floor(spot.x - seas[side].cx + EDGE)
      const r = Math.floor(spot.z + EDGE)
      return c < 0 || r < 0 || c >= SIZE || r >= SIZE ? null : { side, cell: r * SIZE + c }
    },
    where: (side, i) => stage.onPage(seas[side].at(i)),
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
