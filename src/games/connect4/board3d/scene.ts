import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Seat } from '../../../lobby/rooms'
import { createStage } from '../../../match/board3d/stage'
import { COLS, ROWS } from '../engine'
import { BOWL, buildShop } from './shop'

/*
 * Connect Four as the real toy: a wooden frame standing on a shop counter, discs that drop behind it and
 * rattle to a stop, and a bar along the bottom that slides out between games so they all pour onto the
 * counter. It only draws, animates and says which column is under a finger; Board.tsx owns the rules.
 */

export type Noise = 'disc0' | 'disc1' | 'disc2' | 'spill' | 'bar' | 'light'
export interface Position {
  /** which game this is: a new, empty one empties the frame */
  key: string
  board: string
  last: number
  /** whose disc waits above the frame; null once the game's over */
  turn: Seat | null
  /** the winning four, in order; an empty list for a draw */
  line?: number[]
}
export interface FrameScene {
  set(p: Position): void
  /** the column being aimed at, and the hole a disc would end up in */
  aim(col: number | null, cell: number | null): void
  /** the column under a point on the page, or -1 when it's away from the frame */
  pick(x: number, y: number): number
  where(col: number): { x: number; y: number }
  stats(): { drawn: number; level: number; ms: number }
  dispose(): void
}

const R = 0.45
const THICK = 0.25
/** the open space under the frame, tall enough for a disc to roll out of */
const GAP = 1
const FLOOR = GAP + 0.14
const TOP = FLOOR + ROWS + 0.12
const HAND = TOP + 0.56
const G = 34
const SKIN = ['#ff5310', '#2450f5']
const GOLD = '#ffc531'

const colX = (c: number) => c - (COLS - 1) / 2
const rowY = (r: number) => FLOOR + 0.02 + R + (ROWS - 1 - r)
const ease = (k: number) => k * k * (3 - 2 * k)
const clamp = (k: number) => Math.min(1, Math.max(0, k))

interface Chip {
  m: THREE.Mesh
  seat: Seat
  cell: number
  /** going across to its column before it drops */
  slide: { from: THREE.Vector3; at: number; dur: number } | null
  /** falling: how fast, where it stops, how hard it has hit so far */
  fall: { v: number; to: number; at: number; hits: number; from: number } | null
  /** being thrown somewhere: out onto the counter, then to its owner's bowl */
  toss: { from: THREE.Vector3; to: THREE.Vector3; arc: number; at: number; dur: number; q0: THREE.Quaternion; q1: THREE.Quaternion; then?: () => void } | null
  spill: THREE.Vector3 | null
}

export async function createFrameScene(host: HTMLElement, onFail: () => void, onLand: (cell: number) => void, onNoise: (n: Noise) => void): Promise<FrameScene> {
  const corners = [-4.02, 4.02].flatMap((x) => [new THREE.Vector3(x, 0, 1.1), new THREE.Vector3(x, 0, -1.1), new THREE.Vector3(x, HAND + R, 0.3)])
  const stage = await createStage(host, onFail, { background: '#7a4a28', fog: [30, 70], exposure: 0.9, environment: 0.25, from: [0.05, 0.15, 1], fromWide: [0.07, 0.17, 1], corners, upright: true }, step)
  const { calm, scene, keep, put, sheet, wake } = stage
  buildShop(stage)

  /* ── the frame ── */
  const cream = sheet(1024)
  {
    const { g, t } = cream
    g.fillStyle = '#f4e4c4'
    g.fillRect(0, 0, 1024, 1024)
    let seed = 23
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let k = 0; k < 240; k++) {
      const y = rnd() * 1024
      g.strokeStyle = rnd() < 0.5 ? `rgba(160,110,50,${0.03 + rnd() * 0.08})` : `rgba(255,255,245,${0.05 + rnd() * 0.16})`
      g.lineWidth = 0.8 + rnd() * 3
      g.beginPath()
      g.moveTo(-5, y)
      g.bezierCurveTo(340, y + (rnd() - 0.5) * 18, 680, y + (rnd() - 0.5) * 18, 1030, y)
      g.stroke()
    }
    // the panel's shape carries its own size as texture coordinates
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(1 / 8, 1 / 8)
  }
  const face = new THREE.Shape()
  const W = COLS / 2 + 0.12
  face.moveTo(-W, GAP + 0.02)
  face.lineTo(W, GAP + 0.02)
  face.lineTo(W, TOP)
  face.lineTo(-W, TOP)
  for (let c = 0; c < COLS; c++)
    for (let r = 0; r < ROWS; r++) {
      const h = new THREE.Path()
      h.absarc(colX(c), rowY(r), 0.4, 0, Math.PI * 2, true)
      face.holes.push(h)
    }
  const wood = keep(new THREE.MeshStandardMaterial({ map: cream.t, roughness: 0.55 }))
  put(new THREE.ExtrudeGeometry(face, { depth: 0.1, curveSegments: 28, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 2 }), wood, 0, 0, 0.19)
  // the back is plain and dark, so an empty hole reads as empty
  put(new RoundedBoxGeometry(W * 2, TOP - GAP - 0.02, 0.12, 2, 0.03), keep(new THREE.MeshStandardMaterial({ color: '#4d3226', roughness: 0.9 })), 0, (TOP + GAP) / 2, -0.25)
  const teal = keep(new THREE.MeshStandardMaterial({ color: '#1f7a6c', roughness: 0.5 }))
  const red = keep(new THREE.MeshStandardMaterial({ color: '#c8371f', roughness: 0.45 }))
  for (const s of [-1, 1]) {
    put(new RoundedBoxGeometry(0.3, TOP + 0.1, 0.74, 3, 0.07), teal, s * (W + 0.14), (TOP + 0.1) / 2, 0.02)
    put(new RoundedBoxGeometry(0.42, 0.34, 2.4, 3, 0.1), teal, s * (W + 0.14), 0.17, 0)
    put(new THREE.SphereGeometry(0.17, 20, 14), red, s * (W + 0.14), TOP + 0.2, 0.02)
  }
  /** what holds the discs in: out it slides, and down they come */
  const bar = new THREE.Group()
  const rod = new THREE.Mesh(keep(new RoundedBoxGeometry(W * 2 + 0.5, 0.13, 0.3, 2, 0.04)), red)
  const knob = new THREE.Mesh(keep(new THREE.SphereGeometry(0.17, 20, 14)), red)
  knob.position.x = W + 0.42
  rod.castShadow = knob.castShadow = true
  bar.add(rod, knob)
  bar.position.set(0, FLOOR - 0.07, 0.02)
  scene.add(bar)

  /* ── the discs ── */
  const p = new THREE.Path()
  p.moveTo(0.001, THICK / 2 - 0.03)
  p.lineTo(0.2, THICK / 2 - 0.03)
  p.lineTo(0.225, THICK / 2 - 0.004)
  p.lineTo(0.26, THICK / 2 - 0.004)
  p.lineTo(0.285, THICK / 2 - 0.03)
  p.lineTo(0.325, THICK / 2 - 0.03)
  p.lineTo(0.35, THICK / 2)
  p.lineTo(R - 0.04, THICK / 2)
  p.quadraticCurveTo(R, THICK / 2, R, THICK / 2 - 0.04)
  const half = p.getPoints(4)
  const outline = [...half, ...half.map((v) => new THREE.Vector2(v.x, -v.y)).reverse()].reverse()
  // turned to face you, as they stand in the frame
  const disc = keep(new THREE.LatheGeometry(outline, 44).rotateX(Math.PI / 2))
  const plain = SKIN.map((color) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.36, envMapIntensity: 1.3 })))
  const faded = SKIN.map((color) => keep(new THREE.MeshStandardMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(color === SKIN[1] ? '#4a5570' : '#6b4a3a'), 0.62), roughness: 0.8 })))
  const lit = SKIN.map((color) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.3, emissive: color, emissiveIntensity: 0.35 })))
  const make = (seat: Seat) => {
    const m = new THREE.Mesh(disc, plain[seat])
    m.castShadow = m.receiveShadow = true
    scene.add(m)
    return m
  }
  const FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0))
  const UPRIGHT = new THREE.Quaternion()

  // some always lie in the bowls
  for (const seat of [0, 1] as Seat[])
    for (let k = 0; k < 9; k++) {
      const m = make(seat)
      const a = k * 2.4
      m.position.set(BOWL.x * (seat ? 1 : -1) + Math.cos(a) * (k ? 0.55 : 0), 0.3 + k * 0.055, BOWL.z + Math.sin(a) * (k ? 0.55 : 0))
      m.rotation.set(-Math.PI / 2 + Math.sin(k * 5) * 0.4, 0, k)
    }

  /* ── marks: where it would land, the last one played, the winning four ── */
  const mark = (inner: number, outer: number, color: string, opacity: number, z: number) => {
    const m = new THREE.Mesh(keep(new THREE.RingGeometry(inner, outer, 44)), keep(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, fog: false })))
    m.position.z = z
    m.visible = false
    scene.add(m)
    return m
  }
  const FRONT = 0.325
  const landing = mark(0.27, 0.37, SKIN[0], 0.95, 0.17)
  const newest = mark(0.001, 0.1, '#fff6e2', 0.95, THICK / 2 + 0.004)
  const halos = [0, 1, 2, 3].map(() => mark(0.4, 0.5, GOLD, 1, FRONT))
  const at = (m: THREE.Mesh, cell: number) => {
    m.position.x = colX(cell % COLS)
    m.position.y = rowY(Math.floor(cell / COLS))
  }

  /* ── the disc in hand ── */
  const hand = make(0)
  hand.visible = false
  let aimed: number | null = null
  let handAt = 0
  /** it isn't there until the last one is well on its way */
  let handFrom = 0

  let known: Position | null = null
  let chips: Chip[] = []
  let shut = { from: 0, back: 0 }
  let plan: { when: number; run: () => void }[] = []
  let away = false
  let last = 0
  const later = (ms: number, run: () => void) => plan.push({ when: performance.now() + ms, run })

  const put1 = (seat: Seat, cell: number) => {
    const m = make(seat)
    m.position.set(colX(cell % COLS), rowY(Math.floor(cell / COLS)), 0)
    const c: Chip = { m, seat, cell, slide: null, fall: null, toss: null, spill: null }
    chips.push(c)
    return c
  }
  const settle = (p: Position) => {
    chips.forEach((c) => scene.remove(c.m))
    chips = []
    plan = []
    shut = { from: 0, back: 0 }
    ;[...p.board].forEach((v, i) => v !== '.' && put1(Number(v) as Seat, i))
    if (away) stage.sit(500)
    away = false
    landed(p, true)
  }
  /** the newest disc is home: mark it, or show how the game ended */
  function landed(p: Position, quiet = false) {
    newest.visible = p.last >= 0 && !p.line
    if (p.last >= 0) at(newest, p.last)
    halos.forEach((h) => (h.visible = false))
    if (!p.line) return
    const line = p.line
    const fade = () => chips.forEach((c) => !line.includes(c.cell) && (c.m.material = faded[c.seat]))
    if (quiet || calm || !line.length) {
      fade()
      line.forEach((cell, k) => (at(halos[k], cell), (halos[k].visible = true), light(cell)))
      if (!line.length && !quiet) stage.shake(0.08)
      return
    }
    later(160, () => {
      fade()
      const mid = line.reduce((v, c) => v.add(new THREE.Vector3(colX(c % COLS), rowY(Math.floor(c / COLS)), 0)), new THREE.Vector3()).divideScalar(line.length)
      const seen = stage.seat()
      const to = mid.clone().lerp(seen.a, 0.45)
      const side = mid.x > 0 ? -1 : 1
      away = true
      stage.fly({ p: seen.p.clone().sub(seen.a).multiplyScalar(0.76).add(to).add(new THREE.Vector3(side * 2.6, 0.4, 0)), a: to }, 1500)
    })
    line.forEach((cell, k) => later(260 + k * 170, () => {
      at(halos[k], cell)
      halos[k].visible = true
      halos[k].userData.born = performance.now()
      light(cell)
      onNoise('light')
    }))
  }
  const light = (cell: number) => {
    const c = chips.find((x) => x.cell === cell)
    if (c) c.m.material = lit[c.seat]
  }

  const drop = (seat: Seat, cell: number) => {
    const now = performance.now()
    const c = put1(seat, cell)
    const x = colX(cell % COLS)
    const to = c.m.position.y
    if (calm) return land(c)
    const from = new THREE.Vector3(hand.visible && known?.turn === seat ? hand.position.x : aimed === null ? 0 : colX(aimed), HAND, 0)
    // nothing drops through an open bottom
    const start = Math.max(now, shut.back)
    const dur = 40 + Math.abs(from.x - x) * 55
    c.m.position.copy(from)
    c.slide = { from, at: start, dur }
    c.fall = { v: 0, to, at: start + dur, hits: 0, from: HAND }
    handFrom = start + dur + 260
  }
  const land = (c: Chip) => {
    const row = Math.floor(c.cell / COLS)
    onNoise(row > 3 ? 'disc0' : row > 1 ? 'disc1' : 'disc2')
    if (!calm) stage.shake(0.012 + row * 0.006)
    if (known && c.cell === known.last) {
      landed(known)
      onLand(c.cell)
    }
  }

  /** the bar slides out and the discs pour onto the counter, then go back to their owners */
  const pour = () => {
    const now = performance.now()
    plan = []
    newest.visible = false
    halos.forEach((h) => (h.visible = false))
    if (away) stage.sit(700)
    away = false
    if (calm) {
      chips.forEach((c) => scene.remove(c.m))
      chips = []
      return
    }
    onNoise('bar')
    const out = chips
    // where each comes to rest: anywhere in front, on top of whatever's already there
    const laid: THREE.Vector3[] = []
    let final = 0
    for (const c of [...out].sort((a, b) => b.cell - a.cell)) {
      c.m.material = plain[c.seat]
      c.slide = null
      const row = Math.floor(c.cell / COLS)
      const x = c.m.position.x
      const spot = new THREE.Vector3(Math.max(-4.4, Math.min(4.4, x + (Math.random() - 0.5) * 2.6)), THICK / 2, 1.5 + Math.random() * 3.1)
      for (const l of laid) if (Math.hypot(l.x - spot.x, l.z - spot.z) < R * 1.75) spot.y = Math.max(spot.y, l.y + THICK)
      laid.push(spot)
      c.spill = spot
      const start = now + 190 + (ROWS - 1 - row) * 38 + Math.random() * 60
      c.fall = { v: 0, to: R, at: start, hits: 0, from: c.m.position.y }
      final = Math.max(final, start + Math.sqrt((2 * (c.m.position.y - R)) / G) * 1000)
    }
    shut = { from: now, back: final + 200 }
    handFrom = shut.back
    out.forEach((c, k) => later(final - now + 620 + (k % 9) * 34 + Math.random() * 60, () => {
      const home = new THREE.Vector3(BOWL.x * (c.seat ? 1 : -1) + (Math.random() - 0.5) * 0.9, 0.75, BOWL.z + (Math.random() - 0.5) * 0.9)
      c.toss = { from: c.m.position.clone(), to: home, arc: 1.5, at: performance.now(), dur: 460, q0: c.m.quaternion.clone(), q1: FLAT, then: () => (scene.remove(c.m), (chips = chips.filter((x) => x !== c))) }
    }))
  }

  function step(now: number) {
    let busy = false
    const dt = last ? Math.min(0.034, (now - last) / 1000) : 0.016
    const due = plan.filter((x) => x.when <= now)
    plan = plan.filter((x) => x.when > now)
    due.forEach((x) => x.run())
    if (plan.length) busy = true

    if (shut.back) {
      const out = ease(clamp((now - shut.from) / 200)) - ease(clamp((now - shut.back + 170) / 170))
      bar.position.x = out * 8.4
      if (now > shut.back) shut = { from: 0, back: 0 }
      else busy = true
    } else bar.position.x = 0

    for (const c of [...chips]) {
      const m = c.m
      if (c.slide) {
        const k = clamp((now - c.slide.at) / c.slide.dur)
        m.position.x = c.slide.from.x + (colX(c.cell % COLS) - c.slide.from.x) * ease(k)
        if (k === 1) c.slide = null
        busy = true
      }
      if (c.fall && now >= c.fall.at) {
        const f = c.fall
        f.v -= G * dt
        m.position.y += f.v * dt
        if (m.position.y <= f.to) {
          m.position.y = f.to
          f.hits++
          if (c.spill) {
            const to = c.spill
            c.fall = null
            if (Math.random() < 0.4) onNoise('spill')
            const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.random() * 6)
            c.toss = { from: m.position.clone(), to, arc: 0.35 + Math.random() * 0.7, at: now, dur: 330 + to.z * 60, q0: m.quaternion.clone(), q1: FLAT.clone().multiply(turn), then: () => Math.random() < 0.35 && onNoise('spill') }
          } else {
            if (f.hits === 1) land(c)
            f.v = -f.v * 0.27
            if (f.v < 1.1) c.fall = null
          }
        }
        // a disc rattles between the two boards on its way down
        if (c.fall && !c.spill) m.rotation.set(0, Math.sin(now * 0.03) * 0.05, 0)
        else if (!c.spill) m.quaternion.copy(UPRIGHT)
        if (c.cell === known?.last && !c.spill) newest.position.y = m.position.y
      }
      if (c.fall) busy = true
      if (c.toss) {
        const s = c.toss
        const k = clamp((now - s.at) / s.dur)
        m.position.lerpVectors(s.from, s.to, k)
        m.position.y = s.from.y + (s.to.y - s.from.y) * k * k + s.arc * 4 * k * (1 - k)
        m.quaternion.slerpQuaternions(s.q0, s.q1, ease(k))
        if (k === 1) {
          c.toss = null
          s.then?.()
        } else busy = true
      }
    }

    const holds = known && known.turn !== null
    if (holds && now >= handFrom) {
      const seat = known!.turn!
      if (!hand.visible) {
        hand.visible = true
        hand.position.set(aimed === null ? 0 : colX(aimed), HAND, 0)
        handAt = now
      }
      hand.material = plain[seat]
      const x = aimed === null ? hand.position.x : colX(aimed)
      const gap = x - hand.position.x
      hand.position.x = calm || Math.abs(gap) < 0.01 ? x : hand.position.x + gap * (1 - Math.exp(-dt * 22))
      const k = calm ? 1 : clamp((now - handAt) / 180)
      hand.scale.setScalar(0.4 + 0.6 * ease(k))
      if (k < 1 || hand.position.x !== x) busy = true
    } else {
      hand.visible = false
      if (holds) busy = true
    }
    for (const h of halos) {
      if (!h.visible) continue
      const k = clamp((now - (h.userData.born ?? 0)) / 260)
      h.scale.setScalar(1 + (1 - k) * 0.3)
      if (k < 1) busy = true
    }
    last = busy ? now : 0
    return busy
  }

  const front = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.2)
  const spot = new THREE.Vector3()
  return {
    set(p) {
      const was = known
      if (was && was.key === p.key && was.board === p.board && was.turn === p.turn) return
      const fresh = was && was.key === p.key ? [...p.board].flatMap((v, i) => (v === was.board[i] ? [] : [i])) : []
      if (was && fresh.length === 1 && was.board[fresh[0]] === '.') {
        const seat = Number(p.board[fresh[0]]) as Seat
        hand.visible = hand.visible && was.turn === seat
        const before = known
        known = { ...p, turn: before!.turn }
        drop(seat, fresh[0])
        known = p
        hand.visible = false
        hand.scale.setScalar(1)
      } else if (was && was.key !== p.key && !p.board.match(/[01]/) && chips.length) {
        known = p
        pour()
      } else {
        known = p
        settle(p)
      }
      if (!was) stage.enter([8.5, 6.4, 25], [0.8, 4.4, -2], 2100)
      wake()
    },
    aim(col, cell) {
      aimed = col
      landing.visible = cell !== null
      if (cell !== null) {
        at(landing, cell)
        if (known?.turn !== null && known) (landing.material as THREE.MeshBasicMaterial).color.set(SKIN[known.turn])
      }
      wake()
    },
    pick(x, y) {
      if (!stage.point(x, y).intersectPlane(front, spot)) return -1
      if (Math.abs(spot.x) > COLS / 2 + 0.7 || spot.y < -1.2 || spot.y > HAND + 1.1) return -1
      return Math.min(COLS - 1, Math.max(0, Math.floor(spot.x + COLS / 2)))
    },
    where: (col) => stage.onPage(new THREE.Vector3(colX(col), rowY(3), 0.2)),
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
