import * as THREE from 'three'
import type { Seat } from '../../../lobby/rooms'
import { lumps } from '../../../match/board3d/lumps'
import { createStage } from '../../../match/board3d/stage'
import { N } from '../engine'
import { BAIZE, SIDE, buildHall } from './hall'

/*
 * Every disc is orange on one face and blue on the other, and really turns over: up into the air and round, in a
 * wave away from the one just played. When the board's done the discs are counted the way people count them:
 * each side's slide together from its own end, and whoever's fill more of the board has won.
 * It draws, animates and says which square a finger is on; the page owns the rules.
 */

export interface Drawn {
  board: string
  last: number
  /** null while it's still being played */
  winner: Seat | -1 | null
}
export interface Aim {
  cell: number
  seat: Seat
  /** the discs it would turn */
  turns: number[]
  pressed: boolean
}
export type Landing = 'place' | 'turn' | 'count'
/** how many of each side's have been counted, and whether that's all of them */
export type Counted = (n: [number, number], all: boolean) => void
export type OthelloScene = Awaited<ReturnType<typeof createOthelloScene>>

const THICK = 0.2
const DROP = 190
const TURN = 400
/** between one ring of the wave and the next */
const GAP = 95
/** the count: how long the last turn is looked at first, then disc after disc */
const PAUSE = 650
const EACH = 13
const SLIDE = 430
const clamp = (k: number) => Math.min(1, Math.max(0, k))
const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2)

export async function createOthelloScene(host: HTMLElement, onFail: () => void, heard: (what: Landing) => void, counted: Counted) {
  const corners = [-1, 1].flatMap((s) => [new THREE.Vector3(s * 4.5, 0.2, 4.5), new THREE.Vector3(s * 4.5, 0.2, -4.5)])
  const stage = await createStage(host, onFail, { background: '#5c2a2c', fog: [26, 60], exposure: 0.95, environment: 0.4, from: [0, 1, 0.42], fromWide: [0, 1, 0.72], corners }, step)
  const { calm, scene, keep, wake } = stage
  buildHall(stage)

  /* one disc, both colours; which way up it lies says whose it is */
  const l = lumps()
  const half = (up: 1 | -1, c: string, light: string) => {
    const R = 0.415
    const edge = [[0, THICK], [R - 0.05, THICK], [R - 0.012, THICK - 0.02], [R, THICK - 0.055], [R, 0]].map(([x, y]) => new THREE.Vector2(x, y * 0.5 * up))
    l.add(new THREE.LatheGeometry(up === 1 ? edge.reverse() : edge, 36), c, 0, 0, 0)
    l.add(new THREE.TorusGeometry(0.27, 0.016, 3, 28).rotateX(Math.PI / 2), light, 0, (up * THICK) / 2, 0)
  }
  half(1, SIDE[0].hue, SIDE[0].light)
  half(-1, SIDE[1].hue, SIDE[1].light)
  const one = l.mesh(stage, { flat: false })
  Object.assign(one.material, { roughness: 0.62, side: THREE.FrontSide, envMapIntensity: 0.6 })
  const all = keep(new THREE.InstancedMesh(one.geometry, one.material, N * N))
  all.castShadow = all.receiveShadow = true
  all.frustumCulled = false
  scene.add(all)

  const flat = (geo: THREE.BufferGeometry, color: string, opacity: number) => {
    const m = new THREE.Mesh(keep(geo.rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })))
    m.visible = false
    scene.add(m)
    return m
  }
  /** the square just played, and the one a finger's on */
  const mark = flat(new THREE.PlaneGeometry(0.95, 0.95), '#ffe14a', 0.75)
  const under = flat(new THREE.PlaneGeometry(0.95, 0.95), '#fffaf0', 0.5)
  /** where you can play: a place the shape of a disc, in your colour */
  const rings = keep(new THREE.InstancedMesh(keep(new THREE.RingGeometry(0.2, 0.31, 32).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthWrite: false })), N * N))
  rings.frustumCulled = false
  scene.add(rings)
  const ghost = new THREE.Mesh(one.geometry, one.material)
  ghost.castShadow = true
  ghost.visible = false
  scene.add(ghost)

  const cells = Array.from({ length: N * N }, (_, i) => ({ x: (i % N) - 3.5, z: Math.floor(i / N) - 3.5, by: '.', at: 0, fresh: false, ax: 1, az: 0, was: null as null | { at: number; fresh: boolean; ax: number; az: number }, said: true, tilt: 0, to: 0, toZ: 0, goes: 0, home: true }))
  let cur: Drawn | null = null
  let aim: Aim | null = null
  let counting = 0
  /** how many have slid into place, and whether the page has been told it's finished */
  let told = -1

  const o = new THREE.Object3D()
  const axis = new THREE.Vector3()
  const put = (m: THREE.InstancedMesh, i: number) => {
    o.updateMatrix()
    m.setMatrixAt(i, o.matrix)
  }
  const lying = BAIZE + THICK / 2 + 0.01
  let before = 0

  function step(now: number) {
    let busy = false
    const dt = Math.min(60, now - before)
    before = now
    const n: [number, number] = [0, 0]
    let sliding = false
    cells.forEach((c, i) => {
      o.quaternion.identity()
      if (c.by === '.') {
        o.scale.setScalar(0)
        return put(all, i)
      }
      o.scale.setScalar(1)
      // the turn before may not be over yet: it's seen through, then this one
      const old = now < c.at ? c.was : null
      const { at, fresh, ax, az } = old ?? c
      const t = now - at
      const k = clamp(t / (fresh ? DROP : TURN))
      if (k < 1 || old) busy = true
      let [x, y, z] = [c.x, lying, c.z]
      let turned = (c.by === '1') !== !!old ? Math.PI : 0
      if (fresh) {
        if (t < 0) o.scale.setScalar(0)
        y += (1 - k * k) * 1.5
      } else {
        turned -= (1 - ease(k)) * Math.PI
        y += Math.sin(Math.PI * k) * 0.95
      }
      if (k === 1 && !old && !c.said) {
        c.said = true
        heard(c.fresh ? 'place' : 'turn')
      }
      // the ones a move would turn lift a lip while it's being aimed
      const want = aim?.pressed && aim.turns.includes(i) ? 1 : 0
      if (c.tilt !== want) {
        c.tilt = calm ? want : want > c.tilt ? Math.min(want, c.tilt + dt / 110) : Math.max(want, c.tilt - dt / 110)
        if (c.tilt !== want) busy = true
      }
      turned += c.tilt * 0.62
      y += c.tilt * 0.32
      if (counting) {
        const g = clamp((now - counting - PAUSE - c.goes * EACH) / SLIDE)
        if (g < 1) busy = sliding = true
        else n[Number(c.by)]++
        const e = ease(g)
        x += (c.to - c.x) * e
        z += (c.toZ - c.z) * e
        y += Math.sin(Math.PI * g) * 0.5
      }
      o.position.set(x, y, z)
      o.quaternion.setFromAxisAngle(axis.set(ax, 0, az), turned)
      put(all, i)
    })
    all.instanceMatrix.needsUpdate = true
    const sum = n[0] + n[1]
    if (counting && sum !== told) {
      if (sum && sliding && Math.floor(sum / 4) !== Math.floor(told / 4)) heard('count')
      told = sum
      if (sum) counted(n, !sliding)
    }
    return busy
  }

  return {
    set(d: Drawn) {
      const now = performance.now()
      const prev = cur
      cur = d
      const news = cells.map((c, i) => (c.by !== d.board[i] ? i : -1)).filter((i) => i >= 0)
      const live = !!prev && !calm && d.last >= 0 && prev.board !== d.board && cells[d.last].by === '.' && news.every((i) => i === d.last || cells[i].by !== '.')
      let done = now
      for (const i of news) {
        const c = cells[i]
        const p = cells[d.last]
        const dist = p ? Math.max(Math.abs(c.x - p.x), Math.abs(c.z - p.z)) : 0
        // a disc still turning from the move before finishes that first
        const free = c.by === '.' ? now : c.at + (c.fresh ? DROP : TURN)
        c.was = live && free > now ? { at: c.at, fresh: c.fresh, ax: c.ax, az: c.az } : null
        c.fresh = c.by === '.'
        c.by = d.board[i]
        c.said = !live
        c.at = live ? (c.fresh ? now : Math.max(free, now + DROP + (dist - 1) * GAP)) : -1e6
        c.tilt = 0
        if (live && dist) {
          // it tips over the way the wave is going
          const [dx, dz] = [Math.sign(c.x - p.x), Math.sign(c.z - p.z)]
          const n = Math.hypot(dx, dz)
          c.ax = dz / n
          c.az = -dx / n
        }
        done = Math.max(done, c.at + TURN)
      }
      if (d.winner === null) counting = 0
      else if (!counting) {
        counting = live ? done : -1e6
        told = -1
        // orange from the near end, blue from the far one, each keeping to the order they lay in
        for (const s of ['0', '1']) {
          const mine = cells.filter((c) => c.by === s).sort((a, b) => (s === '0' ? b.z - a.z || a.x - b.x : a.z - b.z || a.x - b.x))
          mine.forEach((c, k) => {
            c.to = (k % N) - 3.5
            c.toZ = (s === '0' ? 1 : -1) * (3.5 - Math.floor(k / N))
            c.goes = k * 2 + Number(s)
          })
        }
      }
      const m = cells[d.last]
      mark.visible = !!m && !counting
      if (m) mark.position.set(m.x, BAIZE + 0.012, m.z)
      wake()
    },
    /** the squares you can play, and what a finger is on */
    show(can: number[], seat: Seat, a: Aim | null) {
      aim = a
      const mat = rings.material as THREE.MeshBasicMaterial
      mat.color.set(SIDE[seat].light)
      o.quaternion.identity()
      cells.forEach((c, i) => {
        o.position.set(c.x, BAIZE + 0.014, c.z)
        o.scale.setScalar(can.includes(i) && !(a?.pressed && a.cell === i) ? 1 : 0)
        put(rings, i)
      })
      rings.instanceMatrix.needsUpdate = true
      under.visible = !!a
      ghost.visible = !!a?.pressed
      if (a) {
        const c = cells[a.cell]
        under.position.set(c.x, BAIZE + 0.013, c.z)
        ghost.position.set(c.x, lying + 0.42, c.z)
        ghost.rotation.set(a.seat ? Math.PI : 0, 0, 0)
      }
      wake()
    },
    /** where a finger falls, in squares from the top left corner of the board */
    at(x: number, y: number) {
      const r = stage.point(x, y)
      if (r.direction.y > -0.01) return null
      const k = (BAIZE + 0.05 - r.origin.y) / r.direction.y
      return { x: r.origin.x + r.direction.x * k + 4, y: r.origin.z + r.direction.z * k + 4 }
    },
    where: (i: number) => stage.onPage(new THREE.Vector3(cells[i].x, BAIZE + 0.05, cells[i].z)),
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
