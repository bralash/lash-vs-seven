import * as THREE from 'three'
import type { Keep } from '../../../match/board3d/stage'

/* A folded goat, facing away from you (-z), with a cloth over its back in its player's colour. */
export const COLOUR = ['#ff5310', '#2450f5']
const COAT = [['#fff6e6', '#e8d6b8', '#5a3a28'], ['#8a5a3c', '#4a2c1e', '#f0e4cc']]

export function makeGoat(keep: Keep, seat: 0 | 1) {
  const paint = (c: string, more: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, flatShading: true, ...more }))
  const [coat, shade, horn] = COAT[seat].map((c) => paint(c))
  const cloth = paint(COLOUR[seat])
  const eye = paint('#17110f', { roughness: 0.3 })
  const g = new THREE.Group()
  const add = (to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    const mesh = new THREE.Mesh(keep(geo), m)
    mesh.position.set(x, y, z)
    mesh.rotation.set(rx, ry, rz)
    mesh.castShadow = mesh.receiveShadow = true
    to.add(mesh)
    return mesh
  }
  /** a box that narrows towards its front (-z) or top */
  const wedge = (w: number, h: number, d: number, front = 0.8, top = 0.85) => {
    const b = new THREE.BoxGeometry(w, h, d)
    const p = b.attributes.position
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (p.getZ(i) < 0 ? front : 1) * (p.getY(i) > 0 ? top : 1))
    b.computeVertexNormals()
    return b
  }
  const body = new THREE.Group()
  g.add(body)
  add(body, wedge(0.33, 0.27, 0.54), coat, 0, 0.36, 0.02)
  add(body, wedge(0.36, 0.22, 0.3, 0.92, 0.86), cloth, 0, 0.405, 0.06)
  for (const [x, z] of [[-0.11, -0.17], [0.11, -0.17], [-0.12, 0.21], [0.12, 0.21]]) {
    add(g, new THREE.BoxGeometry(0.075, 0.26, 0.085), shade, x, 0.13, z)
    add(g, new THREE.BoxGeometry(0.08, 0.05, 0.09), eye, x, 0.025, z)
  }
  add(body, new THREE.ConeGeometry(0.05, 0.16, 4), coat, 0, 0.53, 0.3, 0.5)
  // the neck and head turn as one
  const head = new THREE.Group()
  head.position.set(0, 0.44, -0.22)
  body.add(head)
  add(head, wedge(0.15, 0.27, 0.15, 0.9, 0.9), coat, 0, 0.09, -0.04, -0.45)
  add(head, wedge(0.19, 0.17, 0.27, 0.6), coat, 0, 0.23, -0.17, 0.25)
  add(head, new THREE.BoxGeometry(0.1, 0.08, 0.05), shade, 0, 0.175, -0.31, 0.25)
  add(head, new THREE.ConeGeometry(0.035, 0.13, 4), shade, 0, 0.09, -0.27, Math.PI)
  for (const s of [-1, 1]) {
    add(head, new THREE.ConeGeometry(0.036, 0.25, 5), horn, s * 0.055, 0.38, -0.05, 0.6, 0, -s * 0.15)
    add(head, new THREE.ConeGeometry(0.05, 0.2, 4).scale(1, 1, 0.45), shade, s * 0.16, 0.25, -0.08, 0, 0, -s * 1.85)
    add(head, new THREE.SphereGeometry(0.022, 6, 5), eye, s * 0.082, 0.26, -0.2)
  }
  return { g, body, head }
}
