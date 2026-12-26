import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Stage } from '../../../match/board3d/stage'

/*
 * Where Memory is played: a tailor's cutting table, cleared for a game. The cards lie on a length of indigo cloth;
 * scissors, tape, buttons and thread have been pushed to the edges. Nothing here moves.
 */

/** the cloth's half width: the cards lie inside it */
export const CLOTH = 4.42

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

function planks(stage: Stage) {
  const { g, t } = stage.sheet(1536, 1024)
  const rnd = dice(23)
  const wide = 1536 / 9
  for (let p = 0; p < 9; p++) {
    g.save()
    g.beginPath()
    g.rect(p * wide, 0, wide, 1024)
    g.clip()
    g.fillStyle = ['#e0b07a', '#d9a66e', '#e4b782', '#d6a269', '#deac75'][p % 5]
    g.fillRect(p * wide, 0, wide, 1024)
    for (let k = 0; k < 34; k++) {
      const x = (p + rnd()) * wide
      g.strokeStyle = rnd() < 0.6 ? `rgba(120,70,28,${0.05 + rnd() * 0.12})` : `rgba(255,232,190,${0.08 + rnd() * 0.14})`
      g.lineWidth = 0.8 + rnd() * 2.6
      g.beginPath()
      g.moveTo(x, -10)
      g.bezierCurveTo(x + (rnd() - 0.5) * 16, 340, x + (rnd() - 0.5) * 16, 680, x + (rnd() - 0.5) * 8, 1034)
      g.stroke()
    }
    g.fillStyle = 'rgba(92,50,18,.6)'
    g.fillRect(p * wide, 0, 3, 1024)
    g.restore()
  }
  return t
}

/** indigo, printed with rings a little lighter than itself, a tacking stitch round the edge */
function cloth(stage: Stage) {
  const S = 1024
  const { g, t } = stage.sheet(S)
  g.fillStyle = '#263f7c'
  g.fillRect(0, 0, S, S)
  const step = S / 12
  g.lineWidth = 3
  for (let r = 0; r <= 12; r++)
    for (let c = 0; c <= 12; c++) {
      const x = c * step + (r % 2 ? step / 2 : 0)
      const y = r * step
      g.strokeStyle = 'rgba(126,158,224,.2)'
      for (const q of [0.36, 0.22]) {
        g.beginPath()
        g.arc(x, y, step * q, 0, 7)
        g.stroke()
      }
      g.fillStyle = 'rgba(126,158,224,.22)'
      g.beginPath()
      g.arc(x, y, step * 0.09, 0, 7)
      g.fill()
    }
  g.strokeStyle = '#1b2f61'
  g.lineWidth = 26
  g.strokeRect(0, 0, S, S)
  g.strokeStyle = '#f6e3b4'
  g.lineWidth = 4
  g.setLineDash([17, 12])
  g.strokeRect(20, 20, S - 40, S - 40)
  return t
}

/** a bolt's print, tinted by the bolt's own colour */
function print(stage: Stage) {
  const { g, t } = stage.sheet(256)
  g.fillStyle = '#d8d8d8'
  g.fillRect(0, 0, 256, 256)
  for (let r = 0; r < 5; r++)
    for (let c = 0; c < 5; c++) {
      g.fillStyle = (r + c) % 2 ? '#ffffff' : '#9a9a9a'
      g.beginPath()
      g.arc(c * 64, r * 64, 21, 0, 7)
      g.fill()
      g.fillStyle = (r + c) % 2 ? '#8c8c8c' : '#ffffff'
      g.beginPath()
      g.arc(c * 64, r * 64, 9, 0, 7)
      g.fill()
    }
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(2, 1)
  return t
}

function tape(stage: Stage) {
  const { g, t } = stage.sheet(1024, 64)
  g.fillStyle = '#ffd23f'
  g.fillRect(0, 0, 1024, 64)
  g.fillStyle = '#2a211d'
  for (let k = 0; k < 64; k++) g.fillRect(k * 16, 0, 2.5, k % 4 ? 16 : 30)
  g.font = '700 24px sans-serif'
  for (let k = 0; k < 16; k++) g.fillText(String(k + 21), k * 64 + 7, 56)
  return t
}

export function buildTailor(stage: Stage) {
  const { scene, keep, put } = stage
  const paint = (color: string, roughness = 0.7, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))
  const group = (x: number, y: number, z: number, turn = 0, size = 1) => {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.rotation.y = turn
    g.scale.setScalar(size)
    scene.add(g)
    return (geo: THREE.BufferGeometry, mat: THREE.Material, px = 0, py = 0, pz = 0) => {
      const m = put(geo, mat, px, py, pz)
      g.add(m)
      return m
    }
  }
  stage.addSun('#fff1d8', 3.3, [-7, 17, -3], 0.8, 0.6)
  scene.add(new THREE.HemisphereLight('#fff6ea', '#c99a68', 1.25))

  put(new THREE.PlaneGeometry(48, 34).rotateX(-Math.PI / 2), paint('#ffffff', 0.75, { map: planks(stage) }), 0, -0.05, 0, false)
  put(new RoundedBoxGeometry(CLOTH * 2, 0.05, CLOTH * 2, 2, 0.02), paint('#1b2f61', 0.95), 0, -0.027, 0)
  put(new THREE.PlaneGeometry(CLOTH * 2, CLOTH * 2).rotateX(-Math.PI / 2), paint('#ffffff', 0.95, { map: cloth(stage) }), 0, 0, 0, false)

  /* scissors, open a little, in front */
  const steel = paint('#cfd6dc', 0.25, { metalness: 0.7, envMapIntensity: 3 })
  const grip = paint('#d8352a', 0.45)
  const sc = group(-2.1, 0, 6.3, 1.2, 0.95)
  const blade = new THREE.Shape([[-0.13, 0.5], [0.13, 0.5], [0.1, -1.2], [0, -2.5], [-0.13, -1.2]].map(([x, y]) => new THREE.Vector2(x, y)))
  for (const side of [-1, 1]) {
    const geo = new THREE.ExtrudeGeometry(blade, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }).rotateX(-Math.PI / 2)
    sc(geo, steel, 0, side > 0 ? 0.09 : 0.02).rotation.y = side * 0.17
    const ring = sc(new THREE.TorusGeometry(0.42, 0.11, 10, 28).rotateX(-Math.PI / 2).scale(0.85, 1, 1.25), grip, side * 0.42, 0.1, -0.98)
    ring.rotation.y = side * -0.3
  }
  sc(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 16), paint('#8f979e', 0.3, { metalness: 0.7 }), 0, 0.17, 0)

  /* a tape measure, let run across the table */
  const run = new THREE.CatmullRomCurve3([[0.5, 7.7], [1.7, 6.2], [3, 6.9], [4.2, 5.7], [5.6, 6.2], [6.3, 4.6], [5.5, 3.2]].map(([x, z]) => new THREE.Vector3(x, 0, z)))
  const N = 90
  const at: number[] = []
  const uv: number[] = []
  const tri: number[] = []
  for (let k = 0; k <= N; k++) {
    const p = run.getPointAt(k / N)
    const d = run.getTangentAt(k / N)
    const lift = -0.03 + Math.max(0, Math.sin((k / N) * 13)) * 0.07
    at.push(p.x + d.z * 0.19, lift, p.z - d.x * 0.19, p.x - d.z * 0.19, lift, p.z + d.x * 0.19)
    uv.push(k / N, 1, k / N, 0)
    if (k < N) tri.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2)
  }
  const strip = new THREE.BufferGeometry()
  strip.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  strip.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  strip.setIndex(tri)
  strip.computeVertexNormals()
  put(strip, paint('#ffffff', 0.6, { map: tape(stage), side: THREE.DoubleSide }))

  /* buttons and a lump of chalk */
  const button = keep(new THREE.LatheGeometry([[0.001, 0.05], [0.15, 0.05], [0.18, 0.09], [0.25, 0.09], [0.27, 0.05], [0.25, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 24))
  const hole = paint('#2a211d')
  for (const [x, z, c] of [[-4.2, 5.6, '#2fa35c'], [-4.9, 6.3, '#ffd23f'], [-0.2, 5.4, '#ff6f4a'], [0.7, 6, '#fff6e2'], [-5.5, 3.6, '#fff6e2'], [2.4, 8.1, '#2f6bd8'], [-3.7, 8, '#ff7f9c']] as const) {
    const b = group(x, -0.05, z, x * 2)
    b(button, paint(c, 0.35, { envMapIntensity: 1.6 }))
    for (const hx of [-0.06, 0.06]) for (const hz of [-0.06, 0.06]) b(new THREE.CylinderGeometry(0.028, 0.028, 0.012, 8), hole, hx, 0.055, hz)
  }
  put(new RoundedBoxGeometry(0.7, 0.16, 0.45, 2, 0.06), paint('#bfe3f7', 0.9), 3.6, 0.03, 8).rotation.y = 0.5

  /* thread: reels standing about, seen from above */
  const wood = paint('#e9c792', 0.6)
  for (const [x, z, c, down] of [[-5.6, -1.4, '#d8352a', 0], [-6.4, -0.5, '#ffb91f', 0], [-5.7, 0.5, '#1f8a55', 0], [-6.6, 1.9, '#8a63ff', 1], [5.7, -0.9, '#ff7f9c', 0], [6.6, -0.2, '#2fa7c4', 0], [-1.2, -8.2, '#ffd23f', 0], [0, -8.7, '#d8352a', 0]] as const) {
    const r = group(x, down ? 0.36 : -0.05, z, down ? 0.6 : 0)
    const parts = [r(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 24), wood, 0, 0.05), r(new THREE.CylinderGeometry(0.33, 0.33, 0.8, 24), paint(c, 0.85), 0, 0.5), r(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 24), wood, 0, 0.95), r(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 12), hole, 0, 1.005)]
    if (down)
      for (const m of parts) {
        m.rotation.z = Math.PI / 2
        m.position.set(-m.position.y + 0.5, 0, 0)
      }
  }

  /* a tomato for the pins */
  const tom = group(6.3, -0.05, 1.9)
  tom(new THREE.SphereGeometry(0.75, 24, 16).scale(1, 0.66, 1), paint('#e2402c', 0.75), 0, 0.46)
  tom(new THREE.ConeGeometry(0.4, 0.1, 5), paint('#1f8a55', 0.8), 0, 0.97)
  for (const [x, z, c] of [[-0.35, 0.2, '#ffffff'], [0.3, 0.32, '#ffd23f'], [0.1, -0.42, '#6fc3ee'], [0.46, -0.12, '#ffffff']] as const) tom(new THREE.SphereGeometry(0.075, 10, 8), paint(c, 0.2), x, 1.02, z)

  /* bolts of cloth, stacked on the left */
  const pattern = print(stage)
  const bolt = (x: number, z: number, turn: number, colours: string[]) =>
    colours.forEach((c, k) => {
      const m = put(new RoundedBoxGeometry(3.6, 0.62, 5.4, 4, 0.26), paint(c, 0.9, { map: pattern }), x + (k % 2) * 0.15, 0.27 + k * 0.62, z)
      m.rotation.y = turn + (k % 2 ? 0.05 : -0.03)
    })
  bolt(-10, -3.4, 0.12, ['#e26a3a', '#2f9a74', '#f2b83c'])
  bolt(-10.3, 4.2, -0.16, ['#c2407a', '#3f7fd0'])
  bolt(-15, 0.4, 0.05, ['#8a63c8', '#e9a53a', '#d8352a', '#2f9a74'])

  /* the sewing machine on the right: black, with gold lines */
  const iron = paint('#1d1b22', 0.28, { envMapIntensity: 2.2 })
  const gold = paint('#e3ac3a', 0.35, { metalness: 0.6, envMapIntensity: 2.5 })
  const sew = group(10.6, -0.05, -2.7, -0.32)
  sew(new RoundedBoxGeometry(6.6, 0.7, 3, 3, 0.12), paint('#8a4a22', 0.55), 0, 0.35)
  sew(new RoundedBoxGeometry(6.2, 0.3, 2.6, 3, 0.1), iron, 0, 0.82)
  sew(new RoundedBoxGeometry(1.2, 2.4, 1.2, 3, 0.3), iron, 2.1, 2.1)
  sew(new RoundedBoxGeometry(5.3, 0.95, 1, 4, 0.36), iron, 0.1, 3.3)
  sew(new RoundedBoxGeometry(0.8, 1.7, 0.9, 3, 0.2), iron, -2.2, 2.6)
  sew(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 10), steel, -2.2, 1.3)
  sew(new THREE.BoxGeometry(3.2, 0.02, 0.12), gold, 0.1, 3.79)
  for (const z of [-1.08, 1.08]) sew(new THREE.BoxGeometry(5.6, 0.02, 0.06), gold, 0, 0.98, z)
  sew(new THREE.TorusGeometry(0.95, 0.15, 12, 36).rotateY(Math.PI / 2), steel, 3.1, 2.9)
  sew(new THREE.CylinderGeometry(0.95, 0.95, 0.06, 6).rotateZ(Math.PI / 2), iron, 3.1, 2.9)
  sew(new THREE.CylinderGeometry(0.3, 0.3, 0.7, 20), paint('#ff6f4a', 0.85), 1.4, 4.1)
}
