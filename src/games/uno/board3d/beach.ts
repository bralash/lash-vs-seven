import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Stage } from '../../../match/board3d/stage'

/*
 * Where Uno is played: on the lid of a cooler box, on the sand by the water, in the afternoon. The lid takes on
 * whatever colour is being played.
 */

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const SAND_Y = -3
/** the lid in each colour, a shade deeper than the cards so they stand out on it; the last is before any colour is named */
export const LID = ['#b8291d', '#d99a12', '#157a48', '#2149b4', '#efe3cd']

export function buildBeach(stage: Stage) {
  const { scene, keep, put, sheet } = stage
  const paint = (color: string, roughness = 0.75, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))
  const rnd = dice(23)

  /* light: a high afternoon sun from over the water, and the bright sky */
  const sun = stage.addSun('#fff0d2', 2.3, [-7, 17, -7], 0.62, 1)
  sun.shadow.bias = -0.0012
  sun.shadow.normalBias = 0.06
  scene.add(new THREE.HemisphereLight('#e6f4ff', '#dcb880', 0.95))
  const front = new THREE.DirectionalLight('#fff6e6', 0.32)
  front.position.set(1, 8, 9)
  scene.add(front)

  /* sand, wet near the water */
  const sand = sheet(1024)
  sand.g.fillStyle = '#ecca92'
  sand.g.fillRect(0, 0, 1024, 1024)
  for (let i = 0; i < 5200; i++) {
    sand.g.fillStyle = rnd() < 0.5 ? `rgba(150,96,42,${0.06 + rnd() * 0.16})` : `rgba(255,246,220,${0.1 + rnd() * 0.3})`
    sand.g.fillRect(rnd() * 1024, rnd() * 1024, 1.5 + rnd() * 2.5, 1.5 + rnd() * 2.5)
  }
  for (let i = 0; i < 46; i++) {
    const [x, y, r] = [rnd() * 1024, rnd() * 1024, 26 + rnd() * 50]
    const dent = sand.g.createRadialGradient(x, y - r * 0.2, 2, x, y, r)
    dent.addColorStop(0, 'rgba(150,98,48,.2)')
    dent.addColorStop(0.7, 'rgba(150,98,48,.05)')
    dent.addColorStop(1, 'rgba(255,244,214,0)')
    sand.g.fillStyle = dent
    sand.g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  sand.t.wrapS = sand.t.wrapT = THREE.RepeatWrapping
  sand.t.repeat.set(4, 4)
  put(new THREE.PlaneGeometry(70, 70).rotateX(-Math.PI / 2), paint('#fff', 1, { map: sand.t }), 0, SAND_Y, 0, false)

  /* the water: comes up the sand and goes back */
  const surf = sheet(1024, 512)
  const edge = (y: number, wild: number) => {
    surf.g.beginPath()
    surf.g.moveTo(0, 0)
    for (let x = 0; x <= 1024; x += 8) surf.g.lineTo(x, y + Math.sin((x / 1024) * Math.PI * 6) * wild + Math.sin((x / 1024) * Math.PI * 16) * wild * 0.35)
    surf.g.lineTo(1024, 0)
    surf.g.fill()
  }
  for (const [c, y, wild] of [['#b98f5a66', 500, 8], ['#ffffffee', 462, 12], ['#7fdcd6', 440, 12], ['#ffffffcc', 372, 16], ['#4cc6cb', 360, 16], ['#ffffff88', 262, 14], ['#2fabbf', 253, 14], ['#1f93b0', 120, 12]] as const) {
    surf.g.fillStyle = c
    edge(y, wild)
  }
  surf.t.wrapS = THREE.RepeatWrapping
  surf.t.repeat.set(3, 1)
  const sea = put(new THREE.PlaneGeometry(90, 17).rotateX(-Math.PI / 2), keep(new THREE.MeshBasicMaterial({ map: surf.t, transparent: true, fog: false })), 0, SAND_Y + 0.03, -20, false)
  const deep = put(new THREE.PlaneGeometry(90, 40).rotateX(-Math.PI / 2), keep(new THREE.MeshBasicMaterial({ color: '#1f93b0', fog: false })), 0, SAND_Y + 0.02, -47, false)

  /* the cooler box */
  const lidMat = paint('#ffffff', 0.86)
  const wipe = { uFrom: { value: new THREE.Color(LID[4]) }, uTo: { value: new THREE.Color(LID[4]) }, uR: { value: 99 } }
  lidMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, wipe)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLid;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLid = (modelMatrix * vec4(position, 1.)).xz;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLid;\nuniform vec3 uFrom, uTo;\nuniform float uR;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(uTo, uFrom, smoothstep(uR - .25, uR, distance(vLid, vec2(1., 0.))));')
  }
  put(new RoundedBoxGeometry(9.6, 0.7, 10.6, 5, 0.3), lidMat, 0, -0.35, 0)
  put(new RoundedBoxGeometry(9.1, 2.6, 10.1, 3, 0.25), paint('#fbf4e4', 0.6), 0, SAND_Y + 1.25, 0)
  // a groove pressed round the lid, and a few scratches
  const groove = sheet(960, 1060)
  groove.g.lineWidth = 9
  groove.g.strokeStyle = 'rgba(20,10,5,.2)'
  groove.g.beginPath()
  groove.g.roundRect(48, 48, 864, 964, 60)
  groove.g.stroke()
  groove.g.lineWidth = 4
  groove.g.strokeStyle = 'rgba(255,255,255,.28)'
  groove.g.beginPath()
  groove.g.roundRect(55, 55, 850, 950, 54)
  groove.g.stroke()
  for (let i = 0; i < 26; i++) {
    const [x, y, a] = [90 + rnd() * 780, 90 + rnd() * 880, rnd() * 6]
    groove.g.lineWidth = 1 + rnd() * 1.4
    groove.g.strokeStyle = `rgba(255,255,255,${0.08 + rnd() * 0.12})`
    groove.g.beginPath()
    groove.g.moveTo(x, y)
    groove.g.lineTo(x + Math.cos(a) * (20 + rnd() * 80), y + Math.sin(a) * (20 + rnd() * 80))
    groove.g.stroke()
  }
  put(new THREE.PlaneGeometry(9.6, 10.6).rotateX(-Math.PI / 2), keep(new THREE.MeshBasicMaterial({ map: groove.t, transparent: true, depthWrite: false })), 0, 0.003, 0, false)
  const grip = paint('#fbf4e4', 0.6)
  for (const s of [-1, 1]) put(new RoundedBoxGeometry(0.5, 0.3, 3.2, 3, 0.12), grip, s * 4.85, -1.1, 0)

  /* what's lying about: a bottle and sunglasses on the lid, a ball, flip-flops and a towel on the sand */
  const lathe = (pts: [number, number][], mat: THREE.Material, x: number, y: number, z: number) => put(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 28), mat, x, y, z)
  const bottle = (x: number, y: number, z: number, drink: string) => {
    lathe([[0, 0], [0.3, 0], [0.34, 0.06], [0.34, 1], [0.29, 1.2], [0.13, 1.6], [0.13, 1.95], [0, 1.95]], paint(drink, 0.18, { transparent: true, opacity: 0.9 }), x, y, z)
    lathe([[0.345, 0.42], [0.35, 0.44], [0.35, 0.86], [0.345, 0.88]], paint('#fffaf0', 0.8), x, y, z)
    lathe([[0, 2.04], [0.15, 2.04], [0.17, 1.9], [0.15, 1.88]], paint('#ffc92e', 0.4, { metalness: 0.4 }), x, y, z)
  }
  bottle(-3.75, 0, -4.35, '#ef6a1f')
  bottle(3.9, 0, -4.5, '#7a2415')
  const ball = put(new THREE.SphereGeometry(1.25, 28, 20), paint('#fff', 0.55, { map: (() => {
    const b = sheet(512, 64)
    ;['#e23d2e', '#fffaf0', '#ffc92e', '#fffaf0', '#2f62e8', '#fffaf0'].forEach((c, i) => ((b.g.fillStyle = c), b.g.fillRect((i * 512) / 6, 0, 512 / 6 + 1, 64)))
    return b.t
  })() }), 3.4, SAND_Y + 1.2, -8.4)
  ball.rotation.set(0.9, 0.4, 0.5)
  const sole = new THREE.Shape()
  sole.moveTo(-0.42, -0.9)
  sole.bezierCurveTo(-0.5, -1.5, 0.5, -1.5, 0.42, -0.9)
  sole.bezierCurveTo(0.36, -0.2, 0.62, 0.2, 0.56, 0.8)
  sole.bezierCurveTo(0.5, 1.5, -0.5, 1.45, -0.56, 0.7)
  sole.bezierCurveTo(-0.58, 0.2, -0.36, -0.2, -0.42, -0.9)
  const soleGeo = keep(new THREE.ExtrudeGeometry(sole, { depth: 0.16, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }).rotateX(-Math.PI / 2))
  const rubber = paint('#ff6f4a', 0.8)
  const strap = paint('#fffaf0', 0.7)
  for (const [x, z, a] of [[-3.6, -7.9, 0.35], [-2.1, -8.3, 0.02]] as const) {
    const flip = new THREE.Group()
    const s = new THREE.Mesh(soleGeo, rubber)
    s.castShadow = s.receiveShadow = true
    flip.add(s)
    for (const k of [-1, 1]) {
      const v = new THREE.Mesh(keep(new THREE.CapsuleGeometry(0.06, 0.72, 4, 8)), strap)
      v.position.set(k * 0.23, 0.32, -0.42)
      v.rotation.set(Math.PI / 2 - 0.12, 0, k * 0.55)
      v.castShadow = true
      flip.add(v)
    }
    flip.position.set(x, SAND_Y + 0.02, z)
    flip.rotation.y = a
    scene.add(flip)
  }
  const cloth = sheet(256)
  for (let i = 0; i < 8; i++) {
    cloth.g.fillStyle = ['#fffaf0', '#2fabbf'][i % 2]
    cloth.g.fillRect(0, i * 32, 256, 32)
  }
  for (const s of [-1, 1]) {
    const towel = put(new THREE.PlaneGeometry(7, 11).rotateX(-Math.PI / 2), paint('#fff', 1, { map: cloth.t }), s * 11.5, SAND_Y + 0.04, 1.5, false)
    towel.rotation.y = s * 0.14
  }

  /* a crab, minding its own business until somebody slams a card down */
  const crab = new THREE.Group()
  const shell = paint('#e2571f', 0.6)
  const bit = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(keep(geo), mat)
    m.position.set(x, y, z)
    m.scale.set(sx, sy, sz)
    m.castShadow = true
    crab.add(m)
    return m
  }
  bit(new THREE.SphereGeometry(0.34, 18, 12), shell, 0, 0.3, 0, 1.3, 0.62, 0.95)
  const ink = paint('#1c1512', 0.4)
  for (const s of [-1, 1]) {
    bit(new THREE.SphereGeometry(0.075, 10, 8), ink, s * 0.15, 0.6, 0.2)
    bit(new THREE.SphereGeometry(0.17, 12, 10), shell, s * 0.58, 0.34, 0.3, 1, 0.8, 1.2)
    for (let i = 0; i < 3; i++) bit(new THREE.CapsuleGeometry(0.035, 0.32, 3, 6), shell, s * 0.52, 0.16, -0.22 + i * 0.17).rotation.z = s * 0.95
  }
  crab.scale.setScalar(1.15)
  scene.add(crab)

  let turnedAt = 0
  let fright = 0
  let walk = 0
  let last = 0
  return {
    /** the lid becomes colour `c` (4: none yet), spreading out from the pile */
    colour(c: number, now: number, at_once = false) {
      const to = new THREE.Color(LID[c])
      if (wipe.uTo.value.equals(to)) return
      wipe.uFrom.value.copy(wipe.uTo.value)
      wipe.uTo.value.copy(to)
      turnedAt = at_once ? 0 : now
      wipe.uR.value = at_once ? 99 : 0
    },
    bump(now: number) {
      fright = now
    },
    /** true while the colour is still spreading */
    step(now: number) {
      const t = now / 1000
      const dt = Math.min(0.1, t - last)
      last = t
      sea.position.z = -20 + Math.sin(t * 0.55) * 0.9
      surf.t.offset.x = t * 0.006
      deep.position.z = sea.position.z - 27
      const scared = fright ? Math.max(0, 1 - (now - fright) / 1400) : 0
      // sideways, with stops
      walk += dt * (scared ? 5 : Math.max(0, Math.sin(t * 0.7)) * 0.9)
      crab.position.set(Math.sin(walk * 0.42) * 2.6 + 0.4, SAND_Y + Math.abs(Math.sin(walk * 9)) * 0.05 + (scared > 0.75 ? Math.sin((1 - scared) * 4 * Math.PI) * 0.8 : 0), -10.2)
      if (!turnedAt) return false
      const k = (now - turnedAt) / 520
      wipe.uR.value = k * 9
      if (k >= 1) {
        turnedAt = 0
        wipe.uR.value = 99
      }
      return true
    },
  }
}
