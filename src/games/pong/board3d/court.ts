import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Stage } from '../../../match/board3d/stage'

/*
 * What they play with: the table, its net and the bats. The table's top is at height 0, its long way runs
 * from you (z > 0) to the other player, and it's a real table's shape and net height.
 */

/** half the table's width and length, the net's height, and where the ground is */
export const W = 1.6
export const D = 2.75
export const NET = 0.34
export const FLOOR = -1.6

export function buildTable(stage: Stage) {
  const { keep, put, sheet, calm } = stage
  const mat = (color: string, roughness = 0.6, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))

  /* ── the top: blue paint over planks, worn through where hands and balls have been ── */
  const top = sheet(1024, 1760)
  {
    const { g } = top
    const [w, h] = [1024, 1760]
    g.fillStyle = '#1454bd'
    g.fillRect(0, 0, w, h)
    // planks, each painted a hair different
    for (let k = 0; k < 6; k++) {
      g.fillStyle = `rgba(${k % 2 ? '255,255,255' : '0,10,60'},${0.02 + (k % 3) * 0.018})`
      g.fillRect((k * w) / 6, 0, w / 6, h)
      if (k) {
        g.fillStyle = 'rgba(4,20,70,.4)'
        g.fillRect((k * w) / 6 - 1.5, 0, 3, h)
      }
    }
    // the brush's strokes
    for (let k = 0; k < 420; k++) {
      g.fillStyle = `rgba(${k % 2 ? '150,200,255' : '0,20,80'},.05)`
      g.fillRect(Math.random() * w, Math.random() * h, 1.5 + Math.random() * 2, 80 + Math.random() * 340)
    }
    g.fillStyle = '#fffaf0'
    const edge = 26
    g.fillRect(0, 0, w, edge)
    g.fillRect(0, h - edge, w, edge)
    g.fillRect(0, 0, edge, h)
    g.fillRect(w - edge, 0, edge, h)
    g.fillRect(w / 2 - 6, 0, 12, h)
    // bare wood at the edges and corners
    const chip = (x: number, y: number, r: number) => {
      g.fillStyle = '#c99a62'
      g.beginPath()
      for (let a = 0; a < 7; a++) g.lineTo(x + Math.cos((a / 7) * 6.283) * r * (0.5 + Math.random() * 0.7), y + Math.sin((a / 7) * 6.283) * r * (0.5 + Math.random() * 0.7))
      g.fill()
    }
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) for (let k = 0; k < 4; k++) chip(x + (x ? -1 : 1) * Math.random() * 34, y + (y ? -1 : 1) * Math.random() * 34, 15)
    for (let k = 0; k < 15; k++) chip(Math.random() < 0.5 ? 2 : w - 2, Math.random() * h, 8 + Math.random() * 7)
    for (let k = 0; k < 9; k++) chip(Math.random() * w, h - 3, 7 + Math.random() * 7)
  }
  const wood = mat('#b9834b', 0.7)
  const paint = mat('#ffffff', 0.5, { map: top.t, envMapIntensity: 0.6 })
  put(new RoundedBoxGeometry(W * 2, 0.13, D * 2, 3, 0.03), wood, 0, -0.067)
  put(new THREE.PlaneGeometry(W * 2 - 0.02, D * 2 - 0.02).rotateX(-Math.PI / 2), paint, 0, 0.001, 0, false)
  // the frame under it, and two trestles
  const frame = mat('#1a3f7c', 0.6)
  for (const s of [-1, 1]) {
    put(new THREE.BoxGeometry(0.08, 0.2, D * 2 - 0.5), frame, s * (W - 0.2), -0.22)
    put(new THREE.BoxGeometry(W * 2 - 0.4, 0.2, 0.08), frame, 0, -0.22, s * (D - 0.25))
    for (const x of [-1, 1]) {
      const leg = put(new RoundedBoxGeometry(0.17, -FLOOR - 0.1, 0.17, 2, 0.02), wood, x * (W - 0.3), FLOOR / 2 - 0.05, s * (D - 0.55))
      leg.rotation.z = x * 0.07
    }
    put(new THREE.BoxGeometry(W * 2 - 0.5, 0.11, 0.09), wood, 0, FLOOR + 0.5, s * (D - 0.55))
  }

  /* ── the net: knotted string on two clamped posts, with a white tape along the top ── */
  const steel = mat('#c8d0d8', 0.3, { metalness: 0.75 })
  const HALF = W + 0.2
  for (const s of [-1, 1]) {
    put(new THREE.CylinderGeometry(0.035, 0.035, NET + 0.16, 14), steel, s * HALF, NET / 2 - 0.05)
    put(new RoundedBoxGeometry(0.3, 0.07, 0.17, 2, 0.02), steel, s * (W + 0.07), 0.036)
    put(new RoundedBoxGeometry(0.3, 0.06, 0.17, 2, 0.02), steel, s * (W + 0.07), -0.17)
    put(new THREE.SphereGeometry(0.055, 14, 10), mat('#ff5a1f', 0.4), s * HALF, NET + 0.05)
  }
  const string = sheet(32)
  string.g.strokeStyle = '#f4f7ff'
  string.g.lineWidth = 5
  string.g.strokeRect(0, 0, 32, 32)
  string.t.wrapS = string.t.wrapT = THREE.RepeatWrapping
  string.t.repeat.set(52, 5)
  const SEG = 44
  const mesh = keep(new THREE.PlaneGeometry(HALF * 2, NET - 0.03, SEG, 3).translate(0, (NET - 0.03) / 2 + 0.01, 0))
  const net = put(mesh, mat('#ffffff', 0.8, { map: string.t, transparent: true, side: THREE.DoubleSide, depthWrite: false }), 0, 0, 0, false)
  const tape = keep(new THREE.BoxGeometry(HALF * 2, 0.065, 0.035, SEG, 1, 1).translate(0, NET - 0.02, 0))
  put(tape, mat('#fffaf0', 0.7), 0, 0, 0)
  net.renderOrder = 1
  const rest = [mesh, tape].map((g) => ({ g, was: g.attributes.position.array.slice() as Float32Array }))
  /** sags a little in the middle; a ball that hits it at `x` pushes it `by`, and it swings back and settles */
  const pull = (x: number, by: number) => {
    for (const { g, was } of rest) {
      const p = g.attributes.position
      for (let i = 0; i < p.count; i++) {
        const [px, py, pz] = [was[i * 3], was[i * 3 + 1], was[i * 3 + 2]]
        const fix = 1 - (px / HALF) ** 2
        const up = py / NET
        const near = Math.exp(-(((px - x) / 0.6) ** 2))
        p.setY(i, py - fix * 0.022 * up - Math.abs(by) * 0.25 * near * fix * up)
        p.setZ(i, pz + by * near * fix * up)
      }
      p.needsUpdate = true
    }
  }
  pull(0, 0)
  let hit: { at: number; x: number; by: number } | null = null

  return {
    /** a ball into the net, pushing it away from whoever hit it */
    clip(now: number, x: number, by: number) {
      if (!calm) hit = { at: now, x, by }
    },
    step(now: number) {
      if (!hit) return
      const s = (now - hit.at) / 1000
      if (s > 1.3) {
        hit = null
        return pull(0, 0)
      }
      pull(hit.x, hit.by * Math.exp(-3.6 * s) * Math.cos(s * 17))
    },
  }
}

/** a bat, its blade's middle at 0, handle down, playing side towards +z */
export function buildBat(stage: Stage, rubber: string, back: string) {
  const { keep } = stage
  const g = new THREE.Group()
  const mat = (color: string, roughness: number) => keep(new THREE.MeshStandardMaterial({ color, roughness }))
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(keep(geo), m)
    o.position.set(x, y, z)
    o.castShadow = true
    g.add(o)
    return o
  }
  const blade = (r: number, depth: number) => {
    const s = new THREE.Shape()
    // round, running down into the handle
    s.absarc(0, 0, r, -Math.PI / 2 + 0.52, Math.PI * 1.5 - 0.52, false)
    s.lineTo(-0.075, -r * 1.12)
    s.lineTo(0.075, -r * 1.12)
    s.closePath()
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 28 }).translate(0, 0, -depth / 2)
  }
  const wood = mat('#e0ad6b', 0.55)
  add(blade(0.35, 0.045), wood)
  const disc = (color: string, z: number) => {
    const s = new THREE.Shape()
    // the rubber stops short of the handle, in a straight line
    s.absarc(0, 0, 0.342, -Math.PI / 2 + 0.72, Math.PI * 1.5 - 0.72, false)
    s.closePath()
    add(new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: false, curveSegments: 28 }), mat(color, 0.5), 0, 0, z)
  }
  disc(rubber, 0.026)
  disc(back, -0.048)
  add(new RoundedBoxGeometry(0.13, 0.36, 0.1, 3, 0.04), wood, 0, -0.52)
  for (const x of [-0.034, 0.034]) add(new THREE.BoxGeometry(0.02, 0.33, 0.106), mat('#e8332a', 0.6), x, -0.52)
  stage.scene.add(g)
  return g
}
