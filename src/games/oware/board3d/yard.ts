import * as THREE from 'three'
import type { Stage } from '../../../match/board3d/stage'

/*
 * Where oware is played: on a raffia mat in the shade of a big tree, red earth all round, an empty stool
 * across from you. Nothing here moves, so it costs nothing between moves.
 */

/** the ground's height: the board and the bowls stand on the mat just above it */
export const GROUND = -0.86
export const MAT = GROUND + 0.05

/** the same yard every time: a tiny seeded random */
function dice(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

/** sunlight through leaves: mostly clear over the board, broken up towards the edges */
function leafShade(stage: Stage) {
  const { g, t } = stage.sheet(192)
  const rnd = dice(41)
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 192, 192)
  for (let k = 0; k < 520; k++) {
    const x = rnd() * 192
    const y = rnd() * 192
    const out = Math.hypot(x - 96, y - 100) / 96
    if (rnd() > out * 1.15 - 0.12) continue
    g.save()
    g.translate(x, y)
    g.rotate(rnd() * 6.3)
    g.fillStyle = `rgba(38,34,30,${0.35 + rnd() * 0.4})`
    g.beginPath()
    g.ellipse(0, 0, 3 + rnd() * 6, 1.6 + rnd() * 2.4, 0, 0, 7)
    g.fill()
    g.restore()
  }
  t.colorSpace = THREE.NoColorSpace
  return t
}

function earth(stage: Stage) {
  const { g, t } = stage.sheet(1024)
  const rnd = dice(5)
  g.fillStyle = '#a9623b'
  g.fillRect(0, 0, 1024, 1024)
  // broad patches, then grit
  for (let k = 0; k < 70; k++) {
    const x = rnd() * 1024
    const y = rnd() * 1024
    const r = 60 + rnd() * 170
    const f = g.createRadialGradient(x, y, 0, x, y, r)
    const c = rnd() < 0.5 ? '92,46,24' : '205,138,92'
    f.addColorStop(0, `rgba(${c},.2)`)
    f.addColorStop(1, `rgba(${c},0)`)
    g.fillStyle = f
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  for (let k = 0; k < 5200; k++) {
    g.fillStyle = rnd() < 0.55 ? `rgba(74,34,16,${0.12 + rnd() * 0.3})` : `rgba(236,184,140,${0.1 + rnd() * 0.3})`
    g.beginPath()
    g.arc(rnd() * 1024, rnd() * 1024, 0.5 + rnd() ** 4 * 4.5, 0, 7)
    g.fill()
  }
  t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping
  t.repeat.set(3, 3)
  return t
}

/** raffia, woven over and under, with dyed bands at both ends */
function weave(stage: Stage) {
  const W = 1280
  const H = 960
  const { g, t } = stage.sheet(W, H)
  const rnd = dice(9)
  const s = 10
  for (let r = 0; r < H / s; r++)
    for (let c = 0; c < W / s; c++) {
      const over = (r + (c >> 1)) % 2 === 0
      const end = Math.min(c, W / s - 1 - c)
      const dyed = (end > 5 && end < 9) || (end > 12 && end < 14) ? '#7e2f24' : end > 9 && end < 12 ? '#2f3a37' : ''
      const k = 0.86 + rnd() * 0.18
      g.fillStyle = dyed && over ? dyed : `rgb(${218 * k | 0},${184 * k | 0},${124 * k | 0})`
      g.fillRect(c * s, r * s, s, s)
      g.fillStyle = over ? 'rgba(255,240,205,.22)' : 'rgba(70,40,14,.24)'
      if (over) g.fillRect(c * s, r * s + 1, s, 3)
      else g.fillRect(c * s, r * s, 3, s)
      g.fillStyle = 'rgba(60,34,12,.3)'
      g.fillRect(c * s, r * s + s - 1.5, s, 1.5)
    }
  return t
}

export function buildYard(stage: Stage) {
  const { scene, keep, put } = stage
  const rnd = dice(17)
  const paint = (color: string, roughness = 0.85, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))

  const sun = stage.addSun('#ffe9c4', 5.2, [-7, 17, 4], 0.72, 0.6)
  sun.map = leafShade(stage)
  scene.add(new THREE.HemisphereLight('#dff0ff', '#a4633c', 1.05))

  put(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), paint('#ffffff', 0.97, { map: earth(stage) }), 0, GROUND, -8, false)

  const mat = put(new THREE.BoxGeometry(11.6, 0.05, 8.8), paint('#ffffff', 0.9, { map: weave(stage) }), 0.1, GROUND + 0.025, 0)
  mat.rotation.y = 0.045

  // the tree: a wide trunk past the far side of the mat, its roots running out over the earth
  const bark = paint('#7a5334', 0.95)
  const trunk = new THREE.CylinderGeometry(1.7, 2.5, 9, 40, 12)
  const at = trunk.attributes.position
  for (let i = 0; i < at.count; i++) {
    const a = Math.atan2(at.getZ(i), at.getX(i))
    const k = 1 + 0.12 * Math.sin(a * 5) + 0.05 * Math.sin(a * 9 + at.getY(i))
    at.setX(i, at.getX(i) * k)
    at.setZ(i, at.getZ(i) * k)
  }
  trunk.computeVertexNormals()
  put(trunk, bark, 3.4, GROUND + 4.2, -9.6)
  for (const [turn, long, thick] of [[2.5, 5.2, 0.5], [1.75, 3.6, 0.55], [1.05, 4.6, 0.42], [0.35, 4, 0.5], [3.2, 5, 0.42]]) {
    const pts = Array.from({ length: 6 }, (_, k) => {
      const d = 1.3 + (long * k) / 5
      const w = turn + Math.sin(k * 1.7 + turn * 3) * 0.13
      return new THREE.Vector3(3.4 + Math.cos(w) * d, GROUND + 0.34 - k * 0.1, -9.6 + Math.sin(w) * d)
    })
    const line = new THREE.CatmullRomCurve3(pts)
    const root = new THREE.TubeGeometry(line, 24, thick, 9)
    // thinner and thinner until it's under the earth
    const v = root.attributes.position
    for (let i = 0; i < v.count; i++) {
      const u = Math.floor(i / 10) / 24
      const c = line.getPointAt(u)
      const k = 1.15 - u * 0.95
      v.setXYZ(i, c.x + (v.getX(i) - c.x) * k, c.y + (v.getY(i) - c.y) * k, c.z + (v.getZ(i) - c.z) * k)
    }
    root.computeVertexNormals()
    put(root, bark)
  }

  // an empty stool across the mat, its seat curved up at both ends
  const wood = paint('#8a5a34', 0.6)
  const dark = paint('#5b3820', 0.7)
  const curve = new THREE.Shape()
  curve.moveTo(-1.5, 0.42)
  curve.quadraticCurveTo(0, -0.2, 1.5, 0.42)
  curve.lineTo(1.5, 0.66)
  curve.quadraticCurveTo(0, 0.06, -1.5, 0.66)
  curve.closePath()
  const stool = new THREE.Group()
  const part = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const p = put(geo, m, x, y, z)
    stool.add(p)
  }
  part(new THREE.ExtrudeGeometry(curve, { depth: 1.3, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 14 }), wood, 0, 0.95, -0.65)
  part(new THREE.CylinderGeometry(0.36, 0.36, 1, 18), dark, 0, 0.6, 0)
  for (const x of [-0.95, 0.95]) for (const z of [-0.4, 0.4]) part(new THREE.CylinderGeometry(0.1, 0.12, 1.1, 10), wood, x, 0.65, z)
  part(new THREE.BoxGeometry(2.5, 0.16, 1.3), wood, 0, 0.08, 0)
  stool.position.set(-2.6, GROUND, -6.9)
  stool.rotation.y = 0.2
  scene.add(stool)

  // fallen leaves, and a few mangoes for the wider screens
  const leaf = new THREE.Shape()
  leaf.moveTo(-0.34, 0)
  leaf.quadraticCurveTo(0, 0.2, 0.34, 0)
  leaf.quadraticCurveTo(0, -0.2, -0.34, 0)
  const shape = keep(new THREE.ShapeGeometry(leaf, 6).rotateX(-Math.PI / 2))
  const leaves = keep(new THREE.InstancedMesh(shape, paint('#ffffff', 0.8, { side: THREE.DoubleSide }), 90))
  const o = new THREE.Object3D()
  const tint = new THREE.Color()
  let n = 0
  while (n < 90) {
    const x = (rnd() - 0.5) * 34
    const z = -12 + rnd() * 21
    // none under the board or in the bowls
    if (Math.abs(x) < 4.6 && Math.abs(z) < 4.3) {
      if (rnd() > 0.02) continue
    }
    o.position.set(x, MAT + 0.03 + rnd() * 0.03, z)
    o.rotation.set((rnd() - 0.5) * 0.5, rnd() * 6.3, (rnd() - 0.5) * 0.5)
    o.scale.setScalar(0.7 + rnd() * 0.7)
    o.updateMatrix()
    leaves.setMatrixAt(n, o.matrix)
    leaves.setColorAt(n, tint.set(['#7d8a35', '#b98a32', '#8c5a26', '#5f7a34', '#c7a64a'][Math.floor(rnd() * 5)]))
    n++
  }
  leaves.castShadow = leaves.receiveShadow = true
  scene.add(leaves)
  const mango = new THREE.SphereGeometry(0.44, 22, 16).scale(1.2, 0.92, 0.95)
  for (const [x, z, c, r] of [[7.6, -0.9, '#e79a2c', 0.4], [8.5, -0.2, '#d8662f', 1.9], [7.9, 0.45, '#8aa03a', 2.8]] as const) put(mango.clone(), paint(c, 0.42), x, GROUND + 0.4, z).rotation.y = r
  mango.dispose()
}
