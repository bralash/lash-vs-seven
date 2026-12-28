import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Stage } from '../../../match/board3d/stage'
import { pekaSign } from '../../../match/board3d/peka'

/*
 * Where checkers is played: a painted table outside a kiosk in the afternoon, cold drinks to the side, a bench
 * across from you. Nothing here moves, so it costs nothing between moves.
 */

/** the table top's height: the board and the taken pieces stand on it */
export const TABLE = -0.42
const WIDE = 19
const DEEP = 13.4
const FLOOR = -9

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

/** boards painted blue-green years ago, bare wood showing where arms have rubbed */
function planks(stage: Stage) {
  const { g, t } = stage.sheet(1536, 1088)
  const rnd = dice(11)
  const tall = 1088 / 7
  for (let p = 0; p < 7; p++) {
    const y = p * tall
    g.save()
    g.beginPath()
    g.rect(0, y, 1536, tall)
    g.clip()
    g.fillStyle = ['#2f938c', '#2a8982', '#359b93', '#2c8d86', '#329790', '#28857e', '#319089'][p]
    g.fillRect(0, y, 1536, tall)
    for (let k = 0; k < 46; k++) {
      const at = y + rnd() * tall
      g.strokeStyle = rnd() < 0.5 ? `rgba(8,60,58,${0.05 + rnd() * 0.12})` : `rgba(190,240,228,${0.04 + rnd() * 0.1})`
      g.lineWidth = 0.8 + rnd() * 2.6
      g.beginPath()
      g.moveTo(-10, at)
      g.bezierCurveTo(500, at + (rnd() - 0.5) * 16, 1000, at + (rnd() - 0.5) * 16, 1546, at + (rnd() - 0.5) * 8)
      g.stroke()
    }
    // rubbed through: along the joins, and more of it at the front edge
    for (let k = 0; k < 26 + p * 5; k++) {
      const long = 10 + rnd() ** 3 * 190
      const x = rnd() * 1536
      const edge = rnd() < 0.6 ? (rnd() < 0.5 ? 3 : tall - 5) : rnd() * tall
      g.fillStyle = rnd() < 0.7 ? 'rgba(171,118,72,.8)' : 'rgba(214,170,120,.7)'
      g.beginPath()
      g.ellipse(x, y + edge, long / 2, 1 + rnd() * 3.4, (rnd() - 0.5) * 0.03, 0, 7)
      g.fill()
    }
    g.fillStyle = 'rgba(6,34,34,.85)'
    g.fillRect(0, y, 1536, 3.5)
    g.restore()
  }
  return t
}

function paving(stage: Stage) {
  const { g, t } = stage.sheet(768)
  const rnd = dice(3)
  g.fillStyle = '#c7ab88'
  g.fillRect(0, 0, 768, 768)
  for (let k = 0; k < 3200; k++) {
    g.fillStyle = rnd() < 0.5 ? `rgba(110,78,50,${0.08 + rnd() * 0.2})` : `rgba(255,238,210,${0.08 + rnd() * 0.22})`
    g.beginPath()
    g.arc(rnd() * 768, rnd() * 768, 0.6 + rnd() ** 3 * 4, 0, 7)
    g.fill()
  }
  g.strokeStyle = 'rgba(96,66,42,.5)'
  g.lineWidth = 5
  for (let k = 0; k < 3; k++) {
    g.strokeRect(0, k * 256, 768, 256)
    for (let c = 0; c < 2; c++) g.strokeRect(c * 384 + (k % 2) * 192, k * 256, 384, 256)
  }
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(7, 7)
  return t
}

export function buildStreet(stage: Stage) {
  const { scene, keep, put } = stage
  const paint = (color: string, roughness = 0.7, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))
  stage.addSun('#ffefd0', 3.7, [-8, 16, 3], 0.72, 0.5)
  scene.add(new THREE.HemisphereLight('#d6ecff', '#c49a6c', 1.05))

  const mid = -0.1
  put(new RoundedBoxGeometry(WIDE, 0.5, DEEP, 3, 0.1), paint('#23706a', 0.6), 0, TABLE - 0.262, mid)
  put(new THREE.PlaneGeometry(WIDE - 0.16, DEEP - 0.16).rotateX(-Math.PI / 2), paint('#ffffff', 0.8, { map: planks(stage) }), 0, TABLE - 0.004, mid, false)
  const legs = paint('#1f625d', 0.7)
  for (const x of [-WIDE / 2 + 1, WIDE / 2 - 1]) for (const z of [-DEEP / 2 + 1, DEEP / 2 - 1]) put(new THREE.BoxGeometry(0.7, 8.2, 0.7), legs, x, TABLE - 4.6, z)

  put(new THREE.PlaneGeometry(120, 90).rotateX(-Math.PI / 2), paint('#ffffff', 0.95, { map: paving(stage) }), 0, FLOOR, -14, false)
  // the bench across the table
  const plank = paint('#b5793f', 0.7)
  put(new RoundedBoxGeometry(15, 0.5, 3.2, 2, 0.1), plank, 0.4, -4.6, -11.4)
  for (const x of [-5.6, 6.4]) put(new THREE.BoxGeometry(0.7, 4.2, 2.6), plank, x, -6.9, -11.4)
  // the kiosk behind: yellow above, deep blue below, a hatch with its shutter propped open
  put(new THREE.BoxGeometry(70, 26, 1), paint('#f2b83c', 0.85), 0, 6, -23, false)
  put(new THREE.BoxGeometry(70, 6.4, 1.1), paint('#24508f', 0.8), 0, FLOOR + 3.2, -22.95, false)
  put(new THREE.BoxGeometry(13, 6, 0.4), paint('#3a2417', 0.9), 3, 4.6, -22.4, false)
  put(new THREE.BoxGeometry(14, 0.3, 5), paint('#c8452f', 0.7), 3, 8.4, -20.2).rotation.x = 0.35
  put(new THREE.BoxGeometry(14, 0.35, 1.8), plank, 3, 1.5, -21.8)

  /* the bakery's card, left on the table */
  put(new THREE.PlaneGeometry(1.8, 1.2).rotateX(-Math.PI / 2), paint('#ffffff', 0.8, { map: pekaSign(stage, 720, 480) }), -3.4, TABLE + 0.012, 5.2, false).rotation.y = 0.12

  /* cold drinks: bottles off to the sides, their caps left lying about */
  const p = new THREE.Path()
  p.moveTo(0.001, 0)
  p.lineTo(0.46, 0)
  p.quadraticCurveTo(0.53, 0.02, 0.53, 0.12)
  p.lineTo(0.5, 0.75)
  p.quadraticCurveTo(0.44, 1.05, 0.5, 1.35)
  p.lineTo(0.52, 1.75)
  p.bezierCurveTo(0.52, 2.2, 0.22, 2.3, 0.19, 2.85)
  p.lineTo(0.2, 3.2)
  p.lineTo(0.15, 3.22)
  p.lineTo(0.14, 3)
  const glass = keep(new THREE.LatheGeometry(p.getPoints(10), 30))
  const label = keep(new THREE.CylinderGeometry(0.512, 0.505, 0.5, 30, 1, true))
  const bottle = (x: number, z: number, drink: string, band: string) => {
    const m = new THREE.Mesh(glass, paint(drink, 0.12, { envMapIntensity: 3.2, side: THREE.DoubleSide }))
    m.position.set(x, TABLE, z)
    m.castShadow = true
    const l = new THREE.Mesh(label, paint(band, 0.6))
    l.position.set(x, TABLE + 1.42, z)
    scene.add(m, l)
  }
  bottle(-6.7, -3.6, '#e0701c', '#fff3dc')
  bottle(6.9, -4.3, '#7a2a14', '#e6392b')
  bottle(8.1, -3.5, '#3f8f4a', '#fff3dc')
  const star = new THREE.Shape()
  for (let k = 0; k < 42; k++) star.lineTo(Math.cos((k / 42) * Math.PI * 2) * (k % 2 ? 0.27 : 0.3), Math.sin((k / 42) * Math.PI * 2) * (k % 2 ? 0.27 : 0.3))
  const cap = keep(new THREE.ExtrudeGeometry(star, { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.05, bevelSegments: 2 }).rotateX(-Math.PI / 2))
  for (const [x, z, c, up] of [[-5.9, -1.1, '#e6392b', 1], [-6.9, 0.3, '#f4c534', 1], [-6.2, 2.4, '#e9e4d8', 0], [6.1, -1.6, '#2c62c9', 1], [6.8, 1.5, '#e6392b', 1], [5.9, 3.4, '#f08a24', 1], [7.7, 2.7, '#3f9b57', 0]] as const) {
    const m = new THREE.Mesh(cap, paint(c, 0.32, { metalness: 0.35, envMapIntensity: 2 }))
    m.position.set(x, TABLE + 0.04, z)
    m.rotation.set(up ? 0 : 0.18, x * 3, 0)
    m.castShadow = m.receiveShadow = true
    scene.add(m)
  }
  // a tin plate of groundnuts
  const plate = new THREE.Path()
  plate.moveTo(0.001, 0.05)
  plate.lineTo(0.95, 0.05)
  plate.quadraticCurveTo(1.2, 0.1, 1.34, 0.27)
  plate.lineTo(1.38, 0.24)
  plate.quadraticCurveTo(1.22, 0.03, 0.95, 0)
  put(new THREE.LatheGeometry(plate.getPoints(8), 40), paint('#f4efe4', 0.28, { envMapIntensity: 2, side: THREE.DoubleSide }), -7.5, TABLE, 4.1)
  const rnd = dice(29)
  const nuts = keep(new THREE.InstancedMesh(keep(new THREE.SphereGeometry(0.13, 10, 8).scale(1.3, 0.85, 0.9)), paint('#ffffff', 0.6), 60))
  const o = new THREE.Object3D()
  const tint = new THREE.Color()
  for (let k = 0; k < 60; k++) {
    const a = rnd() * 6.3
    const r = Math.sqrt(rnd()) * 0.85
    o.position.set(-7.5 + Math.cos(a) * r, TABLE + 0.16 + (0.85 - r) * 0.3 * rnd() + (k % 3) * 0.05, 4.1 + Math.sin(a) * r)
    o.rotation.set(rnd() * 0.6, rnd() * 6.3, rnd() * 0.6)
    o.updateMatrix()
    nuts.setMatrixAt(k, o.matrix)
    nuts.setColorAt(k, tint.set(['#b4683a', '#a3552c', '#c98352', '#8f4626'][k % 4]))
  }
  nuts.castShadow = nuts.receiveShadow = true
  scene.add(nuts)
}
