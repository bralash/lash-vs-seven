import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Stage } from '../../../match/board3d/stage'
import { pekaSign } from '../../../match/board3d/peka'

/*
 * Where Connect Four is played: the counter of a provisions shop, seen from the customer's side. Shelves of tins,
 * packets and sweet jars behind, kept dim so the frame is what you look at. Nothing here moves.
 */

/** each player's bowl of discs, either side of the frame: seat 0's on the left */
export const BOWL = new THREE.Vector3(6.3, 0, 1.5)
const BACK = -9.5

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

/** long planks, varnished by years of elbows */
function counterTop(stage: Stage) {
  const { g, t } = stage.sheet(1536, 768)
  const rnd = dice(17)
  const tall = 768 / 5
  for (let p = 0; p < 5; p++) {
    g.save()
    g.beginPath()
    g.rect(0, p * tall, 1536, tall)
    g.clip()
    g.fillStyle = ['#a9682f', '#b37239', '#a5642c', '#b87a40', '#ad6c33'][p]
    g.fillRect(0, p * tall, 1536, tall)
    for (let k = 0; k < 60; k++) {
      const y = (p + rnd()) * tall
      g.strokeStyle = rnd() < 0.6 ? `rgba(78,38,12,${0.06 + rnd() * 0.17})` : `rgba(255,214,150,${0.05 + rnd() * 0.12})`
      g.lineWidth = 0.8 + rnd() * 3
      g.beginPath()
      g.moveTo(-10, y)
      g.bezierCurveTo(500, y + (rnd() - 0.5) * 22, 1000, y + (rnd() - 0.5) * 22, 1546, y + (rnd() - 0.5) * 10)
      g.stroke()
    }
    g.fillStyle = 'rgba(48,22,8,.75)'
    g.fillRect(0, p * tall, 1536, 3)
    g.restore()
  }
  return t
}

/** a packet's front: a pale label with a picture and a line of print, tinted by the packet's own colour */
function wrapper(stage: Stage) {
  const { g, t } = stage.sheet(128, 256)
  g.fillStyle = '#e8e8e8'
  g.fillRect(0, 0, 128, 256)
  g.fillStyle = '#a8a8a8'
  g.fillRect(0, 0, 128, 14)
  g.fillRect(0, 242, 128, 14)
  g.fillStyle = '#ffffff'
  g.beginPath()
  g.arc(64, 104, 42, 0, 7)
  g.fill()
  g.fillStyle = '#8a8a8a'
  g.beginPath()
  g.arc(64, 104, 25, 0, 7)
  g.fill()
  g.fillStyle = '#ffffff'
  g.fillRect(18, 172, 92, 16)
  g.fillRect(34, 200, 60, 9)
  return t
}

export function buildShop(stage: Stage) {
  const { scene, keep, put } = stage
  const paint = (color: string, roughness = 0.7, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))
  const sun = stage.addSun('#fff0d6', 3.3, [-7, 15, 17], 0.52, 0.6)
  sun.target.position.set(0, 3, 0)
  scene.add(new THREE.HemisphereLight('#ffeedd', '#a8703c', 1.1))

  put(new RoundedBoxGeometry(40, 0.6, 15, 3, 0.12), paint('#8a5020', 0.6), 0, -0.31, 0)
  put(new THREE.PlaneGeometry(39.8, 14.8).rotateX(-Math.PI / 2), paint('#ffffff', 0.55, { map: counterTop(stage) }), 0, -0.004, 0, false)

  /* the shelves: painted boards against a green wall, everything on them in only a few colours */
  put(new THREE.PlaneGeometry(90, 50), paint('#2f6e5e', 0.95), 0, 6, BACK - 2.6, false)
  const board = paint('#5b3a22', 0.8)
  const LEVELS = [-0.6, 3.7, 8, 12.3]
  for (const y of LEVELS) put(new THREE.BoxGeometry(46, 0.32, 3), board, 0, y, BACK - 1)
  for (const x of [-15.5, -5.2, 5.2, 15.5]) put(new THREE.BoxGeometry(0.4, 26, 3), board, x, 4, BACK - 1.1)

  const o = new THREE.Object3D()
  const tint = new THREE.Color()
  const many = (geo: THREE.BufferGeometry, mat: THREE.Material, list: { x: number; y: number; z?: number; c: string; s?: number; r?: number }[]) => {
    const m = keep(new THREE.InstancedMesh(keep(geo), mat, list.length))
    list.forEach((it, i) => {
      o.position.set(it.x, it.y, it.z ?? BACK - 0.7)
      o.rotation.set(0, it.r ?? 0, 0)
      o.scale.setScalar(it.s ?? 1)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, tint.set(it.c))
    })
    m.frustumCulled = false
    scene.add(m)
    return m
  }
  const rnd = dice(41)
  const tins: { x: number; y: number; c: string }[] = []
  const bands: typeof tins = []
  const packs: { x: number; y: number; c: string; r: number }[] = []
  const jars: { x: number; y: number; c: string }[] = []
  const sweets: { x: number; y: number; z: number; c: string }[] = []
  const BAYS = [-15, -4.7, 5.7]
  LEVELS.forEach((y0, row) => {
    const y = y0 + 0.16
    BAYS.forEach((x0, bay) => {
      const kind = (row * 2 + bay) % 3
      if (kind === 0) {
        // tins in twos, one colour to a stack
        for (let k = 0; k < 7; k++) {
          const c = ['#b8382a', '#d8b878', '#2f6b7d', '#c9772e'][Math.floor(rnd() * 4)]
          for (let up = 0; up < 2; up++) {
            tins.push({ x: x0 + 0.7 + k * 1.32, y: y + 0.55 + up * 1.12, c: '#b9b3a6' })
            bands.push({ x: x0 + 0.7 + k * 1.32, y: y + 0.55 + up * 1.12, c })
          }
        }
      } else if (kind === 1) {
        for (let k = 0; k < 8; k++) packs.push({ x: x0 + 0.6 + k * 1.16, y: y + 1.05, c: ['#c7563a', '#e0c188', '#3e7c6c', '#8a4a6a', '#d49a3c'][Math.floor(rnd() * 5)], r: (rnd() - 0.5) * 0.3 })
      } else {
        for (let k = 0; k < 5; k++) {
          const x = x0 + 1 + k * 1.9
          jars.push({ x, y, c: '#d9ece4' })
          const c = ['#d8503a', '#e8b84a', '#5b9a5a', '#e58a9a'][k % 4]
          for (let n = 0; n < 16; n++) sweets.push({ x: x + (rnd() - 0.5) * 0.95, y: y + 0.24 + (n >> 2) * 0.27, z: BACK - 0.7 + (rnd() - 0.5) * 0.9, c })
        }
      }
    })
  })
  many(new THREE.CylinderGeometry(0.54, 0.54, 1.08, 20), paint('#ffffff', 0.4, { metalness: 0.3 }), tins)
  many(new THREE.CylinderGeometry(0.552, 0.552, 0.8, 20, 1, true), paint('#ffffff', 0.7), bands)
  many(new THREE.BoxGeometry(0.95, 2.05, 0.6), paint('#ffffff', 0.75, { map: wrapper(stage) }), packs)
  many(new THREE.IcosahedronGeometry(0.2, 1), paint('#ffffff', 0.5), sweets)
  const j = [[0.001, 0], [0.62, 0], [0.7, 0.1], [0.7, 1.45], [0.5, 1.7], [0.5, 1.8]].map(([x, y]) => new THREE.Vector2(x, y))
  many(new THREE.LatheGeometry(j, 24), paint('#ffffff', 0.1, { transparent: true, opacity: 0.3, envMapIntensity: 3, depthWrite: false }), jars)
  many(new THREE.CylinderGeometry(0.56, 0.56, 0.28, 24), paint('#ffffff', 0.5), jars.map((x) => ({ ...x, y: x.y + 1.92, c: '#b8382a' })))
  // the dim of the shop: everything behind the counter sits in shade
  const shade = put(new THREE.PlaneGeometry(90, 50), keep(new THREE.MeshBasicMaterial({ color: '#2a140a', transparent: true, opacity: 0.4, depthWrite: false, fog: false })), 0, 6, BACK + 1.6, false)
  shade.receiveShadow = false
  shade.renderOrder = 1

  /* the bakery's card on the counter */
  put(new THREE.PlaneGeometry(3, 2).rotateX(-Math.PI / 2), paint('#ffffff', 0.8, { map: pekaSign(stage, 600, 400) }), 0, 0.012, 4.2, false).rotation.y = -0.1

  /* an enamel bowl for each player */
  const b = [[0.001, 0.06], [0.75, 0.06], [1.15, 0.3], [1.42, 0.85], [1.5, 0.86], [1.5, 0.8], [1.24, 0.22], [0.8, 0], [0.001, 0]].map(([x, y]) => new THREE.Vector2(x, y))
  const bowl = keep(new THREE.LatheGeometry(b, 40))
  const rim = keep(new THREE.TorusGeometry(1.47, 0.045, 8, 48).rotateX(Math.PI / 2))
  for (const side of [-1, 1]) {
    const m = new THREE.Mesh(bowl, paint('#f7f2e6', 0.25, { envMapIntensity: 1.6, side: THREE.DoubleSide }))
    m.castShadow = m.receiveShadow = true
    const r = new THREE.Mesh(rim, paint(side < 0 ? '#c8452f' : '#24508f', 0.35))
    m.position.set(BOWL.x * side, 0, BOWL.z)
    r.position.set(BOWL.x * side, 0.86, BOWL.z)
    scene.add(m, r)
  }
}
