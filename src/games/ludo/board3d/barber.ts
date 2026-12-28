import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Stage } from '../../../match/board3d/stage'
import { PEKA_RED, pekaSign } from '../../../match/board3d/peka'

/*
 * Where Ludo is played: a barbershop, while you wait for your cut. The board lies on a low table between the
 * chairs; clippers, combs and powder at the back of it, a chequered floor with hair on it, the barber's chair and
 * mirror behind. Nothing here moves.
 */

const TABLE = -0.75
const FLOOR = -8
const BACK = -25

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

function floorTiles(stage: Stage) {
  const { g, t } = stage.sheet(1024)
  const rnd = dice(7)
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++) {
      g.fillStyle = (r + c) % 2 ? '#e9dfca' : '#4f8f86'
      g.fillRect(c * 256, r * 256, 256, 256)
    }
  for (let k = 0; k < 2600; k++) {
    g.fillStyle = rnd() < 0.5 ? `rgba(30,40,38,${rnd() * 0.16})` : `rgba(255,255,255,${rnd() * 0.18})`
    g.beginPath()
    g.arc(rnd() * 1024, rnd() * 1024, 1 + rnd() ** 3 * 5, 0, 7)
    g.fill()
  }
  g.strokeStyle = 'rgba(48,44,38,.45)'
  g.lineWidth = 5
  for (let k = 0; k < 5; k++) {
    g.beginPath()
    g.moveTo(k * 256, 0)
    g.lineTo(k * 256, 1024)
    g.moveTo(0, k * 256)
    g.lineTo(1024, k * 256)
    g.stroke()
  }
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(7, 7)
  return t
}

function tableTop(stage: Stage) {
  const { g, t } = stage.sheet(1024)
  const rnd = dice(23)
  for (let p = 0; p < 6; p++) {
    const w = 1024 / 6
    g.save()
    g.beginPath()
    g.rect(p * w, 0, w, 1024)
    g.clip()
    g.fillStyle = ['#8a4b2a', '#94522f', '#854627', '#985632', '#8c4d2b', '#91502d'][p]
    g.fillRect(p * w, 0, w, 1024)
    for (let k = 0; k < 44; k++) {
      const x = (p + rnd()) * w
      g.strokeStyle = rnd() < 0.6 ? `rgba(50,20,8,${0.05 + rnd() * 0.16})` : `rgba(255,196,140,${0.04 + rnd() * 0.1})`
      g.lineWidth = 0.8 + rnd() * 3
      g.beginPath()
      g.moveTo(x, -10)
      g.bezierCurveTo(x + (rnd() - 0.5) * 22, 340, x + (rnd() - 0.5) * 22, 700, x + (rnd() - 0.5) * 12, 1034)
      g.stroke()
    }
    g.fillStyle = 'rgba(30,12,4,.7)'
    g.fillRect(p * w, 0, 3, 1024)
    g.restore()
  }
  return t
}

/** the painted board every barber has up: heads in three cuts */
function stylesSign(stage: Stage) {
  const { g, t } = stage.sheet(1024, 512)
  g.fillStyle = '#fff3d6'
  g.fillRect(0, 0, 1024, 512)
  g.fillStyle = '#d8392b'
  g.fillRect(0, 0, 1024, 104)
  g.fillStyle = '#fff3d6'
  g.font = '72px "Bowlby One"'
  g.textAlign = 'center'
  g.fillText('SIX SIX BARBERS', 512, 78)
  const cuts = [(x: number) => g.ellipse(x, 226, 82, 62, 0, Math.PI, 0), (x: number) => g.rect(x - 74, 142, 148, 84), (x: number) => g.ellipse(x, 214, 108, 92, 0, 0, 7)]
  cuts.forEach((cut, k) => {
    const x = 180 + k * 332
    g.fillStyle = ['#ffc93c', '#8fc7e8', '#8fd0a0'][k]
    g.fillRect(x - 145, 124, 290, 366)
    g.fillStyle = '#191310'
    g.beginPath()
    cut(x)
    g.fill()
    g.fillStyle = ['#7a4a2e', '#5f3823', '#8b5636'][k]
    g.beginPath()
    g.ellipse(x, 290, 72, 98, 0, 0, 7)
    g.fill()
    g.fillRect(x - 32, 370, 64, 70)
    g.fillStyle = ['#2450f5', '#fff', '#d8392b'][k]
    g.beginPath()
    g.ellipse(x, 490, 122, 66, 0, Math.PI, 0)
    g.fill()
    g.fillStyle = '#191310'
    for (const s of [-1, 1]) {
      g.beginPath()
      g.arc(x + s * 27, 282, 7, 0, 7)
      g.fill()
      g.fillRect(x + s * 27 - 15, 258, 30, 7)
    }
    g.fillRect(x - 21, 336, 42, 7)
    g.beginPath()
    g.rect(x - 72, 214 + (k === 1 ? 8 : 0), 144, 14)
    g.fill()
  })
  return t
}

export function buildBarber(stage: Stage) {
  const { scene, keep, put } = stage
  const paint = (color: string, roughness = 0.75, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))
  // daylight through the open door on the left, and the room's own light
  stage.addSun('#ffe9c8', 2.9, [-9, 21, 5], 0.74, 0.6)
  scene.add(new THREE.HemisphereLight('#e6f1ff', '#b98a62', 0.95))

  /* the table */
  put(new RoundedBoxGeometry(20.5, 0.6, 21.5, 3, 0.2), paint('#6d3920', 0.6), 0, TABLE - 0.31, -0.9)
  put(new THREE.PlaneGeometry(20.1, 21.1).rotateX(-Math.PI / 2), paint('#ffffff', 0.55, { map: tableTop(stage) }), 0, TABLE, -0.9, false)
  put(new THREE.PlaneGeometry(150, 90).rotateX(-Math.PI / 2), paint('#ffffff', 0.5, { map: floorTiles(stage) }), 0, FLOOR, 2, false)

  /* the back wall: two paints, the sign, a mirror with a shelf */
  put(new THREE.BoxGeometry(90, 30, 1), paint('#f6d9a4', 0.95), 0, FLOOR + 15, BACK, false)
  put(new THREE.BoxGeometry(90, 7, 1.1), paint('#1d7f86', 0.8), 0, FLOOR + 3.5, BACK + 0.03, false)
  put(new THREE.BoxGeometry(12.6, 6.6, 0.3), paint('#7c4526'), -7.4, 3.4, BACK + 0.7)
  put(new THREE.PlaneGeometry(12, 6), paint('#ffffff', 0.8, { map: stylesSign(stage) }), -7.4, 3.4, BACK + 0.9, false)
  // the bakery's poster, under the sign
  put(new THREE.BoxGeometry(7.6, 5.4, 0.2), paint(PEKA_RED), -6.6, FLOOR + 3.6, BACK + 0.7)
  put(new THREE.PlaneGeometry(7.2, 5), paint('#ffffff', 0.8, { map: pekaSign(stage, 720, 500) }), -6.6, FLOOR + 3.6, BACK + 0.82, false)
  put(new THREE.BoxGeometry(9, 9, 0.4), paint('#7c4526'), 8, 2.6, BACK + 0.7)
  put(new THREE.PlaneGeometry(8.2, 8.2), paint('#cfe6ea', 0.05, { metalness: 0.9, envMapIntensity: 2.4 }), 8, 2.6, BACK + 0.95, false)
  put(new THREE.BoxGeometry(13, 0.5, 2.6), paint('#a8683a'), 8, -2.6, BACK + 1.8)

  /* the barber's chair, turned a little towards the door */
  const chair = new THREE.Group()
  const red = paint('#c22f26', 0.42)
  const chrome = paint('#d9dde0', 0.22, { metalness: 0.85, envMapIntensity: 1.7 })
  const part = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0) => {
    const p = new THREE.Mesh(keep(geo), m)
    p.position.set(x, y, z)
    p.rotation.x = rx
    p.castShadow = p.receiveShadow = true
    chair.add(p)
  }
  part(new THREE.CylinderGeometry(2.1, 2.3, 0.35, 32), chrome, 0, 0.2, 0)
  part(new THREE.CylinderGeometry(0.42, 0.5, 2.6, 20), chrome, 0, 1.6, 0)
  part(new RoundedBoxGeometry(4.4, 0.95, 4.2, 4, 0.36), red, 0, 3.2, 0)
  part(new RoundedBoxGeometry(4.2, 4.8, 0.9, 4, 0.36), red, 0, 5.8, -2.1, -0.16)
  part(new RoundedBoxGeometry(2.2, 1.3, 0.7, 4, 0.3), red, 0, 8.7, -2.6, -0.16)
  for (const s of [-1, 1]) {
    part(new RoundedBoxGeometry(0.55, 0.4, 3.7, 3, 0.16), paint('#2a211d', 0.5), s * 2.5, 4.8, 0.1)
    part(new THREE.CylinderGeometry(0.13, 0.13, 1.5, 10), chrome, s * 2.5, 4, 1.4)
  }
  chair.position.set(3.2, FLOOR, -18.2)
  chair.rotation.y = -0.5
  scene.add(chair)

  /* stools round the table, for whoever is waiting */
  const seat = paint('#7a2f22', 0.5)
  for (const [x, z] of [[-14.8, -3], [15, -5], [-14.6, 8.4], [15.2, 7.8]] as const) {
    put(new THREE.CylinderGeometry(2.1, 2.1, 0.6, 32), seat, x, FLOOR + 4.4, z)
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(new THREE.CylinderGeometry(0.14, 0.14, 4.2, 8), chrome, x + a * 1.1, FLOOR + 2.1, z + b * 1.1)
  }

  /* on the table, beyond the board: clippers, a comb, powder and a spray bottle */
  const lay = (parts: [THREE.BufferGeometry, THREE.Material, number, number, number][], x: number, z: number, turn: number) => {
    const g = new THREE.Group()
    for (const [geo, m, a, b, c] of parts) {
      const p = new THREE.Mesh(keep(geo), m)
      p.position.set(a, b, c)
      p.castShadow = p.receiveShadow = true
      g.add(p)
    }
    g.position.set(x, TABLE, z)
    g.rotation.y = turn
    scene.add(g)
  }
  const black = paint('#201b1a', 0.4)
  lay([
    [new RoundedBoxGeometry(2.5, 0.62, 0.95, 4, 0.26), black, 0, 0.34, 0],
    [new RoundedBoxGeometry(0.6, 0.4, 1.02, 3, 0.1), chrome, -1.45, 0.34, 0],
    [new THREE.BoxGeometry(0.16, 0.1, 1.06), chrome, -1.78, 0.4, 0],
    [new THREE.BoxGeometry(0.5, 0.1, 0.24), paint('#ffc21f', 0.5), 0.2, 0.67, 0],
  ], -3.4, -9.9, 0.35)
  const teeth: [THREE.BufferGeometry, THREE.Material, number, number, number][] = [[new THREE.BoxGeometry(2.9, 0.12, 0.3), paint('#f0752c', 0.5), 0, 0.07, -0.26]]
  const tooth = new THREE.BoxGeometry(0.07, 0.1, 0.52)
  for (let k = 0; k < 20; k++) teeth.push([tooth, teeth[0][1], -1.38 + k * 0.145, 0.07, 0.1])
  lay(teeth, 1, -9.7, -0.28)
  lay([
    [new THREE.CylinderGeometry(0.72, 0.72, 1.7, 28), paint('#fff6e4', 0.45), 0, 0.85, 0],
    [new THREE.CylinderGeometry(0.735, 0.735, 0.8, 28), paint('#2450f5', 0.5), 0, 0.85, 0],
    [new THREE.CylinderGeometry(0.5, 0.72, 0.36, 28), paint('#d8392b', 0.4), 0, 1.88, 0],
  ], 4.3, -10, 0)
  lay([
    [new THREE.CylinderGeometry(0.62, 0.66, 1.5, 24), paint('#7fd0dc', 0.12, { transparent: true, opacity: 0.75, envMapIntensity: 2 }), 0, 0.75, 0],
    [new THREE.CylinderGeometry(0.2, 0.6, 0.4, 24), paint('#7fd0dc', 0.2), 0, 1.68, 0],
    [new RoundedBoxGeometry(1, 0.34, 0.4, 3, 0.1), paint('#fff6e4', 0.4), -0.2, 2.05, 0],
  ], 7, -9.7, -0.4)

  /* and somebody's box from the bakery */
  lay([
    [new RoundedBoxGeometry(2.7, 0.9, 2, 3, 0.06), paint('#fff6e6', 0.7), 0, 0.45, 0],
    [new THREE.PlaneGeometry(2.5, 1.8).rotateX(-Math.PI / 2), paint('#ffffff', 0.7, { map: pekaSign(stage, 500, 360) }), 0, 0.91, 0],
  ], -7.6, -9.9, 0.12)

  /* what's been cut off, swept nowhere yet */
  const rnd = dice(41)
  const hair = keep(new THREE.InstancedMesh(keep(new THREE.TorusGeometry(0.2, 0.045, 4, 9, 4.4).rotateX(Math.PI / 2)), paint('#1d1614', 1), 130))
  const o = new THREE.Object3D()
  for (let k = 0; k < 130; k++) {
    const a = rnd() * 6.3
    const r = 2 + rnd() * 5
    o.position.set(3.2 + Math.cos(a) * r, FLOOR + 0.05, -15.8 + Math.sin(a) * r * 0.75)
    o.rotation.y = rnd() * 6.3
    o.scale.setScalar(0.7 + rnd() * 0.9)
    o.updateMatrix()
    hair.setMatrixAt(k, o.matrix)
  }
  scene.add(hair)
}
