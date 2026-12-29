import * as THREE from 'three'
import { buildCrowd, type Fan } from '../../../match/board3d/crowd'
import { lumps } from '../../../match/board3d/lumps'
import { pekaSign } from '../../../match/board3d/peka'
import type { Stage } from '../../../match/board3d/stage'
import { house, palm, sky, tank, tree } from '../../../match/board3d/village'
import { BOARD, RIM } from '../ways'

/*
 * The neighbourhood court as the sun goes down: a painted floor under two floodlights, everybody on the steps behind
 * the hoop, bulbs strung over them, and the houses going dark behind. Only the players, the balls and the hoop are in
 * full colour.
 */

export function buildCourt(stage: Stage) {
  const { keep, put, sheet, scene, calm } = stage
  const mat = (color: string, roughness = 0.85, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))
  sky(stage, '#3a3378', '#ffad84', '#ffc7a6', 5)
  const lamp = stage.addSun('#fff0d2', 3.6, [-7, 15, 11], 0.7, 0.8)
  lamp.target.position.set(0, 0, 1.5)
  scene.add(new THREE.HemisphereLight('#e6dcff', '#8a5a6a', 1.35))

  /* ── the floor (x −9…9, z −3…15) ── */
  const N = 1024
  const m = N / 18
  const floor = sheet(N)
  {
    const { g } = floor
    const X = (x: number) => (x + 9) * m
    const Z = (z: number) => (z + 3) * m
    g.fillStyle = '#4f86a8'
    g.fillRect(0, 0, N, N)
    g.fillStyle = '#5f97b8'
    g.fillRect(X(-7), Z(-1.2), 14 * m, 15 * m)
    g.fillStyle = '#4a7fa1'
    g.beginPath()
    g.moveTo(X(-6.3), Z(-1.2))
    g.lineTo(X(-6.3), Z(0.6))
    g.bezierCurveTo(X(-6.1), Z(8.4), X(6.1), Z(8.4), X(6.3), Z(0.6))
    g.lineTo(X(6.3), Z(-1.2))
    g.fill()
    g.fillStyle = '#6d62ad'
    g.fillRect(X(-1.8), Z(-1.2), 3.6 * m, 5.4 * m)
    // years of feet and rain
    for (let k = 0; k < 420; k++) {
      g.fillStyle = k % 2 ? 'rgba(255,250,235,.05)' : 'rgba(28,20,60,.05)'
      g.beginPath()
      g.arc(Math.random() * N, Math.random() * N, 3 + Math.random() * 26, 0, 7)
      g.fill()
    }
    g.strokeStyle = '#f3ead6'
    g.lineWidth = 0.075 * m
    const line = (draw: () => void) => (g.beginPath(), draw(), g.stroke())
    line(() => g.rect(X(-7), Z(-1.2), 14 * m, 17 * m))
    line(() => g.rect(X(-1.8), Z(-1.2), 3.6 * m, 5.4 * m))
    line(() => g.arc(X(0), Z(4.2), 1.8 * m, 0, 7))
    line(() => (g.moveTo(X(-6.3), Z(-1.2)), g.lineTo(X(-6.3), Z(0.6)), g.bezierCurveTo(X(-6.1), Z(8.4), X(6.1), Z(8.4), X(6.3), Z(0.6)), g.lineTo(X(6.3), Z(-1.2))))
  }
  put(new THREE.PlaneGeometry(18, 18).rotateX(-Math.PI / 2), mat('#ffffff', 0.9, { map: floor.t }), 0, 0, 6, false)
  put(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), mat('#9c7480', 1), 0, -0.04, 0, false)

  /* ── the hoop ── */
  const pole = mat('#3a3554', 0.5)
  put(new THREE.CylinderGeometry(0.11, 0.13, 3.7, 10), pole, 0, 1.85, -1.75)
  const arm = put(new THREE.BoxGeometry(0.12, 0.12, 1.25), pole, 0, 3.45, -1.17)
  arm.rotation.x = 0.12
  const face = sheet(368, 224)
  {
    const { g } = face
    g.fillStyle = '#fffaf0'
    g.fillRect(0, 0, 368, 224)
    g.strokeStyle = '#ff5a1f'
    g.lineWidth = 16
    g.strokeRect(8, 8, 352, 208)
    g.lineWidth = 11
    g.strokeRect(128, 96, 112, 84)
  }
  const h = BOARD.y1 - BOARD.y0
  const wood = mat('#e8dfcd', 0.6)
  const board = new THREE.Group()
  board.position.set(0, BOARD.y0 + h / 2, BOARD.z - 0.05)
  scene.add(board)
  const slab = new THREE.Mesh(keep(new THREE.BoxGeometry(BOARD.w, h, 0.09)), [wood, wood, wood, wood, mat('#ffffff', 0.5, { map: face.t }), wood])
  slab.castShadow = slab.receiveShadow = true
  board.add(slab)
  const hoop = new THREE.Group()
  hoop.position.set(0, RIM.y, 0)
  scene.add(hoop)
  const iron = mat('#ff4d17', 0.35)
  const ring = new THREE.Mesh(keep(new THREE.TorusGeometry(RIM.r, 0.036, 10, 36).rotateX(Math.PI / 2)), iron)
  const neck = new THREE.Mesh(keep(new THREE.BoxGeometry(0.2, 0.05, 0.16).translate(0, 0, -RIM.r - 0.06)), iron)
  ring.castShadow = neck.castShadow = true
  hoop.add(ring, neck)
  // the net: threads crossing on their way down to a narrower mouth
  const threads: number[] = []
  const [rows, cols] = [5, 12]
  const knot = (j: number, i: number): V => {
    const a = ((i + (j % 2) / 2) / cols) * Math.PI * 2
    const r = RIM.r * (1 - 0.42 * (j / rows) ** 0.8)
    return [Math.cos(a) * r, -j * 0.115, Math.sin(a) * r]
  }
  type V = [number, number, number]
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) for (const s of [0, 1]) threads.push(...knot(j, i), ...knot(j + 1, i + (j % 2 ? s : s - 1)))
  // (a line's always one dot wide, so each thread's a thin ribbon facing out)
  const cord = new THREE.BufferGeometry()
  const strip: number[] = []
  for (let k = 0; k < threads.length; k += 6) {
    const p = new THREE.Vector3(...(threads.slice(k, k + 3) as V))
    const q = new THREE.Vector3(...(threads.slice(k + 3, k + 6) as V))
    const w = q.clone().sub(p).cross(new THREE.Vector3(p.x, 0, p.z)).normalize().multiplyScalar(0.011)
    const c = [p.clone().add(w), p.clone().sub(w), q.clone().add(w), q.clone().sub(w)]
    for (const i of [0, 1, 2, 2, 1, 3]) strip.push(...c[i].toArray())
  }
  cord.setAttribute('position', new THREE.Float32BufferAttribute(strip, 3))
  const still = new Float32Array(strip)
  const net = new THREE.Mesh(keep(cord), keep(new THREE.MeshBasicMaterial({ color: '#fffdf4', side: THREE.DoubleSide })))
  net.frustumCulled = false
  hoop.add(net)

  /* ── behind it: steps full of people, a fence, the street ── */
  const l = lumps()
  for (let r = 0; r < 4; r++) l.add(new THREE.BoxGeometry(19, 0.42 * (r + 1), 1), r % 2 ? '#8b7fae' : '#7a6f9e', 0, 0.21 * (r + 1), -3.6 - r)
  for (let x = -12; x <= 12; x += 3) l.add(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 6), '#54496f', x, 2.3, -8)
  for (const y of [2.6, 4.5]) l.add(new THREE.CylinderGeometry(0.04, 0.04, 24, 5).rotateZ(Math.PI / 2), '#54496f', 0, y, -8)
  house(l, -9, -15, { w: 7, h: 4.4, wall: '#a88fb4', band: '#6d5684', roof: '#7e7796' })
  house(l, 0.6, -17, { w: 8, h: 5.4, wall: '#b894ac', band: '#775578', roof: '#8a6f86' })
  house(l, 10, -15, { w: 7, h: 4.2, wall: '#9d94bd', band: '#5f5687', roof: '#7e7796' })
  tank(l, 5.1, -14, 1.6)
  for (const [x, z, s] of [[-14, -11, 2.1], [-4.9, -12.6, 1.8], [14.6, -11, 2.2]] as const) tree(l, x, z, s, '#5d8a72')
  palm(l, 7, -11.5, 2, 0.5)
  for (const s of [-1, 1]) {
    l.add(new THREE.CylinderGeometry(0.1, 0.15, 8.4, 8), '#54496f', s * 6.6, 4.2, -3)
    l.add(new THREE.BoxGeometry(1.7, 0.9, 0.24).rotateX(0.3), '#54496f', s * 6.6, 8.3, -3)
  }
  scene.add(l.mesh(stage))
  // the lamps, and the bulbs between them
  const lit = lumps()
  for (const s of [-1, 1]) for (const k of [-0.42, 0.42]) lit.add(new THREE.BoxGeometry(0.66, 0.66, 0.05).rotateX(0.3), '#fff6d8', s * 6.6 + k, 8.27, -2.84)
  const bulbs = ['#ffd98a', '#ffb58a', '#fff0c9']
  for (let k = 0; k <= 26; k++) {
    const u = k / 26
    lit.add(new THREE.IcosahedronGeometry(0.075, 0), bulbs[k % 3], (u - 0.5) * 13.2, 7.4 - Math.sin(u * Math.PI) * 1.5, -3.2)
    if (k % 2) lit.add(new THREE.IcosahedronGeometry(0.075, 0), bulbs[(k + 1) % 3], (u - 0.5) * 22, 6.3 - Math.abs(Math.sin(u * Math.PI * 2)) * 0.8, -7.6)
  }
  scene.add(lit.mesh(stage, { glow: true, casts: false }))
  // round each lamp, the glow
  const halo = sheet(128)
  {
    const r = halo.g.createRadialGradient(64, 64, 4, 64, 64, 64)
    r.addColorStop(0, 'rgba(255,240,200,.85)')
    r.addColorStop(0.35, 'rgba(255,226,170,.26)')
    r.addColorStop(1, 'rgba(255,220,160,0)')
    halo.g.fillStyle = r
    halo.g.fillRect(0, 0, 128, 128)
  }
  const glow = keep(new THREE.MeshBasicMaterial({ map: halo.t, transparent: true, depthWrite: false, fog: false, toneMapped: false }))
  for (const s of [-1, 1]) put(new THREE.PlaneGeometry(5.6, 5.6), glow, s * 6.6, 8.25, -2.7, false).receiveShadow = false
  // boards along the front of the steps
  const peka = mat('#ffffff', 0.8, { map: pekaSign(stage, 512, 128) })
  const own = sheet(512, 128)
  own.g.fillStyle = '#ffe39a'
  own.g.fillRect(0, 0, 512, 128)
  own.g.fillStyle = '#1c1512'
  own.g.font = '800 62px "Bricolage Grotesque", sans-serif'
  own.g.textAlign = 'center'
  own.g.textBaseline = 'middle'
  own.g.fillText('LASH VS SEVEN', 256, 68, 460)
  const ours = mat('#ffffff', 0.8, { map: own.t })
  for (const [k, x] of [-7.2, -4.32, -1.44, 1.44, 4.32, 7.2].entries()) put(new THREE.BoxGeometry(2.8, 0.7, 0.08), k % 2 ? ours : peka, x, 0.36, -2.7, false)

  const pale = ['#e7b7a6', '#a9c9c2', '#ead3a0', '#d9a9b9', '#b3b7da', '#eee4d3', '#c6bbdf']
  const fans: Fan[] = []
  for (let r = 0; r < 4; r++) for (let k = -11; k <= 11; k++) if ((k * 7 + r * 5 + 80) % 9) fans.push({ x: k * 0.8 + (r % 2) * 0.4, y: 0.42 * (r + 1), z: -3.55 - r, s: 0.8 + ((k * 31 + r * 13 + 700) % 7) * 0.03, beat: k * 1.3 + r * 2.9, side: k < 0 ? 0 : 1 })
  const crowd = buildCrowd(stage, fans, { shirts: [pale, pale] })

  const array = net.geometry.attributes.position as THREE.BufferAttribute
  let through = -9999
  let struck = { at: -9999, by: 0 }
  let gilded = false
  return {
    /** the rim, while there's a golden ball about */
    gild(on: boolean) {
      if (on === gilded) return
      gilded = on
      iron.color.set(on ? '#ffd23f' : '#ff4d17')
      iron.emissive.set(on ? '#c98a00' : '#000000')
    },
    mood: crowd.mood,
    /** a ball's gone through */
    swish: (now: number) => void (through = now),
    /** a ball's come off the iron or the board */
    clang: (now: number, by: number) => void (struck = { at: now, by }),
    step(now: number) {
      crowd.step(now)
      const s = (now - struck.at) / 1000
      const j = calm || s > 0.7 ? 0 : struck.by * Math.exp(-s * 6) * Math.sin(s * 46)
      hoop.rotation.x = j
      board.rotation.x = j * 0.35
      const t = (now - through) / 1000
      if (t > 1.4) return
      // the ball pulls it down and out, then it flicks up and settles
      for (let k = 0; k < still.length; k += 3) {
        const deep = -still[k + 1] / 0.575
        const bulge = t < 0.22 ? Math.exp(-((deep - t * 5) ** 2) * 9) * 0.35 : 0
        const flick = t < 0.1 ? -t * 1.6 : 0.24 * Math.exp(-(t - 0.1) * 4.2) * Math.sin((t - 0.1) * 15 - 0.7)
        const on = t > 1.35 ? 0 : 1
        array.array[k] = still[k] * (1 + bulge * on)
        array.array[k + 1] = still[k + 1] + flick * deep * on
        array.array[k + 2] = still[k + 2] * (1 + bulge * on)
      }
      array.needsUpdate = true
    },
  }
}
