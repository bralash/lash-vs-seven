import * as THREE from 'three'
import type { Stage } from '../../../match/board3d/stage'
import { PEKA_BOARD, paintPeka } from '../../../match/board3d/peka'

/*
 * Where Ring Dash is run: a funfair, from a bright afternoon round to the next morning. The longer a run lasts the
 * later it gets, and the fair's lights come on. Behind the wheel everything stays soft, so what's on it is what you see.
 */

/** the ground, measured from the middle of the wheel */
export const GROUND = -9

interface Hour { top: string; low: string; sun: string; bright: number; night: number }
const HOURS: Hour[] = [
  { top: '#3fa9e6', low: '#ffeec4', sun: '#fff4dc', bright: 1, night: 0 },
  { top: '#5f9fe0', low: '#ffcf86', sun: '#ffdf9e', bright: 0.95, night: 0.15 },
  { top: '#7657bd', low: '#ff9a5a', sun: '#ffb070', bright: 0.8, night: 0.45 },
  { top: '#43308c', low: '#f4748a', sun: '#ff9fa0', bright: 0.5, night: 0.75 },
  { top: '#1b1552', low: '#6d3f9f', sun: '#b9a2ff', bright: 0.2, night: 1 },
  { top: '#0b0b30', low: '#2c3280', sun: '#9db4ff', bright: 0.15, night: 1 },
  { top: '#1d3b72', low: '#d9809c', sun: '#ffb9b0', bright: 0.58, night: 0.7 },
  { top: '#58a6dc', low: '#ffd2a6', sun: '#ffe2c0', bright: 0.9, night: 0.1 },
]

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

export function buildFair(stage: Stage) {
  const { scene, keep, put, sheet, calm } = stage
  const paint = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra }))

  /* ── the sky: painted straight onto the screen, behind everything ── */
  const sky = keep(new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() } },
    vertexShader: 'varying float h; void main() { h = position.y * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 low; varying float h; void main() { gl_FragColor = vec4(mix(low, top, smoothstep(.22, .95, h)), 1.);\n#include <colorspace_fragment>\n}',
  }))
  const dome = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), sky)
  dome.frustumCulled = false
  dome.renderOrder = -10
  scene.add(dome)

  const sun = new THREE.DirectionalLight('#fff', 2.4)
  sun.position.set(-6, 9, 14)
  const air = new THREE.HemisphereLight('#dfeaff', '#c98a5a', 1.3)
  scene.add(sun, air)

  const rnd = dice(41)
  const starAt = new Float32Array(110 * 3)
  for (let i = 0; i < 110; i++) starAt.set([(rnd() - 0.5) * 90, rnd() * 34 - 6, -32], i * 3)
  const stars = new THREE.Points(keep(new THREE.BufferGeometry()), keep(new THREE.PointsMaterial({ color: '#fff6d8', size: 0.2, transparent: true, opacity: 0, fog: false, depthWrite: false })))
  stars.geometry.setAttribute('position', new THREE.BufferAttribute(starAt, 3))
  scene.add(stars)

  /* ── the ground, hills, tents ── */
  put(new THREE.PlaneGeometry(160, 70).rotateX(-Math.PI / 2), paint('#dd9a63'), 0, GROUND, -8, false)
  const hills = (color: string, z: number, base: number, tall: number, seed: number) => {
    const roll = dice(seed)
    const s = new THREE.Shape()
    s.moveTo(-70, -8)
    let x = -70
    s.lineTo(x, base)
    while (x < 70) {
      const w = 9 + roll() * 9
      s.quadraticCurveTo(x + w / 2, base + tall * (0.6 + roll()), x + w, base + roll() * 0.8)
      x += w
    }
    s.lineTo(70, -8)
    put(new THREE.ShapeGeometry(s, 8), paint(color), 0, GROUND, z, false)
  }
  hills('#7fae8c', -28, 1.6, 4.4, 7)
  hills('#5b9576', -24, 0.6, 3.2, 19)

  const stripes = (a: string, b: string, n: number) => {
    const { g, t } = sheet(256, 64)
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 ? a : b
      g.fillRect((i * 256) / n, 0, 256 / n + 1, 64)
    }
    return t
  }
  const cloths = [stripes('#e8432e', '#fff3dc', 12), stripes('#2f62e8', '#fff3dc', 12), stripes('#f2a71b', '#fff3dc', 12)]
  /** what glows once it's dark: lamps, and light through the tents' cloth */
  const glows: { m: THREE.MeshStandardMaterial; to: number }[] = []
  const cloth = cloths.map((map) => {
    const m = paint('#ffffff', { map, emissive: '#ffb765', emissiveMap: map, emissiveIntensity: 0, side: THREE.DoubleSide })
    glows.push({ m, to: 0.7 })
    return m
  })
  const tent = (x: number, z: number, r: number, h: number, c: number) => {
    put(new THREE.CylinderGeometry(r, r * 1.04, h * 0.55, 24, 1, true), cloth[c], x, GROUND + h * 0.27, z, false)
    put(new THREE.ConeGeometry(r * 1.18, h * 0.62, 24, 1, true), cloth[c], x, GROUND + h * 0.85, z, false)
    put(new THREE.SphereGeometry(0.16, 10, 8), paint('#ffc531'), x, GROUND + h * 1.17, z, false)
  }
  tent(-8.8, -15, 3.6, 6.2, 0)
  tent(9.6, -16, 4, 6.8, 1)
  tent(-19, -17, 4, 6.6, 2)
  tent(20, -15, 3.6, 6, 0)

  /* ── the stalls either side, each with its sign ── */
  const stall = (x: number, z: number, word: string, wall: string, c: number) => {
    put(new THREE.BoxGeometry(3.3, 1.2, 1.4), paint(wall), x, GROUND + 0.6, z, false)
    put(new THREE.BoxGeometry(3.1, 2.6, 0.2), paint('#6b3b2a'), x, GROUND + 1.5, z - 0.7, false)
    for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.12, 2.8, 0.12), paint('#fff3dc'), x + s * 1.55, GROUND + 1.4, z + 0.6, false)
    const roof = put(new THREE.PlaneGeometry(3.7, 1.7), cloth[c], x, GROUND + 3, z + 0.35, false)
    roof.rotation.x = -0.95
    const s = sheet(512, 128)
    const { g, t } = s
    g.scale(2, 2)
    const peka = word === 'Peka'
    g.fillStyle = peka ? PEKA_BOARD : '#2a1746'
    g.beginPath()
    g.roundRect(0, 0, 256, 64, 16)
    g.fill()
    g.fillStyle = '#ffe39a'
    g.font = '800 38px "Bricolage Grotesque", sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    if (peka) paintPeka(stage, s, 6, 0, 244, 64)
    else g.fillText(word, 128, 35, 230)
    const m = paint('#ffffff', { map: t, transparent: true, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0 })
    glows.push({ m, to: 0.8 })
    put(new THREE.PlaneGeometry(2.9, 0.72), m, x, GROUND + 3.75, z + 0.3, false)
  }
  stall(-5.3, -3.4, 'Kelewele', '#18a08a', 2)
  stall(5.3, -3.4, 'Peka', '#e8609a', 0)
  stall(-11.4, -4.6, 'Sobolo', '#8b4fd0', 1)
  stall(11.4, -4.6, 'Popcorn', '#2f8fd8', 2)
  stall(17.4, -4, 'Balloons', '#18a08a', 0)
  stall(-17.4, -4, 'Waakye', '#e8609a', 1)

  /* ── strings of lamps from the wheel's legs out to poles ── */
  const lampM = keep(new THREE.MeshBasicMaterial({ color: '#ffe2a0', toneMapped: false, fog: false }))
  const lamps: [number, number, number][] = []
  for (const s of [-1, 1])
    for (const [from, to] of [[1.6, 8.2], [8.2, 14.8], [14.8, 21.4]])
      for (let k = 0; k <= 9; k++) {
        const u = k / 9
        lamps.push([s * (from + (to - from) * u), -4.6 - Math.sin(Math.PI * u) * 1.1, -2.2])
      }
  const lamp = keep(new THREE.InstancedMesh(keep(new THREE.SphereGeometry(0.1, 8, 6)), lampM, lamps.length))
  const o = new THREE.Object3D()
  lamps.forEach((p, i) => (o.position.set(...p), o.updateMatrix(), lamp.setMatrixAt(i, o.matrix)))
  lamp.frustumCulled = false
  scene.add(lamp)
  for (const x of [-14.8, -8.2, 8.2, 14.8]) put(new THREE.CylinderGeometry(0.07, 0.09, 4.6, 8), paint('#fff3dc'), x, GROUND + 2.2, -2.2, false)

  /* ── balloons that got away ── */
  const balloons = ['#ff6f4a', '#ffc531', '#4ac1a2', '#f0567f', '#6d8bff'].map((c, i) => {
    const m = put(new THREE.SphereGeometry(0.42, 14, 12), paint(c, { roughness: 0.4 }), 0, 0, -11 - i, false)
    m.scale.y = 1.2
    return m
  })

  /* ── the crowd, from behind: they hop when something happens ── */
  const N = 34
  const tops = keep(new THREE.InstancedMesh(keep(new THREE.CapsuleGeometry(0.42, 0.7, 4, 12)), paint('#ffffff'), N))
  const faces = keep(new THREE.InstancedMesh(keep(new THREE.SphereGeometry(0.33, 14, 12)), paint('#ffffff'), N))
  const people = Array.from({ length: N }, (_, i) => ({ x: (i - (N - 1) / 2) * 0.88 + (rnd() - 0.5) * 0.4, z: [0.6, 2.3, 4][i % 3] + rnd() * 0.8, tall: 0.85 + rnd() * 0.3, beat: rnd() * 6.3 }))
  const tint = new THREE.Color()
  people.forEach((_, i) => {
    tops.setColorAt(i, tint.set(['#7c3fb0', '#c8402c', '#1f7f78', '#d98a1e', '#3553b8', '#b83d74'][i % 6]))
    faces.setColorAt(i, tint.set(['#2b1a16', '#3a2119', '#22130f'][i % 3]))
  })
  const shade = keep(new THREE.InstancedMesh(keep(new THREE.CircleGeometry(0.62, 20).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: '#3a1530', transparent: true, opacity: 0.28, depthWrite: false })), N))
  people.forEach((p, i) => (o.position.set(p.x, GROUND + 0.02, p.z), o.updateMatrix(), shade.setMatrixAt(i, o.matrix)))
  tops.frustumCulled = shade.frustumCulled = faces.frustumCulled = false
  scene.add(shade, tops, faces)
  const crowd = (now: number, cheer: number) =>
    people.forEach((p, i) => {
      const hop = Math.abs(Math.sin(now * 0.011 + p.beat)) * 0.7 * cheer + Math.sin(now * 0.002 + p.beat) * 0.04
      o.scale.setScalar(p.tall)
      o.position.set(p.x, GROUND + 0.75 * p.tall + hop, p.z)
      o.updateMatrix()
      tops.setMatrixAt(i, o.matrix)
      o.position.y += 0.98 * p.tall
      o.updateMatrix()
      faces.setMatrixAt(i, o.matrix)
      tops.instanceMatrix.needsUpdate = faces.instanceMatrix.needsUpdate = true
    })

  /* ── the time of day ── */
  const c = new THREE.Color()
  let night = 0
  let bright = 1
  let seen = 0
  let cheerFrom = -9999
  const fog = scene.fog as THREE.Fog
  return {
    cheer: (now: number) => void (cheerFrom = now),
    /** moves everything along, the sky towards the hour it should be; gives back how dark it is, 0 to 1 */
    step(now: number, hour: number): number {
      const h = HOURS[hour % HOURS.length]
      const k = seen ? 1 - Math.exp(-(now - seen) / 700) : 1
      seen = now
      sky.uniforms.top.value.lerp(c.set(h.top), k)
      sky.uniforms.low.value.lerp(c.set(h.low), k)
      fog.color.copy(sky.uniforms.low.value)
      sun.color.lerp(c.set(h.sun), k)
      night += (h.night - night) * k
      bright += (h.bright - bright) * k
      sun.intensity = 2.4 * bright
      air.intensity = 1.3 * bright
      air.groundColor.set('#c98a5a').lerp(c.set('#5a3f9a'), night)
      scene.environmentIntensity = 0.25 * bright
      stars.material.opacity = Math.max(0, night - 0.3) * 1.3
      for (const g of glows) g.m.emissiveIntensity = g.to * night
      lampM.color.set('#fff3dc').lerp(c.set('#ffc861'), night)
      if (calm) {
        crowd(0, 0)
        return night
      }
      balloons.forEach((b, i) => {
        const u = (now * 0.000035 + i * 0.21) % 1
        b.position.y = GROUND + u * 34
        b.position.x = [-7.5, 8.5, -12, 13, 6.4][i] + Math.sin(now * 0.0006 + i * 2) * 0.7
      })
      crowd(now, Math.max(0, 1 - (now - cheerFrom) / 1500))
      return night
    },
  }
}
