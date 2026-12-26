import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/*
 * Paper folding: solids built from flat, plainly coloured faces, joined into one mesh. The colour is on the
 * faces themselves, so everything folded in a scene can share one material.
 */

export type Point = [number, number, number]

/** gives every face of a ready-made solid one colour, and drops what folded paper has no use for */
export function tinted(geo: THREE.BufferGeometry, color: string) {
  const g = geo.index ? geo.toNonIndexed() : geo
  const c = new THREE.Color(color)
  const n = g.attributes.position.count
  const at = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) at.set([c.r, c.g, c.b], i * 3)
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k)
  g.setAttribute('color', new THREE.BufferAttribute(at, 3))
  return g
}

/** loose faces: every three points a triangle */
export const faces = (points: Point[], color: string) => tinted(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(points.flat()), 3)), color)

export const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string, turn = 0) => tinted(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y + h / 2, z), color)

/** a post with flat sides: `r2` is its width at the top */
export const post = (r: number, r2: number, h: number, sides: number, x: number, y: number, z: number, color: string) => tinted(new THREE.CylinderGeometry(r2, r, h, sides).rotateY(Math.PI / sides).translate(x, y + h / 2, z), color)

export const join = (parts: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(parts)
  parts.forEach((p) => p.dispose())
  g.computeVertexNormals()
  return g
}

/** the one material folded things share */
export const paper = (color = '#ffffff') => new THREE.MeshStandardMaterial({ color, vertexColors: true, flatShading: true, roughness: 0.85, side: THREE.DoubleSide })
