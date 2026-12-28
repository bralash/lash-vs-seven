import * as THREE from 'three'
import type { Stage } from './stage'

/*
 * A player in a 3D place: their own paper head on a body folded from paper in their colours, with real joints.
 * A game says how they stand (a Stance) and the limbs get there by themselves, bending at knees and elbows.
 * (Ping Pong's players are their own: games/pong/board3d/player.ts.)
 */

export type Face = 'back' | 'idle' | 'win' | 'sulk' | 'ouch' | 'shock'
export const FACES: Face[] = ['back', 'idle', 'win', 'sulk', 'ouch', 'shock']
export interface Costume {
  shades: readonly string[]
  hand?: string
  heads: Record<Face, HTMLImageElement>
}

/** x to their right, y up, z behind them, in their own size: they stand 3.3 tall */
export type P3 = readonly [number, number, number]
export interface Stance {
  /** where they stand (their feet), in the scene */
  at: P3
  /** 0 facing away from the front of the scene, π facing it */
  turn: number
  /** tipped over about their feet, as seen from the front (+ to the left) */
  roll?: number
  /** how far their hips drop */
  low?: number
  /** the top half to the side, and forward */
  lean?: number
  bow?: number
  /** left, right: from each shoulder */
  hands: readonly [P3, P3]
  /** left, right: from the spot they stand on */
  feet: readonly [P3, P3]
  face: Face
  /** how high the ground under them is (their soft shadow lies on it) */
  ground?: number
}

export const HIP = 1.12
export const SHOULDER = 1.98
export const HEAD = 2.62
const ARM = 1.2
const LEG = 1.16
const UP = new THREE.Vector3(0, 1, 0)
const FRONT = new THREE.Vector3(0, 0, 1)

export type Figure = ReturnType<typeof buildFigure>

/** `size`: scene units to one of theirs. `kit`: a shirt and shorts over their own colours. */
export function buildFigure(stage: Stage, { size = 1, kit }: { size?: number; kit?: { shirt: string; shorts: string } } = {}) {
  const { keep, scene, sheet, camera } = stage
  const g = new THREE.Group()
  g.scale.setScalar(size)
  scene.add(g)
  const paper = (color: string) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true }))
  const colours = { chest: paper(kit?.shirt ?? '#47a5d6'), sleeve: paper(kit?.shirt ?? '#7ec8ea'), arm: paper('#7ec8ea'), short: paper(kit?.shorts ?? '#2f83b5'), leg: paper('#2f83b5'), hand: paper('#b9e4f6'), shoe: paper('#22638d') }
  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => {
    const o = new THREE.Mesh(keep(geo), m)
    o.castShadow = true
    g.add(o)
    return o
  }
  const chest = add(new THREE.CylinderGeometry(0.44, 0.33, 1.02, 6).rotateY(Math.PI / 6).scale(1, 1, 0.62), colours.chest)
  const seat = add(new THREE.CylinderGeometry(0.35, 0.38, 0.34, 6).rotateY(Math.PI / 6).scale(1, 1, 0.66), colours.short)
  const bone = (r0: number, r1: number, m: THREE.Material) => add(new THREE.CylinderGeometry(r1, r0, 1, 5).translate(0, 0.5, 0), m)
  const arms = [0, 1].map(() => [bone(0.125, 0.105, colours.sleeve), bone(0.095, 0.08, colours.arm)] as const)
  const legs = [0, 1].map(() => [bone(0.19, 0.17, colours.short), bone(0.125, 0.1, colours.leg)] as const)
  const hands = [0, 1].map(() => add(new THREE.IcosahedronGeometry(0.15, 0), colours.hand))
  const shoes = [0, 1].map(() => add(new THREE.CylinderGeometry(0.15, 0.2, 0.18, 6).scale(0.85, 1, 1.45).translate(0, 0, -0.07), colours.shoe))
  // (a blank picture until theirs come, so nothing has to be made ready again)
  const headM = keep(new THREE.MeshBasicMaterial({ map: sheet(4).t, transparent: true, alphaTest: 0.35, toneMapped: false, fog: false, side: THREE.DoubleSide }))
  const head = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.5, 1.5)), headM)
  head.castShadow = true
  head.visible = false
  scene.add(head)
  let pictures: Record<Face, THREE.Texture> | null = null
  // a soft shadow under them, there when a slow phone has given up on real ones
  const soft = sheet(64)
  {
    const r = soft.g.createRadialGradient(32, 32, 2, 32, 32, 32)
    r.addColorStop(0, 'rgba(20,8,16,.5)')
    r.addColorStop(1, 'rgba(20,8,16,0)')
    soft.g.fillStyle = r
    soft.g.fillRect(0, 0, 64, 64)
  }
  const blob = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.9 * size, 1.3 * size).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ map: soft.t, transparent: true, depthWrite: false })))
  blob.renderOrder = 1
  scene.add(blob)

  const [a, b, c, d, look] = Array.from({ length: 5 }, () => new THREE.Vector3())
  const stretch = (m: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) => {
    d.subVectors(to, from)
    const long = d.length() || 0.001
    m.position.copy(from)
    m.scale.y = long
    m.quaternion.setFromUnitVectors(UP, d.divideScalar(long))
  }
  /** two bones from one point towards another, bending towards `out` when there's slack; `to` comes back within reach */
  const bend = ([hi, lo]: readonly [THREE.Mesh, THREE.Mesh], from: THREE.Vector3, to: THREE.Vector3, long: number, out: THREE.Vector3) => {
    d.subVectors(to, from)
    if (d.length() > long) to.copy(from).addScaledVector(d.normalize(), long)
    const slack = Math.sqrt(Math.max(0, (long / 2) ** 2 - from.distanceToSquared(to) / 4))
    c.addVectors(from, to).multiplyScalar(0.5).addScaledVector(out, slack)
    stretch(hi, from, c)
    stretch(lo, c, to)
  }
  const elbow = [new THREE.Vector3(-0.7, -0.6, 0.35).normalize(), new THREE.Vector3(0.7, -0.6, 0.35).normalize()]
  const knee = [new THREE.Vector3(-0.25, 0.15, -1).normalize(), new THREE.Vector3(0.25, 0.15, -1).normalize()]
  const now = { low: 0, lean: 0, bow: 0, hands: [new THREE.Vector3(-0.2, -1, 0), new THREE.Vector3(0.2, -1, 0)], feet: [new THREE.Vector3(-0.22, 0.1, 0), new THREE.Vector3(0.22, 0.1, 0)] }
  const yaw = new THREE.Quaternion()
  const tip = new THREE.Quaternion()
  let then = 0
  let own = '#b9e4f6'
  // nobody's there until their face is
  let wanted = true
  g.visible = blob.visible = false

  return {
    group: g,
    show(on: boolean) {
      wanted = on
      g.visible = blob.visible = head.visible = on && !!pictures
    },
    wear(on: Costume) {
      const [, s1, s2, s3, s4, s5] = on.shades
      if (!kit) {
        colours.chest.color.set(s3)
        colours.sleeve.color.set(s2)
        colours.short.color.set(s4)
      }
      colours.arm.color.set(s2)
      colours.leg.color.set(kit ? s3 : s4)
      own = on.hand ?? s1
      if (hands[0].scale.x === 1) colours.hand.color.set(own)
      colours.shoe.color.set(s5)
      pictures = Object.fromEntries(FACES.map((f) => {
        const { g: ctx, t } = sheet(384)
        ctx.drawImage(on.heads[f], 0, 0, 384, 384)
        if (f === 'back') {
          // the plain side of the paper: darker, so a robot's screen doesn't pass for a face
          ctx.globalCompositeOperation = 'source-atop'
          ctx.globalAlpha = 0.42
          ctx.fillStyle = s4
          ctx.fillRect(0, 0, 384, 384)
        }
        return [f, t]
      })) as unknown as Record<Face, THREE.Texture>
      g.visible = blob.visible = head.visible = wanted
    },
    /** big gloves on, or off */
    mitts(on: boolean) {
      for (const h of hands) h.scale.setScalar(on ? 1.75 : 1)
      colours.hand.color.set(on ? '#ffd23f' : own)
    },
    /** Moves them towards a stance: where they are at once, their limbs over about `quick` ms. */
    pose(s: Stance, at: number, quick = 70) {
      const dt = Math.min(60, Math.max(0, at - then))
      then = at
      const k = quick ? 1 - Math.exp(-dt / quick) : 1
      now.low += ((s.low ?? 0) - now.low) * k
      now.lean += ((s.lean ?? 0) - now.lean) * k
      now.bow += ((s.bow ?? 0) - now.bow) * k
      for (const i of [0, 1]) {
        now.hands[i].lerp(a.set(...s.hands[i]), k)
        now.feet[i].lerp(a.set(...s.feet[i]), k)
      }
      const { low, lean, bow } = now
      g.position.set(...s.at)
      yaw.setFromAxisAngle(UP, s.turn)
      tip.setFromAxisAngle(FRONT, s.roll ?? 0)
      g.quaternion.copy(tip).multiply(yaw)
      g.updateMatrixWorld()

      const top = SHOULDER - low - Math.abs(bow) * 0.35
      seat.position.set(0, HIP - low, 0)
      chest.position.set(lean * 0.55, (HIP - low + top) / 2 + 0.06, -bow * 0.42)
      chest.rotation.set(-bow * 0.8, 0, -lean * 0.95)
      for (const i of [0, 1]) {
        const x = i ? 1 : -1
        a.set(x * 0.2, HIP - low, 0)
        b.copy(now.feet[i])
        bend(legs[i], a, b, LEG, knee[i])
        shoes[i].position.copy(b).y -= 0.02
        a.set(x * 0.42 + lean, top - x * lean * 0.3, -bow * 0.8)
        b.copy(now.hands[i]).add(a)
        bend(arms[i], a, b, ARM, elbow[i])
        hands[i].position.copy(b)
      }

      /* the head's a flat card, always square to you: its back while they face the other way */
      head.position.set(lean * 1.35, HEAD - low - Math.abs(bow) * 0.45, -bow * 1.05 - 0.04)
      g.localToWorld(head.position)
      camera.getWorldDirection(look)
      const away = look.x * -Math.sin(s.turn) + look.z * -Math.cos(s.turn) > 0.25
      const show = away ? 'back' : s.face
      if (pictures && headM.map !== pictures[show]) headM.map = pictures[show]
      const sees = look.z < 0 ? 1 : -1
      head.quaternion.copy(camera.quaternion).multiply(tip.setFromAxisAngle(FRONT, ((s.roll ?? 0) - lean * 0.7 * Math.cos(s.turn)) * sees))
      head.scale.setScalar(size)
      blob.position.set(s.at[0] - Math.sin(s.roll ?? 0) * 1.4 * size, (s.ground ?? 0) + 0.012, s.at[2])
      blob.scale.setScalar(Math.max(0.35, 1 - (s.at[1] - (s.ground ?? 0)) * 0.35))
      blob.scale.x *= 1 + Math.abs(Math.sin(s.roll ?? 0)) * 0.8
    },
  }
}

/** ways to stand that most games need; each returns the parts to spread into a Stance */
export const hanging: Stance['hands'] = [[-0.16, -1.08, -0.08], [0.16, -1.08, -0.08]]
export const planted: Stance['feet'] = [[-0.24, 0.1, 0], [0.24, 0.1, 0]]
/** arms in the air, waving a little */
export const cheering = (now: number): Stance['hands'] => {
  const w = Math.sin(now * 0.014) * 0.14
  return [[-0.42 + w, 1.05, -0.1], [0.42 + w, 1.05, -0.1]]
}
/** hands on their head */
export const despair: Stance['hands'] = [[0.02, 0.66, -0.12], [-0.02, 0.66, -0.12]]
/** a running stride at `p` (radians) */
export const running = (p: number): Pick<Stance, 'hands' | 'feet' | 'low' | 'bow'> => {
  const s = Math.sin(p)
  const c = Math.cos(p)
  return {
    hands: [[-0.12, -0.72, 0.62 * s - 0.2], [0.12, -0.72, -0.62 * s - 0.2]],
    feet: [[-0.17, 0.12 + Math.max(0, c) * 0.5, -0.72 * s], [0.17, 0.12 + Math.max(0, -c) * 0.5, 0.72 * s]],
    low: 0.1 + Math.abs(s) * 0.06,
    bow: 0.24,
  }
}
