import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Stage } from '../../../match/board3d/stage'

/*
 * Where Quoridor is played: a plot somebody has started building on. Red earth, paving laid out in the middle,
 * a vegetable bed at either end, blocks stacked and waiting. Nothing here moves.
 */

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

function earth(stage: Stage) {
  const { g, t } = stage.sheet(1024)
  const rnd = dice(5)
  g.fillStyle = '#c4683a'
  g.fillRect(0, 0, 1024, 1024)
  for (let k = 0; k < 90; k++) {
    const x = rnd() * 1024
    const y = rnd() * 1024
    const r = 60 + rnd() * 150
    const s = g.createRadialGradient(x, y, 0, x, y, r)
    s.addColorStop(0, rnd() < 0.5 ? 'rgba(226,140,86,.26)' : 'rgba(140,62,30,.2)')
    s.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = s
    // round the edges too, so the pattern has no seam where it repeats
    for (const a of [-1024, 0, 1024])
      for (const b of [-1024, 0, 1024]) {
        g.setTransform(1, 0, 0, 1, a, b)
        g.fillRect(x - r, y - r, r * 2, r * 2)
      }
    g.resetTransform()
  }
  for (let k = 0; k < 4200; k++) {
    g.fillStyle = rnd() < 0.55 ? `rgba(110,44,20,${0.1 + rnd() * 0.25})` : `rgba(246,190,140,${0.1 + rnd() * 0.3})`
    g.beginPath()
    g.arc(rnd() * 1024, rnd() * 1024, 0.5 + rnd() ** 6 * 3.6, 0, 7)
    g.fill()
  }
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(7, 7)
  return t
}

/** one wall, 1.8 long: two courses of sandcrete blocks, the joints showing */
export function wallShape() {
  const blocks: THREE.BufferGeometry[] = []
  const course = (y: number, ends: number[]) => {
    for (let k = 0; k + 1 < ends.length; k++) {
      const w = ends[k + 1] - ends[k] - 0.02
      blocks.push(new THREE.BoxGeometry(w, 0.21, 0.17).translate((ends[k] + ends[k + 1]) / 2, y, 0))
    }
  }
  course(0.105, [-0.9, -0.3, 0.3, 0.9])
  course(0.33, [-0.9, -0.6, 0, 0.6, 0.9])
  const all = mergeGeometries(blocks)
  blocks.forEach((b) => b.dispose())
  return all
}

export function buildPlot(stage: Stage, n: number) {
  const { scene, keep } = stage
  const BED = n / 2 + 0.55
  /** round a smaller board everything stands closer in: across, and back */
  const less = (9 - n) / 2
  const inX = (x: number) => x - Math.sign(x) * less
  const inZ = (z: number) => (z < -5.2 ? z + less : z)
  const put: Stage['put'] = (geo, m, x = 0, y = 0, z = 0, casts) => stage.put(geo, m, z > -11 ? inX(x) : x, y, inZ(z), casts)
  const rnd = dice(17)
  const paint = (color: string, roughness = 0.9, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))
  stage.addSun('#ffe2b0', 3.9, [-9, 15, -3], 0.75, 0.5)
  scene.add(new THREE.HemisphereLight('#cfe6ff', '#c9713f', 1.15))
  put(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), paint('#ffffff', 1, { map: earth(stage) }), 0, -0.13, -12, false)
  // the sand the paving is laid in
  put(new THREE.BoxGeometry(n + 0.3, 0.12, n + 0.3), paint('#8d4a2b', 1), 0, -0.075, 0)

  /* vegetable beds: dark soil, two rows of leaves */
  const o = new THREE.Object3D()
  const tint = new THREE.Color()
  const leaf = keep(new THREE.SphereGeometry(0.15, 5, 3, 0, Math.PI * 2, 0, 1.5).scale(1, 0.75, 0.62).translate(0.1, 0, 0))
  const ROW = n * 2 + 1
  const greens = keep(new THREE.InstancedMesh(leaf, paint('#ffffff', 0.75, { flatShading: true }), 2 * ROW * 5))
  let l5 = 0
  for (const s of [-1, 1]) {
    stage.put(new THREE.BoxGeometry(n + 0.3, 0.16, 0.84), paint('#5b2f1c', 1), 0, -0.05, s * BED)
    for (let k = 0; k < ROW; k++) {
      const x = (k - n) * 0.49 + (rnd() - 0.5) * 0.1
      const z = s * BED + (k % 2 ? 0.17 : -0.17)
      const size = 0.95 + rnd() * 0.35
      const turn = rnd() * 6
      for (let l = 0; l < 5; l++) {
        o.position.set(x, 0.05 + (l === 4 ? 0.07 : 0), z)
        o.rotation.set(0, turn + (l * Math.PI) / 2, l === 4 ? 0.9 : 0.35)
        o.scale.setScalar(l === 4 ? size * 0.7 : size)
        o.updateMatrix()
        greens.setMatrixAt(l5, o.matrix)
        greens.setColorAt(l5++, tint.set(['#4f9a3a', '#68b34a', '#3f8536', '#7cc257', '#9bd36c'][l]))
      }
    }
  }
  greens.castShadow = greens.receiveShadow = true
  scene.add(greens)

  /* the house so far, across the back: grey blocks, a doorway, rods standing out of the pillars */
  const grey = paint('#a9a096')
  const dark = paint('#8f877e')
  const rod = paint('#7a3a22', 0.7)
  const wall = (x: number, z: number, w: number, h: number, m = grey) => put(new THREE.BoxGeometry(w, h, 0.5), m, x, h / 2 - 0.13, z)
  wall(-7.4, -11.5, 6, 3)
  wall(-1.6, -11.5, 2.6, 1.9)
  wall(3.8, -11.5, 4.6, 2.5)
  wall(9.6, -11.5, 5, 3.3)
  for (const x of [-10.3, -4.4, -0.3, 1.5, 6.1, 12]) {
    put(new THREE.BoxGeometry(0.66, 3.7, 0.66), dark, x, 1.7, -11.45)
    for (const [a, b] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) put(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 5), rod, x + a, 4, -11.45 + b)
  }
  /* sand and stones tipped out, spare blocks, bags of cement, a barrow's plank */
  const heap = (x: number, z: number, r: number, h: number, c: string) => put(new THREE.ConeGeometry(r, h, 11, 2).translate(0, h / 2 - 0.15, 0), paint(c, 1, { flatShading: true }), x, 0, z)
  heap(-7.6, -6.6, 1.9, 1.5, '#e2bd84')
  heap(8.3, -7.6, 1.6, 1.15, '#8d8780')
  const block = keep(new THREE.BoxGeometry(0.62, 0.3, 0.3))
  const pile = (x: number, z: number, cols: number, rows: number) => {
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const m = new THREE.Mesh(block, (r + c) % 3 ? grey : dark)
        m.position.set(inX(x) + (c - (cols - 1) / 2) * 0.65 + (r % 2) * 0.05, 0.02 + r * 0.31, z)
        m.castShadow = m.receiveShadow = true
        scene.add(m)
      }
  }
  pile(-7, -2.4, 3, 4)
  pile(-6.8, -2, 2, 2)
  pile(7.2, 1.5, 3, 3)
  for (const [x, y, z, a] of [[7.1, 0.1, -3.6, 0.1], [7.25, 0.42, -3.6, -0.1], [7.9, 0.1, -2.7, 1.2]] as const) {
    const m = put(new THREE.SphereGeometry(0.5, 9, 6).scale(1.25, 0.34, 0.8), paint('#e6dcc6', 0.95), x, y, z)
    m.rotation.y = a
  }
  put(new THREE.BoxGeometry(3.6, 0.09, 0.5), paint('#c18a50'), -7.2, -0.06, 3.4).rotation.y = 1.25
  /* a young pawpaw tree by the gate */
  put(new THREE.CylinderGeometry(0.13, 0.2, 3.4, 7), paint('#9a8a68'), 7.6, 1.6, -5.6)
  const frond = keep(new THREE.ConeGeometry(0.42, 1.7, 4).rotateZ(-Math.PI / 2).translate(0.9, 0, 0).scale(1, 0.22, 1))
  const green = paint('#4e9440', 0.8, { flatShading: true })
  for (let k = 0; k < 8; k++) {
    const m = new THREE.Mesh(frond, green)
    m.position.set(inX(7.6), 3.3 + (k % 2) * 0.2, inZ(-5.6))
    m.rotation.set(0, (k / 8) * 6.28, k % 2 ? 0.28 : -0.32)
    m.castShadow = true
    scene.add(m)
  }
}
