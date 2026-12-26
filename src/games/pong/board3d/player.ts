import * as THREE from 'three'
import type { Stage } from '../../../match/board3d/stage'
import type { Side } from '../../pingpong/engine'
import { FLOOR, buildBat } from './court'

/*
 * A player: their own paper head on a body folded from paper in their colours, with real joints, so they
 * run, reach and swing. You play facing away; at the end of a point you turn round.
 */

export type Face = 'back' | 'idle' | 'win' | 'sulk' | 'ouch' | 'shock'
export const FACES: Face[] = ['back', 'idle', 'win', 'sulk', 'ouch', 'shock']
export interface Costume {
  shades: readonly string[]
  hand?: string
  heads: Record<Face, HTMLImageElement>
}

/** what they're up to this frame */
export interface Doing {
  /** the middle of the bat, in the scene */
  bat: THREE.Vector3
  /** where they stand, and how fast they're moving across (units a second) */
  x: number
  z: number
  speed: number
  face: Face
  /** 0 facing the table, 1 turned round to face you (only the near player does) */
  turn: number
  /** off the ground */
  jump: number
  /** 0 upright, 1 slumped */
  slump: number
  /** both hands in the air */
  cheer: number
  /** where the free hand holds a ball to serve, if it does */
  toss: THREE.Vector3 | null
  now: number
}

const HIP = 1.12
const SHOULDER = 1.98
const HEAD = 2.62
const UP = new THREE.Vector3(0, 1, 0)

export function buildPlayer(stage: Stage, side: Side) {
  const { keep, scene, sheet } = stage
  const g = new THREE.Group()
  scene.add(g)
  const paper = (color: string) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true }))
  const colours = { chest: paper('#47a5d6'), arm: paper('#7ec8ea'), leg: paper('#2f83b5'), hand: paper('#b9e4f6'), shoe: paper('#22638d') }
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, to: THREE.Object3D = g) => {
    const o = new THREE.Mesh(keep(geo), m)
    o.castShadow = true
    to.add(o)
    return o
  }
  const chest = add(new THREE.CylinderGeometry(0.44, 0.33, 1.02, 6).rotateY(Math.PI / 6).scale(1, 1, 0.62), colours.chest)
  const bone = (r0: number, r1: number, m: THREE.Material) => add(new THREE.CylinderGeometry(r1, r0, 1, 5).translate(0, 0.5, 0), m)
  const limb = (r: number, m: THREE.Material) => [bone(r, r * 0.85, m), bone(r * 0.85, r * 0.72, m)] as const
  const arms = [limb(0.105, colours.arm), limb(0.105, colours.arm)]
  const legs = [limb(0.14, colours.leg), limb(0.14, colours.leg)]
  const hands = [0, 1].map(() => add(new THREE.IcosahedronGeometry(0.15, 0), colours.hand))
  const shoes = [0, 1].map(() => add(new THREE.CylinderGeometry(0.15, 0.2, 0.18, 6).scale(0.85, 1, 1.35), colours.shoe))
  // (a blank picture until theirs come, so nothing has to be made ready again)
  const headM = keep(new THREE.MeshBasicMaterial({ map: sheet(4).t, transparent: true, alphaTest: 0.35, toneMapped: false, side: THREE.DoubleSide }))
  const head = new THREE.Mesh(keep(new THREE.PlaneGeometry(1.5, 1.5)), headM)
  head.castShadow = true
  head.visible = false
  scene.add(head)
  let pictures: Record<Face, THREE.Texture> | null = null
  // the coloured side is the one you can see
  const bat = side === 0 ? buildBat(stage, '#17141c', '#e8332a') : buildBat(stage, '#2d5bff', '#17141c')

  const [a, b, c, d] = Array.from({ length: 4 }, () => new THREE.Vector3())
  const stretch = (m: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) => {
    d.subVectors(to, from)
    const long = d.length() || 0.001
    m.position.copy(from)
    m.scale.y = long
    m.quaternion.setFromUnitVectors(UP, d.divideScalar(long))
  }
  /** two bones from one point to another, bending towards `out` when there's slack */
  const bend = ([hi, lo]: readonly [THREE.Mesh, THREE.Mesh], from: THREE.Vector3, to: THREE.Vector3, long: number, out: THREE.Vector3) => {
    const slack = Math.sqrt(Math.max(0, (long / 2) ** 2 - from.distanceToSquared(to) / 4))
    c.addVectors(from, to).multiplyScalar(0.5).addScaledVector(out, slack)
    stretch(hi, from, c)
    stretch(lo, c, to)
  }
  const elbow = [new THREE.Vector3(-0.75, -0.65, 0.1), new THREE.Vector3(0.75, -0.65, 0.1)]
  const knee = new THREE.Vector3(0, 0.15, -1)
  const m4 = new THREE.Matrix4()
  const [bx, by, bz] = Array.from({ length: 3 }, () => new THREE.Vector3())
  const grip = new THREE.Vector3()
  const free = new THREE.Vector3()
  let stride = 0
  let then = 0

  return {
    wear(on: Costume) {
      const [, s1, s2, s3, s4, s5] = on.shades
      colours.chest.color.set(s3)
      colours.arm.color.set(s2)
      colours.leg.color.set(s4)
      colours.hand.color.set(on.hand ?? s1)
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
      head.visible = true
    },
    pose(v: Doing) {
      const dt = Math.min(0.06, (v.now - then) / 1000)
      then = v.now
      const facing = side === 0 ? v.turn * Math.PI : Math.PI
      const lean = Math.max(-0.16, Math.min(0.16, v.speed * 0.022))
      g.position.set(v.x, FLOOR + v.jump, v.z)
      g.rotation.y = facing
      g.updateMatrixWorld()
      const way = Math.cos(facing) // across is swapped for whoever faces you
      const breathe = Math.sin(v.now * 0.004) * 0.018
      const low = v.slump * 0.3

      chest.position.set(lean * way * 0.6, (HIP + SHOULDER) / 2 + 0.06 - low * 0.8 + breathe, -v.slump * 0.1)
      chest.rotation.set(-0.14 - v.slump * 0.4, 0, -lean * way)

      /* the head's a flat card, turned to you: its back while they face away */
      const turned = Math.abs(way)
      const show: Face = way > 0 ? 'back' : v.face
      if (pictures && headM.map !== pictures[show]) headM.map = pictures[show]
      head.position.set(v.x + lean, FLOOR + HEAD + v.jump - low * 1.5 + breathe * 1.6, v.z - way * (0.08 + v.slump * 0.25))
      head.scale.set(Math.max(0.12, turned), 1, 1)
      head.rotation.set(-0.3, 0, -lean * 1.2 + (v.slump ? Math.sin(v.now * 0.006) * 0.05 * v.slump : 0))

      /* legs: they run when they're moving, and stand wide and ready when they aren't */
      const run = Math.min(1, Math.abs(v.speed) / 2.5)
      stride += dt * 15 * Math.sign(v.speed * way || 1)
      for (const i of [0, 1]) {
        const s = i ? 1 : -1
        const p = stride + i * Math.PI
        a.set(s * 0.2, HIP - low + breathe, 0)
        b.set(s * (0.36 - run * 0.16) + Math.sin(p) * 0.42 * run, 0.12 + Math.max(0, Math.cos(p)) * 0.32 * run + (v.jump ? 0.12 : 0), 0.05)
        bend(legs[i], a, b, 1.12, knee)
        shoes[i].position.copy(b).y -= 0.03
        shoes[i].position.z -= 0.06
      }

      /* the bat: its handle points back to the shoulder that holds it */
      bat.position.copy(v.bat)
      a.set(0.42, SHOULDER - low, 0)
      g.localToWorld(b.copy(a))
      by.subVectors(v.bat, b)
      by.z *= 0.35
      if (by.lengthSq() < 0.01) by.set(0, 1, 0)
      by.normalize().lerp(UP, 0.28).normalize()
      bz.set(0, side === 0 ? 0.25 : -0.05, side === 0 && v.turn < 0.5 ? -1 : 1)
      bz.addScaledVector(by, -bz.dot(by)).normalize()
      bx.crossVectors(by, bz)
      bat.quaternion.setFromRotationMatrix(m4.makeBasis(bx, by, bz))
      grip.copy(v.bat).addScaledVector(by, -0.52)
      g.worldToLocal(b.copy(grip))
      hands[1].position.copy(b)
      bend(arms[1], a, b, 1.2, elbow[1])

      /* the other hand: holding the ball up to serve, in the air for a win, or out for balance */
      if (v.toss) g.worldToLocal(free.copy(v.toss)).y -= 0.2
      else free.set(-0.72, 1.5 - low * 1.6 + breathe * 2 + v.cheer * 1.45, -0.42 * (1 - v.slump))
      a.set(-0.42, SHOULDER - low, 0)
      hands[0].position.lerp(free, Math.min(1, dt * 16))
      bend(arms[0], a, hands[0].position, 1.2, elbow[0])
    },
  }
}
