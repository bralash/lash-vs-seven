import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/*
 * Where the game is played: a walnut table in a dim room, a reading lamp at the far end, an empty chair
 * across from you. Nothing here moves, so it costs nothing between moves.
 */

/** the table top's height: the board stands on it */
export const TABLE = -0.5
const FAR = -10.6
const WIDE = 40
const DEEP = 27

type Keep = <T extends { dispose(): void }>(x: T) => T

function walnut(keep: Keep, anisotropy: number) {
  const c = document.createElement('canvas')
  c.width = 1536
  c.height = 1024
  const g = c.getContext('2d')!
  // the same table every time: a tiny seeded random
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const planks = 6
  const tall = c.height / planks
  for (let p = 0; p < planks; p++) {
    const y = p * tall
    g.save()
    g.beginPath()
    g.rect(0, y, c.width, tall)
    g.clip()
    g.fillStyle = ['#5d3a22', '#6a4328', '#54331d', '#64402a', '#5a3820', '#704a2d'][p]
    g.fillRect(0, y, c.width, tall)
    for (let k = 0; k < 90; k++) {
      const at = y + rnd() * tall
      const bend = (rnd() - 0.5) * 26
      g.strokeStyle = rnd() < 0.6 ? `rgba(28,14,6,${0.05 + rnd() * 0.17})` : `rgba(190,130,80,${0.03 + rnd() * 0.08})`
      g.lineWidth = 0.6 + rnd() * 2.6
      g.beginPath()
      g.moveTo(-10, at)
      g.bezierCurveTo(c.width * 0.3, at + bend, c.width * 0.6, at - bend, c.width + 10, at + bend * 0.5)
      g.stroke()
    }
    g.fillStyle = 'rgba(12,6,2,.75)'
    g.fillRect(0, y, c.width, 2.5)
    g.restore()
  }
  const t = keep(new THREE.CanvasTexture(c))
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = anisotropy
  return t
}

export function buildRoom(scene: THREE.Scene, keep: Keep, anisotropy: number) {
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, shadow = true) => {
    const m = new THREE.Mesh(keep(geo), mat)
    m.position.set(x, y, z)
    m.castShadow = shadow
    m.receiveShadow = true
    scene.add(m)
    return m
  }
  const wood = keep(new THREE.MeshStandardMaterial({ map: walnut(keep, anisotropy), color: '#b9a698', roughness: 0.66 }))
  const edge = keep(new THREE.MeshStandardMaterial({ color: '#4a2d1a', roughness: 0.5 }))
  const brass = keep(new THREE.MeshStandardMaterial({ color: '#b98a3c', roughness: 0.28, metalness: 0.85 }))

  const mid = FAR + DEEP / 2
  put(new THREE.PlaneGeometry(WIDE, DEEP).rotateX(-Math.PI / 2), wood, 0, TABLE, mid, false)
  put(new RoundedBoxGeometry(WIDE + 0.3, 0.9, DEEP + 0.3, 3, 0.2), edge, 0, TABLE - 0.47, mid, false)

  // across the table: an empty chair, just out of the light
  const leather = keep(new THREE.MeshStandardMaterial({ color: '#4d1f1a', roughness: 0.55 }))
  put(new RoundedBoxGeometry(6.4, 5, 1, 4, 0.45), leather, 0.6, -1.6, FAR - 3.1, false).rotation.x = -0.14
  for (const x of [-1.9, 0.6, 3.1]) for (const y of [-0.6, 0.35]) put(new THREE.SphereGeometry(0.12, 10, 8), brass, x, y, FAR - 2.62 - y * 0.12, false)
  // the floor, far below
  put(new THREE.PlaneGeometry(90, 60).rotateX(-Math.PI / 2), keep(new THREE.MeshStandardMaterial({ color: '#2a1c14', roughness: 0.95 })), 0, -11, -14, false)

  // a banker's lamp
  const lx = -6.3
  const lz = -8
  put(new THREE.CylinderGeometry(0.95, 1.05, 0.22, 28), brass, lx, TABLE + 0.11, lz)
  put(new THREE.CylinderGeometry(0.09, 0.12, 2.9, 12), brass, lx, TABLE + 1.6, lz)
  const shade = keep(new THREE.MeshStandardMaterial({ color: '#0f5a3c', roughness: 0.2, emissive: '#1c8a55', emissiveIntensity: 0.55, side: THREE.DoubleSide }))
  put(new THREE.CylinderGeometry(0.85, 0.85, 3.2, 28, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), shade, lx, TABLE + 2.75, lz, false)
  const bulb = new THREE.PointLight('#ffc27a', 34, 17, 1.7)
  bulb.position.set(lx, TABLE + 2.3, lz + 0.5)
  scene.add(bulb)

  // for wider screens: a cup of tea on one side, a couple of books on the other
  const cup = keep(new THREE.MeshStandardMaterial({ color: '#e9dfcf', roughness: 0.35 }))
  const p = new THREE.Path()
  p.moveTo(0.001, 0.05)
  p.lineTo(0.42, 0.05)
  p.bezierCurveTo(0.72, 0.12, 0.82, 0.55, 0.86, 1.05)
  p.lineTo(0.8, 1.07)
  p.bezierCurveTo(0.76, 0.6, 0.66, 0.2, 0.4, 0.14)
  put(new THREE.LatheGeometry(p.getPoints(10), 36), cup, 8.2, TABLE + 0.08, -2.6)
  put(new THREE.CylinderGeometry(1.35, 1, 0.12, 36), cup, 8.2, TABLE + 0.06, -2.6)
  put(new THREE.CircleGeometry(0.76, 32).rotateX(-Math.PI / 2), keep(new THREE.MeshStandardMaterial({ color: '#5a2410', roughness: 0.08 })), 8.2, TABLE + 0.92, -2.6, false)
  put(new THREE.TorusGeometry(0.3, 0.07, 10, 24), cup, 9.2, TABLE + 0.66, -2.6)
  const book = (color: string, w: number, d: number, y: number, turn: number) => {
    put(new RoundedBoxGeometry(w, 0.52, d, 2, 0.06), keep(new THREE.MeshStandardMaterial({ color, roughness: 0.7 })), -8.6, TABLE + 0.27 + y, 1.2).rotation.y = turn
  }
  book('#23405c', 3.4, 4.6, 0, 0.16)
  book('#7a2b22', 3, 4.1, 0.53, -0.1)
}
