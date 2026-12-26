import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Seat } from '../../../lobby/rooms'
import { createStage } from '../../../match/board3d/stage'
import { isKing, ownerOf, type Step } from '../engine'
import { TABLE, buildStreet } from './street'

/*
 * The checkers board as a real one: turned wooden discs that slide, hop over each other and are carried off
 * to the taker's side; a king is two discs, the top one with a gold crown. It only draws, animates and says
 * what's under a finger; Board.tsx owns the rules and the taps.
 */

export type Landing = 'move' | 'take' | 'crown'
export interface Position {
  board: string
  last?: Step
  flipped: boolean
  /** how many each seat has taken */
  taken: [number, number]
  winner: Seat | -1 | null
}
export interface Marks {
  last?: Step
  selected: number | null
  targets: { i: number; takes: boolean }[]
  /** pieces that can move; `must`: because they have to capture */
  can: number[]
  must: boolean
  over: number | null
  focus: number | null
}
export interface CheckersScene {
  set(p: Position): void
  mark(m: Marks): void
  /** the square under a point on the page (a piece's own, if one is there), or -1 */
  pick(x: number, y: number): number
  where(i: number): { x: number; y: number }
  stats(): { drawn: number; level: number; ms: number }
  dispose(): void
}

const HALF = 4
const EDGE = 4.5
const ROW = 5.16
const SMALL = 0.82
const R = 0.4
const TALL = 0.19
const DISC = ['#ff5310', '#2450f5']
const GOLD = '#ffc531'

interface Man {
  g: THREE.Group
  body: THREE.Group
  /** the second disc, once it's a king */
  cap: THREE.Group | null
  v: string
  sq: number
  move: { from: THREE.Vector3; to: THREE.Vector3; arc: number; at: number; dur: number; size: number; crown?: boolean; land?: Landing } | null
  crowning: number | null
}

export async function createCheckersScene(host: HTMLElement, onFail: () => void, onLand: (how: Landing) => void): Promise<CheckersScene> {
  const corners: THREE.Vector3[] = []
  for (const x of [-EDGE, EDGE]) for (const z of [-EDGE, EDGE]) corners.push(new THREE.Vector3(x, 0, z))
  for (const x of [-4.4, 4.4]) corners.push(new THREE.Vector3(x, TABLE, ROW + 0.36), new THREE.Vector3(x, TABLE + 0.2, -ROW - 0.36))
  const stage = await createStage(host, onFail, { background: '#c9a77e', fog: [40, 80], exposure: 0.86, environment: 0.2, from: [0, 1, 0.42], fromWide: [0, 1, 0.72], corners }, step)
  const { calm, scene, keep, put, sheet, wake } = stage
  buildStreet(stage)

  /* ── the board: squares painted on a brick-red frame ── */
  put(new RoundedBoxGeometry(EDGE * 2, 0.42, EDGE * 2, 4, 0.08), keep(new THREE.MeshStandardMaterial({ color: '#a0321a', roughness: 0.65 })), 0, -0.216, 0)
  const top = sheet(1152)
  {
    const { g } = top
    const u = 1152 / (EDGE * 2)
    const m = (EDGE - HALF) * u
    let seed = 13
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    // a yellow line and small diamonds round the frame
    g.strokeStyle = '#f4c247'
    g.lineWidth = 5
    g.strokeRect(m - 9, m - 9, 8 * u + 18, 8 * u + 18)
    g.fillStyle = '#f4c247'
    for (let k = 0; k < 8; k++)
      for (const side of [m * 0.47, 1152 - m * 0.47])
        for (const [x, y] of [[m + (k + 0.5) * u, side], [side, m + (k + 0.5) * u]]) {
          g.beginPath()
          g.moveTo(x, y - 9)
          g.lineTo(x + 9, y)
          g.lineTo(x, y + 9)
          g.lineTo(x - 9, y)
          g.fill()
        }
    for (let i = 0; i < 64; i++) {
      const x = m + (i % 8) * u
      const y = m + (i >> 3) * u
      const dark = ((i >> 3) + i) % 2 === 1
      g.save()
      g.beginPath()
      g.rect(x, y, u, u)
      g.clip()
      g.fillStyle = dark ? '#3a2a24' : '#f3e2bd'
      g.fillRect(x, y, u, u)
      // the wood shows through the paint a little
      for (let k = 0; k < 9; k++) {
        const at = y + rnd() * u
        g.strokeStyle = dark ? `rgba(${rnd() < 0.5 ? '255,214,170' : '0,0,0'},.07)` : `rgba(150,96,40,${0.05 + rnd() * 0.08})`
        g.lineWidth = 1 + rnd() * 5
        g.beginPath()
        g.moveTo(x - 4, at)
        g.lineTo(x + u + 4, at + (rnd() - 0.5) * 12)
        g.stroke()
      }
      g.restore()
    }
  }
  put(new THREE.PlaneGeometry(EDGE * 2, EDGE * 2).rotateX(-Math.PI / 2), keep(new THREE.MeshStandardMaterial({ map: top.t, transparent: true, roughness: 0.72 })), 0, 0, 0, false)

  let flipped = false
  const place = (i: number) => {
    const d = flipped ? 63 - i : i
    return new THREE.Vector3((d % 8) - 3.5, 0, (d >> 3) - 3.5)
  }
  /** the taker's own side of the board */
  const rowPlace = (taker: Seat, n: number) => new THREE.Vector3(-3.9 + n * 0.71, TABLE, (taker === 0) === flipped ? -ROW : ROW)

  /* ── marks ── */
  const tile = keep(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2))
  const glow = (color: string, opacity: number, y: number) => {
    const m = new THREE.Mesh(tile, keep(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false })))
    m.position.y = y
    m.visible = false
    scene.add(m)
    return m
  }
  const lastA = glow(GOLD, 0.34, 0.004)
  const lastB = glow(GOLD, 0.34, 0.004)
  const chosen = glow(GOLD, 0.95, 0.006)
  const over = glow('#ffffff', 0.3, 0.007)
  const focus = new THREE.Mesh(keep(new THREE.RingGeometry(0.6, 0.7, 4, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 4)), keep(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, toneMapped: false })))
  focus.position.y = 0.012
  focus.visible = false
  scene.add(focus)
  const many = (geo: THREE.BufferGeometry, color: string, n: number, y: number) => {
    const m = keep(new THREE.InstancedMesh(keep(geo.rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false })), n))
    m.count = 0
    m.frustumCulled = false
    m.position.y = y
    scene.add(m)
    return m
  }
  const dots = many(new THREE.CircleGeometry(0.16, 28), GOLD, 32, 0.01)
  const takes = many(new THREE.RingGeometry(0.3, 0.42, 44), GOLD, 32, 0.012)
  const can = many(new THREE.RingGeometry(R - 0.02, R + 0.045, 44), GOLD, 12, 0.014)
  const must = many(new THREE.RingGeometry(R - 0.02, R + 0.095, 44), GOLD, 12, 0.014)

  /* ── the pieces ── */
  const p = new THREE.Path()
  p.moveTo(0.001, 0)
  p.lineTo(R - 0.03, 0)
  p.quadraticCurveTo(R, 0, R, 0.03)
  p.lineTo(R, TALL - 0.04)
  p.quadraticCurveTo(R, TALL, R - 0.045, TALL)
  // turned rings on top
  p.lineTo(0.31, TALL)
  p.lineTo(0.295, TALL - 0.025)
  p.lineTo(0.255, TALL - 0.025)
  p.lineTo(0.24, TALL - 0.002)
  p.quadraticCurveTo(0.12, TALL - 0.03, 0.001, TALL - 0.034)
  const disc = keep(new THREE.LatheGeometry(p.getPoints(5), 44))
  const skin = DISC.map((color) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.5, envMapIntensity: 1.1 })))
  const c = new THREE.Shape()
  for (const [x, y] of [[-0.19, -0.13], [-0.225, 0.12], [-0.1, 0.01], [0, 0.18], [0.1, 0.01], [0.225, 0.12], [0.19, -0.13]]) c.lineTo(x, y)
  const crown = keep(new THREE.ExtrudeGeometry(c, { depth: 0.025, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }).rotateX(-Math.PI / 2))
  const gold = keep(new THREE.MeshStandardMaterial({ color: '#ffcf4a', roughness: 0.25, metalness: 0.55, envMapIntensity: 3, emissive: '#7a4a00', emissiveIntensity: 0.5 }))
  const solid = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const m = new THREE.Mesh(geo, mat)
    m.castShadow = m.receiveShadow = true
    return m
  }

  let men: Man[] = []
  const add = (v: string, sq: number) => {
    const g = new THREE.Group()
    const body = new THREE.Group()
    body.add(solid(disc, skin[ownerOf(v)!]))
    g.add(body)
    g.position.copy(place(sq))
    scene.add(g)
    const m: Man = { g, body, cap: null, v, sq, move: null, crowning: null }
    if (isKing(v)) crownIt(m)
    men.push(m)
    return m
  }
  function crownIt(m: Man) {
    const cap = new THREE.Group()
    const badge = solid(crown, gold)
    badge.position.y = TALL - 0.015
    cap.add(solid(disc, skin[ownerOf(m.v)!]), badge)
    cap.position.y = TALL
    m.body.add(cap)
    m.cap = cap
  }
  const on = (sq: number) => men.find((m) => m.sq === sq)
  const send = (m: Man, to: THREE.Vector3, arc: number, dur: number, wait = 0, more: { size?: number; crown?: boolean; land?: Landing } = {}) => {
    m.move = { from: m.g.position.clone(), to, arc, at: performance.now() + (calm ? 0 : wait), dur: calm ? 1 : dur, size: 1, ...more }
  }

  function step(now: number) {
    let busy = false
    for (const m of men) {
      const a = m.move
      if (a) {
        const k = Math.min(1, Math.max(0, (now - a.at) / a.dur))
        const e = k * k * (3 - 2 * k)
        m.g.position.lerpVectors(a.from, a.to, e)
        m.g.position.y += a.arc * 4 * k * (1 - k)
        if (a.size !== 1) m.g.scale.setScalar(1 + (a.size - 1) * e)
        if (k === 1) {
          m.move = null
          if (a.land) onLand(a.land)
          if (a.crown) {
            crownIt(m)
            m.crowning = now
          }
        } else busy = true
      }
      if (m.crowning !== null && m.cap) {
        const k = Math.min(1, (now - m.crowning) / (calm ? 1 : 420))
        m.cap.position.y = TALL + 1.5 * (1 - k * k)
        if (k === 1) {
          m.crowning = null
          onLand('crown')
        } else busy = true
      }
    }
    return busy
  }

  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const spot = new THREE.Vector3()
  const box = new THREE.Box3()
  let known: Position | null = null

  /** the board now is the board before with one step played on it */
  const isNext = (a: Position, b: Position) =>
    !!b.last && a.flipped === b.flipped && a.board !== b.board && a.board[b.last.from] !== '.' && b.board[b.last.to] !== '.' &&
    [...b.board].every((v, i) => v === a.board[i] || i === b.last!.from || i === b.last!.to || i === b.last!.captured)

  return {
    set(p) {
      const was = known
      const next = was && isNext(was, p) ? p.last! : null
      const mover = next && on(next.from)
      if (next && mover) {
        const far = Math.abs((next.from >> 3) - (next.to >> 3))
        const jump = next.captured !== undefined
        const dur = jump ? 330 + far * 28 : 210 + far * 34
        if (jump) {
          const gone = on(next.captured!)
          if (gone) {
            const taker = ownerOf(mover.v)!
            const n = men.filter((m) => m.sq === -1 && ownerOf(m.v) !== taker).length
            gone.sq = -1
            // it goes once it's been jumped
            send(gone, rowPlace(taker, n), 1.7, 520, dur * 0.7, { size: SMALL })
          }
        }
        mover.sq = next.to
        const crowned = isKing(p.board[next.to]) && !isKing(mover.v)
        mover.v = p.board[next.to]
        send(mover, place(next.to), jump ? 0.75 : 0.1, dur, 0, { crown: crowned, land: jump ? 'take' : 'move' })
      } else if (!was || was.board !== p.board || was.flipped !== p.flipped) {
        men.forEach((m) => scene.remove(m.g))
        men = []
        flipped = p.flipped
        ;[...p.board].forEach((v, i) => v !== '.' && add(v, i))
        p.taken.forEach((n, taker) => {
          for (let k = 0; k < n; k++) {
            const m = add(String(1 - taker), 0)
            m.sq = -1
            m.g.position.copy(rowPlace(taker as Seat, k))
            m.g.scale.setScalar(SMALL)
          }
        })
      }
      // the winner's pieces jump for joy, one after another
      if (p.winner !== null && p.winner !== -1 && was && was.winner === null)
        men.filter((m) => m.sq >= 0 && ownerOf(m.v) === p.winner && !m.move).forEach((m, k) => send(m, m.g.position.clone(), 0.6, 380, 650 + k * 70))
      if (!was) stage.enter([9, 4.5, 15], [0, 0.4, -4], 2300)
      known = p
      wake()
    },
    mark(m) {
      const at = (o: THREE.Object3D, i: number | null | undefined) => {
        o.visible = i !== null && i !== undefined
        if (!o.visible) return
        const { x, z } = place(i!)
        o.position.x = x
        o.position.z = z
      }
      at(lastA, m.last?.from)
      at(lastB, m.last?.to)
      at(chosen, m.selected)
      at(over, m.over)
      at(focus, m.focus)
      const mat = new THREE.Matrix4()
      const lay = (mesh: THREE.InstancedMesh, list: number[]) => {
        mesh.count = list.length
        list.forEach((i, k) => {
          const { x, z } = place(i)
          mesh.setMatrixAt(k, mat.makeTranslation(x, 0, z))
        })
        mesh.instanceMatrix.needsUpdate = true
      }
      lay(dots, m.targets.filter((t) => !t.takes).map((t) => t.i))
      lay(takes, m.targets.filter((t) => t.takes).map((t) => t.i))
      const free = m.can.filter((i) => i !== m.selected)
      lay(can, m.must ? [] : free)
      lay(must, m.must ? free : [])
      wake()
    },
    pick(x, y) {
      const ray = stage.point(x, y)
      let best = -1
      let near = Infinity
      for (const m of men) {
        if (m.sq < 0) continue
        const { x: px, z: pz } = place(m.sq)
        box.min.set(px - 0.36, 0, pz - 0.36)
        box.max.set(px + 0.36, m.cap ? TALL * 2 : TALL, pz + 0.36)
        if (!ray.intersectBox(box, spot)) continue
        const d = spot.distanceTo(ray.origin)
        if (d < near) (near = d), (best = m.sq)
      }
      if (best >= 0) return best
      if (!ray.intersectPlane(ground, spot)) return -1
      const col = Math.floor(spot.x + HALF)
      const row = Math.floor(spot.z + HALF)
      if (col < 0 || col > 7 || row < 0 || row > 7) return -1
      const d = row * 8 + col
      return flipped ? 63 - d : d
    },
    where: (i) => stage.onPage(place(i)),
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
