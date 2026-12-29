import * as THREE from 'three'
import type { Seat } from '../../../lobby/rooms'
import { scraps } from '../../../match/board3d/lumps'
import { createStage } from '../../../match/board3d/stage'
import { lineCount, segment } from '../engine'
import { PAGE, PAPER, buildDesk } from './desk'
import { STRIP, crayon, house, strip } from './paper'

/*
 * Lines are strips of paper that run from dot to dot and stand up; a closed box is coloured in and a house folds
 * up out of it. Every strip and house keeps its own times, so a quick run of boxes never cuts one short.
 * It draws, animates and says where a finger is; the page owns the rules.
 */

export interface Drawn {
  lines: string
  boxes: string
  last: number
  /** null while it's still being played */
  winner: Seat | -1 | null
}
export interface Aim {
  line: number
  seat: Seat
  /** a finger's on it, not just a mouse passing over */
  pressed: boolean
}
export interface DotsScene {
  set(d: Drawn): void
  aim(a: Aim | null): void
  /** where a point on the page falls, in boxes from the top left dot */
  at(x: number, y: number): { x: number; y: number } | null
  where(line: number): { x: number; y: number }
  stats(): { drawn: number; level: number; ms: number }
  dispose(): void
}

const RUN = 170
const STAND = 230
/** a house waits for its last wall, and a second one closed by the same line for the first */
const AFTER = 210
const FOLD = 460
/** once it's all over: how long the last house gets, then a hop down the winner's street */
const PAUSE = 850
const HOP = 420
const clamp = (k: number) => Math.min(1, Math.max(0, k))
/** up, a little too far, and back */
const spring = (k: number) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2

export async function createDotsScene(host: HTMLElement, onFail: () => void, n: number): Promise<DotsScene> {
  const half = n / 2
  const corners = [-1, 1].flatMap((s) => [new THREE.Vector3(s * (half + 0.2), 0, half + 0.45), new THREE.Vector3(s * (half + 0.3), 0.3, -half - 0.3)])
  const stage = await createStage(host, onFail, { background: '#b9a58c', fog: [30, 60], exposure: 0.92, environment: 0.3, from: [0, 1, 0.6], fromWide: [0, 1, 0.78], corners }, step)
  const { calm, scene, keep, wake } = stage
  buildDesk(stage, n)

  const LINES = lineCount(n)
  const BOXES = n * n
  const many = (m: THREE.Mesh<THREE.BufferGeometry, THREE.Material>, count: number) => {
    const all = keep(new THREE.InstancedMesh(m.geometry, m.material, count))
    all.castShadow = all.receiveShadow = true
    all.frustumCulled = false
    scene.add(all)
    return all
  }
  const strips = [0, 1].map((s) => many(strip(stage, s) as THREE.Mesh<THREE.BufferGeometry, THREE.Material>, LINES))
  const houses = [0, 1].map((s) => [0, 1, 2].map((k) => many(house(stage, s, k) as THREE.Mesh<THREE.BufferGeometry, THREE.Material>, BOXES)))
  const flat = (w: number, d: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2)
  const tints = many(new THREE.Mesh(keep(flat(1, 1)), keep(new THREE.MeshStandardMaterial({ map: crayon(stage), transparent: true, roughness: 1, depthWrite: false }))), BOXES)
  tints.castShadow = false
  /** a stroke of highlighter under the newest line */
  const mark = new THREE.Mesh(keep(flat(1.14, 0.42)), keep(new THREE.MeshStandardMaterial({ color: '#ffdf2e', roughness: 1, transparent: true, opacity: 0.92, depthWrite: false })))
  mark.receiveShadow = true
  mark.visible = false
  scene.add(mark)
  /** the line you're about to draw */
  const ghosts = strips.map((s) => {
    const m = new THREE.Mesh(s.geometry, keep((s.material as THREE.MeshStandardMaterial).clone()))
    m.visible = false
    scene.add(m)
    return m
  })
  const halo = new THREE.Mesh(keep(flat(1.1, 0.5)), keep(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, depthWrite: false })))
  halo.visible = false
  scene.add(halo)
  const bits = scraps(stage)

  const lines = Array.from({ length: LINES }, (_, i) => {
    const { horizontal, r, c } = segment(n, i)
    return { by: '.', at: 0, turn: horizontal ? 0 : -Math.PI / 2, x: c - half + (horizontal ? 0.5 : 0), z: r - half + (horizontal ? 0 : 0.5), dx: horizontal ? 1 : 0, dz: horizontal ? 0 : 1 }
  })
  const boxes = Array.from({ length: BOXES }, (_, b) => ({ by: '.', at: 0, burst: true, kind: (b * 7 + Math.floor(b / n) * 2 + 3) % 3, x: (b % n) + 0.5 - half, z: Math.floor(b / n) + 0.5 - half }))
  let cur: Drawn | null = null
  let marked = { line: -1, at: 0 }
  let ended = 0

  const o = new THREE.Object3D()
  const tint = new THREE.Color()
  const place = (all: THREE.InstancedMesh, i: number) => {
    o.updateMatrix()
    all.setMatrixAt(i, o.matrix)
  }
  const hide = (all: THREE.InstancedMesh, i: number) => {
    o.scale.setScalar(0)
    place(all, i)
  }

  function step(now: number) {
    let busy = false
    lines.forEach((l, i) => {
      o.rotation.set(0, l.turn, 0)
      const t = now - l.at
      const run = clamp(t / RUN)
      const up = clamp((t - RUN * 0.6) / STAND)
      if (l.by !== '.' && (run < 1 || up < 1)) busy = true
      const back = ((1 - run) * STRIP) / 2
      strips.forEach((all, s) => {
        if (l.by !== String(s) || t < 0) return hide(all, i)
        o.position.set(l.x - l.dx * back, PAGE, l.z - l.dz * back)
        o.scale.set(Math.max(0.01, run), Math.max(0.06, spring(up)), 1)
        place(all, i)
      })
    })
    const over = ended && now - ended
    boxes.forEach((b, i) => {
      const t = now - b.at
      if (b.by !== '.' && t < FOLD) busy = true
      const shown = b.by !== '.' && t >= 0
      const k = clamp(t / FOLD)
      let tall = spring(k)
      let lift = 0
      if (ended && shown) {
        // a hop runs down the winner's street; the others fold back into the page
        const won = cur!.winner === -1 || b.by === String(cur!.winner)
        const mine = over - PAUSE - ((i % n) + Math.floor(i / n)) * 70
        if (mine < HOP) busy = true
        if (won) lift = Math.sin(Math.PI * clamp(mine / HOP)) * 0.34
        else tall *= 1 - 0.86 * clamp(mine / 260) ** 2
      }
      houses.forEach((kinds, s) =>
        kinds.forEach((all, j) => {
          if (!shown || b.by !== String(s) || j !== b.kind) return hide(all, i)
          o.position.set(b.x, PAGE + lift, b.z + 0.03)
          o.rotation.set(0, (1 - k) ** 2 * 1.1, 0)
          o.scale.set(0.35 + 0.65 * Math.min(1, k * 2.2), Math.max(0.02, tall), 0.35 + 0.65 * Math.min(1, k * 2.2))
          place(all, i)
        }),
      )
      if (shown) {
        o.position.set(b.x, PAGE + 0.004, b.z)
        o.rotation.set(0, 0, 0)
        o.scale.setScalar(Math.min(1, k * 2.4))
        place(tints, i)
        tints.setColorAt(i, tint.set(PAPER[Number(b.by) as Seat].crayon))
        if (!b.burst) {
          b.burst = true
          const { hue, light } = PAPER[Number(b.by) as Seat]
          bits.burst(now, [b.x, 0.3, b.z], 9, 1.5, [hue, light, '#fffaf0'], 700, { big: 0.7 })
        }
      } else hide(tints, i)
    })
    for (const all of [...strips, ...houses.flat(), tints]) all.instanceMatrix.needsUpdate = true
    if (tints.instanceColor) tints.instanceColor.needsUpdate = true

    const m = lines[marked.line]
    mark.visible = !!m && !ended
    if (m) {
      const k = calm ? 1 : clamp((now - marked.at) / (RUN * 1.5))
      if (k < 1) busy = true
      mark.position.set(m.x - (m.dx * (1 - k)) / 2, PAGE + 0.008, m.z - (m.dz * (1 - k)) / 2)
      mark.rotation.y = m.turn
      mark.scale.x = Math.max(0.01, k)
    }
    if (bits.step(now)) busy = true
    return busy
  }

  return {
    set(d) {
      const now = performance.now()
      const before = cur
      cur = d
      const news = lines.filter((l, i) => l.by !== d.lines[i])
      // a line or two just played is folded up in front of you; a board being joined, or a fresh one, is simply there
      const live = !!before && !calm && news.length <= 3 && news.every((l) => l.by === '.')
      const old = -1e6
      lines.forEach((l, i) => {
        if (l.by === d.lines[i]) return
        l.by = d.lines[i]
        l.at = live ? now : old
      })
      let k = 0
      boxes.forEach((b, i) => {
        if (b.by === d.boxes[i]) return
        b.by = d.boxes[i]
        b.at = live ? now + AFTER + k++ * 130 : old
        b.burst = !live || b.by === '.'
      })
      if (marked.line !== d.last) marked = { line: d.last, at: live ? now : old }
      if (d.winner === null) ended = 0
      else if (!ended) ended = live ? now : old
      wake()
    },
    aim(a) {
      ghosts.forEach((m, s) => (m.visible = a?.seat === s))
      halo.visible = !!a?.pressed
      if (a) {
        const l = lines[a.line]
        const m = ghosts[a.seat]
        const mat = m.material as THREE.MeshStandardMaterial
        m.position.set(l.x, PAGE + (a.pressed ? 0.05 : 0), l.z)
        m.rotation.y = l.turn
        m.scale.set(1.1, a.pressed ? 1.3 : 1, a.pressed ? 1.35 : 1)
        mat.transparent = !a.pressed
        mat.opacity = a.pressed ? 1 : 0.45
        mat.needsUpdate = true
        halo.position.set(l.x, PAGE + 0.012, l.z)
        halo.rotation.y = l.turn
        halo.material.color.set(PAPER[a.seat].light)
      }
      wake()
    },
    at(x, y) {
      const r = stage.point(x, y)
      if (r.direction.y > -0.01) return null
      const k = (0.08 - r.origin.y) / r.direction.y
      return { x: r.origin.x + r.direction.x * k + half, y: r.origin.z + r.direction.z * k + half }
    },
    where: (i) => stage.onPage(new THREE.Vector3(lines[i].x, 0.08, lines[i].z)),
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
