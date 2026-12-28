import * as THREE from 'three'
import type { Stage } from './stage'

/* People who came to watch: folded cones with round heads, drawn all in one go. They sway, and get up with their arms in the air when it gets loud. */

const SHIRTS = ['#ff6f4a', '#4ac1a2', '#ffc531', '#f0567f', '#7f9bff', '#fff3dc', '#b9a5ff', '#ff9d3c']
const SKINS = ['#7b4a30', '#935c3c', '#5d3724', '#a86b45']

export interface Fan {
  x: number
  y: number
  z: number
  /** how big, and which way they face (0 towards the front) */
  s: number
  turn?: number
  /** where in the sway they are */
  beat: number
  /** which side they're on: 0 or 1 */
  side?: 0 | 1
}

export function buildCrowd(stage: Stage, fans: Fan[], { shirts = [SHIRTS, SHIRTS], into = stage.scene as THREE.Object3D, casts = false }: { shirts?: [string[], string[]]; into?: THREE.Object3D; casts?: boolean } = {}) {
  const { keep, calm } = stage
  const N = fans.length
  const sides = fans.map((f) => f.side ?? 0)
  const set = (geo: THREE.BufferGeometry, colour: (i: number) => string) => {
    const m = keep(new THREE.InstancedMesh(keep(geo), keep(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, flatShading: true })), N))
    m.frustumCulled = false
    m.castShadow = casts
    const c = new THREE.Color()
    for (let i = 0; i < N; i++) m.setColorAt(i, c.set(colour(i)))
    into.add(m)
    return m
  }
  const pick = (all: string[], i: number, k: number) => all[(i * k + (i >> 2)) % all.length]
  const bodies = set(new THREE.CylinderGeometry(0.2, 0.44, 1.35, 6).translate(0, 0.68, 0), (i) => pick(shirts[sides[i]], i, 5))
  const heads = set(new THREE.IcosahedronGeometry(0.32, 1).translate(0, 1.62, 0), (i) => pick(SKINS, i, 3))
  const hair = set(new THREE.IcosahedronGeometry(0.345, 1).scale(1, 0.72, 1).translate(0, 1.77, -0.07), (i) => (i % 6 === 2 ? pick(shirts[sides[i]], i, 3) : '#1a1016'))
  const arms = [-1, 1].map((s) => set(new THREE.CylinderGeometry(0.075, 0.06, 0.8, 5).translate(0, 0.4, 0).rotateZ(-s * 0.35).translate(s * 0.24, 1.1, 0), (i) => pick(SKINS, i, 3)))
  const all = [bodies, heads, hair, ...arms]
  const o = new THREE.Object3D()
  const up = [0, 0]
  const want = [0, 0]
  let was = 0
  return {
    /** how loud each side is: 0 quiet, 1 on their feet */
    mood(a: number, b = a) {
      want[0] = a
      want[1] = b
    },
    show(on: boolean) {
      for (const m of all) m.visible = on
    },
    /** true while anyone's on the way up or down */
    step(now: number) {
      const dt = Math.min(60, now - was)
      was = now
      for (const s of [0, 1]) up[s] += ((calm ? 0 : want[s]) - up[s]) * (1 - Math.exp(-dt / 220))
      fans.forEach((p, i) => {
        const loud = up[sides[i]]
        const beat = calm ? 0 : Math.sin(now * (0.0022 + loud * 0.009) + p.beat)
        o.position.set(p.x, p.y + Math.max(0, beat) * (0.04 + loud * 0.34) * p.s, p.z)
        o.rotation.set(0, p.turn ?? 0, calm ? 0 : Math.sin(now * 0.0016 + p.beat) * 0.05)
        o.scale.setScalar(p.s)
        o.updateMatrix()
        for (const m of [bodies, heads, hair]) m.setMatrixAt(i, o.matrix)
        // arms go up with the noise
        const wide = loud < 0.05 ? 0 : p.s // (put away while it's quiet)
        o.scale.set(wide, p.s * Math.max(0.001, loud * (0.75 + 0.25 * beat)), wide)
        o.position.y += 1.1 * p.s * (1 - o.scale.y / p.s)
        o.updateMatrix()
        for (const m of arms) m.setMatrixAt(i, o.matrix)
      })
      for (const m of all) m.instanceMatrix.needsUpdate = true
      return Math.abs(up[0] - want[0]) + Math.abs(up[1] - want[1]) > 0.02 || want[0] + want[1] > 0
    },
  }
}
