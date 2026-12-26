import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Stage } from '../../../match/board3d/stage'

/*
 * Where Spar is played: a bench table outside the house during lights out, by the light of a kerosene lantern.
 * The town behind is dark until the power comes back.
 */

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const LAMP = new THREE.Vector3(2.25, 0, -4.5)

/** old planks with gaps, worn pale where hands have been */
function planks(stage: Stage) {
  const { g, t } = stage.sheet(1536, 1024)
  const rnd = dice(41)
  const tall = 1024 / 6
  for (let p = 0; p < 6; p++) {
    g.save()
    g.beginPath()
    g.rect(0, p * tall, 1536, tall)
    g.clip()
    g.fillStyle = ['#8a5a36', '#94633c', '#805231', '#9a6a42', '#875834', '#906039'][p]
    g.fillRect(0, p * tall, 1536, tall)
    for (let k = 0; k < 70; k++) {
      const y = (p + rnd()) * tall
      g.strokeStyle = rnd() < 0.6 ? `rgba(52,26,12,${0.07 + rnd() * 0.2})` : `rgba(255,220,170,${0.04 + rnd() * 0.12})`
      g.lineWidth = 0.8 + rnd() * 3.2
      g.beginPath()
      g.moveTo(-10, y)
      g.bezierCurveTo(500, y + (rnd() - 0.5) * 26, 1000, y + (rnd() - 0.5) * 26, 1546, y + (rnd() - 0.5) * 12)
      g.stroke()
    }
    g.fillStyle = 'rgba(20,10,6,.9)'
    g.fillRect(0, p * tall, 1536, 5)
    for (const x of [40, 1490]) {
      g.beginPath()
      g.arc(x, (p + 0.5) * tall, 7, 0, 7)
      g.fill()
    }
    g.restore()
  }
  return t
}

/** the town: compound houses, a mast, trees; `lit` paints only what shines when the power is on */
function town(stage: Stage, lit: boolean) {
  const { g, t } = stage.sheet(2048, 768)
  const rnd = dice(9)
  if (!lit) {
    const sky = g.createLinearGradient(0, 0, 0, 768)
    sky.addColorStop(0, '#0d1638')
    sky.addColorStop(0.6, '#24336b')
    sky.addColorStop(1, '#46508c')
    g.fillStyle = sky
    g.fillRect(0, 0, 2048, 768)
    for (let k = 0; k < 230; k++) {
      g.fillStyle = `rgba(225,232,255,${0.25 + rnd() * 0.7})`
      g.fillRect(rnd() * 2048, rnd() * 430, 1 + rnd() * 3, 1 + rnd() * 3)
    }
    g.fillStyle = '#f3efd8'
    g.beginPath()
    g.arc(560, 150, 40, 0, 7)
    g.fill()
    g.fillStyle = '#14204b'
    g.beginPath()
    g.arc(578, 140, 35, 0, 7)
    g.fill()
  }
  const place = dice(77)
  const house = (x: number, w: number, h: number, c: string, roof: string) => {
    const y = 768 - h
    if (!lit) {
      g.fillStyle = c
      g.fillRect(x, y, w, h)
      g.fillStyle = roof
      g.beginPath()
      g.moveTo(x - 18, y + 4)
      g.lineTo(x + w * 0.24, y - 46)
      g.lineTo(x + w * 0.8, y - 46)
      g.lineTo(x + w + 18, y + 4)
      g.fill()
    }
    for (let wx = x + 24; wx < x + w - 44; wx += 74)
      for (let wy = y + 34; wy < 700; wy += 92) {
        const on = place() < 0.8
        if (lit && on) {
          g.shadowColor = '#ffb84d'
          g.shadowBlur = 34
          g.fillStyle = place() < 0.75 ? '#ffd98a' : '#d8f0ff'
        } else if (lit) continue
        else {
          place()
          g.fillStyle = '#0b1230'
        }
        g.fillRect(wx, wy, 40, 48)
        g.shadowBlur = 0
      }
  }
  const row: [number, number, number, string, string][] = [[-30, 330, 300, '#1b2650', '#121a3a'], [330, 250, 220, '#202c5c', '#151e42'], [610, 380, 340, '#18234b', '#0f1736'], [1020, 270, 240, '#212d5e', '#161f45'], [1320, 350, 310, '#1a254e', '#111939'], [1700, 380, 250, '#1f2a58', '#141d40']]
  for (const h of row) house(...h)
  return t
}

export function buildNight(stage: Stage) {
  const { scene, keep, put } = stage
  const paint = (color: string, roughness = 0.7, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))

  /* light: the lantern's, thrown wide over the cards, and a little moon */
  const key = stage.addSun('#ffcf96', 3.7, [3.6, 12, -5.5], 0.5, 1)
  key.target.position.set(0, 0, 0)
  const moon = new THREE.HemisphereLight('#8296ee', '#2c2a55', 0.8)
  scene.add(moon)
  const front = new THREE.DirectionalLight('#ffe9cf', 0.42)
  front.position.set(-2, 7, 9)
  scene.add(front)
  const glow = new THREE.PointLight('#ff9a3c', 16, 14, 1.6)
  glow.position.set(LAMP.x, 1.7, LAMP.z)
  scene.add(glow)

  put(new RoundedBoxGeometry(17, 0.5, 17, 3, 0.1), paint('#3a2738', 0.8), 0, -0.27, 2.6)
  put(new THREE.PlaneGeometry(16.8, 16.8).rotateX(-Math.PI / 2), paint('#b39a98', 0.75, { map: planks(stage) }), 0, 0, 2.6, false)

  const dark = put(new THREE.PlaneGeometry(38, 14.25), keep(new THREE.MeshBasicMaterial({ map: town(stage, false), fog: false })), 0, 0.4, -13, false)
  dark.receiveShadow = false
  const windows = keep(new THREE.MeshBasicMaterial({ map: town(stage, true), transparent: true, opacity: 0, fog: false, blending: THREE.AdditiveBlending, depthWrite: false }))
  put(new THREE.PlaneGeometry(38, 14.25), windows, 0, 0.4, -12.95, false)
  put(new THREE.PlaneGeometry(90, 60).rotateX(-Math.PI / 2), paint('#161d42', 1), 0, -6.6, -10, false)

  /* the lantern */
  const tin = paint('#c23a22', 0.42, { metalness: 0.35 })
  const { x, z } = LAMP
  const turn = (pts: [number, number][], mat: THREE.Material, casts = true) => put(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 28), mat, x, 0, z, casts)
  turn([[0, 0], [0.62, 0], [0.66, 0.08], [0.62, 0.42], [0.4, 0.56], [0.3, 0.72], [0, 0.72]], tin)
  turn([[0.46, 2.02], [0.5, 2.1], [0.34, 2.3], [0.3, 2.52], [0.12, 2.62], [0, 2.62]], tin)
  const glass = keep(new THREE.MeshBasicMaterial({ color: '#ffb65a', transparent: true, opacity: 0.32, depthWrite: false }))
  turn([[0.3, 0.72], [0.47, 1.05], [0.5, 1.4], [0.4, 1.8], [0.34, 2.04]], glass, false)
  for (const s of [-1, 1]) {
    put(new THREE.CylinderGeometry(0.045, 0.045, 1.9, 8), tin, x + s * 0.6, 1.2, z)
    put(new THREE.BoxGeometry(0.3, 0.07, 0.07), tin, x + s * 0.48, 2.13, z)
  }
  const hoop = put(new THREE.TorusGeometry(0.62, 0.028, 8, 30, Math.PI), paint('#777', 0.4, { metalness: 0.7 }), x, 2.1, z)
  hoop.rotation.x = -0.25
  const flame = put(new THREE.SphereGeometry(0.15, 14, 12), keep(new THREE.MeshBasicMaterial({ color: '#fff1b8' })), x, 1.2, z, false)
  // the light round it, always facing you
  const haze = stage.sheet(128)
  const hz = haze.g.createRadialGradient(64, 64, 4, 64, 64, 64)
  hz.addColorStop(0, 'rgba(255,190,90,.8)')
  hz.addColorStop(0.35, 'rgba(255,150,50,.26)')
  hz.addColorStop(1, 'rgba(255,130,40,0)')
  haze.g.fillStyle = hz
  haze.g.fillRect(0, 0, 128, 128)
  const halo = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: haze.t, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })))
  halo.position.set(x, 1.35, z)
  halo.scale.setScalar(5)
  scene.add(halo)

  /* what else is on the table: groundnuts in a tin plate, bottle caps, a box of matches */
  const rnd = dice(5)
  const plate = new THREE.LatheGeometry([[0, 0.05], [0.7, 0.05], [0.95, 0.24], [1, 0.24], [0.74, 0], [0, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 36)
  put(plate, paint('#dfe6ee', 0.35, { metalness: 0.4 }), -2.75, 0, -3.9)
  const nut = keep(new THREE.CapsuleGeometry(0.085, 0.1, 4, 8))
  const nuts = keep(new THREE.InstancedMesh(nut, paint('#c98d52', 0.8), 34))
  const o = new THREE.Object3D()
  for (let i = 0; i < 34; i++) {
    const a = rnd() * 6.3
    const r = i > 30 ? 1.2 + rnd() * 0.5 : Math.sqrt(rnd()) * 0.62
    o.position.set(-2.75 + Math.cos(a) * r, i > 30 ? 0.08 : 0.13 + (0.62 - r) * 0.3, -3.9 + Math.sin(a) * r)
    o.rotation.set(rnd() * 3, rnd() * 3, 1.4)
    o.updateMatrix()
    nuts.setMatrixAt(i, o.matrix)
  }
  nuts.castShadow = true
  scene.add(nuts)
  const box = put(new RoundedBoxGeometry(0.95, 0.24, 0.6, 2, 0.03), paint('#e9b22c', 0.8), 4.1, 0.12, -1.7)
  box.rotation.y = 0.5
  const lid = put(new THREE.PlaneGeometry(0.7, 0.38).rotateX(-Math.PI / 2), paint('#b8321f', 0.8), 4.1, 0.245, -1.7, false)
  lid.rotation.y = 0.5
  for (const [cx, cz, c] of [[-3.7, -0.9, '#d3412b'], [-4.3, -0.2, '#2f8f5f'], [3.8, -0.4, '#e8b52a']] as const) put(new THREE.CylinderGeometry(0.2, 0.24, 0.11, 18), paint(c, 0.4, { metalness: 0.4 }), cx, 0.055, cz)

  /* two moths that can't leave the lantern alone */
  const wing = keep(new THREE.MeshBasicMaterial({ color: '#ffe9c4', side: THREE.DoubleSide }))
  const moths = [0, 1].map(() => {
    const m = new THREE.Mesh(keep(new THREE.CircleGeometry(0.075, 3)), wing)
    scene.add(m)
    return m
  })

  let on = 0
  let want = 0
  let knock = 0
  let hush = 0
  let hushed = 0
  return {
    /** the power comes back, or goes */
    power(yes: boolean) {
      want = yes ? 1 : 0
    },
    /** the last card is coming: everything but the lantern's circle goes darker */
    tense(yes: boolean) {
      hushed = yes ? 1 : 0
    },
    /** a card hits the table: the flame jumps */
    bump(hard: number) {
      knock = Math.max(knock, hard)
    },
    step(now: number) {
      const t = now / 1000
      // old bulbs stutter before they catch
      on += (want - on) * 0.09
      const k = want && on < 0.8 ? (Math.sin(t * 47) > -0.1 ? on : on * 0.25) : on
      windows.opacity = k
      hush += (hushed - hush) * 0.04
      front.intensity = 0.42 - hush * 0.22
      moon.intensity = 0.8 + k * 1.5 - hush * (1 - k) * 0.4
      moon.color.set('#8296ee').lerp(new THREE.Color('#ffe6c0'), k)
      knock *= 0.93
      const f = 1 + Math.sin(t * 9) * 0.03 + Math.sin(t * 23.7) * 0.03 - knock * (0.35 + 0.3 * Math.sin(t * 60))
      key.intensity = 3.7 * f
      glow.intensity = 16 * f
      halo.material.opacity = 0.85 * f
      flame.scale.set(0.9 + f * 0.1, 1.5 * f, 0.9 + f * 0.1)
      moths.forEach((m, i) => {
        const a = t * (2.1 + i * 0.7) + i * 2.4
        m.position.set(x + Math.cos(a) * (0.9 + 0.3 * Math.sin(t * 1.7 + i)), 1.6 + Math.sin(t * 3.1 + i * 2) * 0.5, z + Math.sin(a) * 0.8 + 0.2)
        m.rotation.set(Math.sin(t * 40) * 0.9, a, 0)
      })
    },
  }
}
