import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Stage } from '../../../match/board3d/stage'

/*
 * Where it's played: a drinking spot at night. Wine-red tiles, one lamp over the table and the rest in the
 * dark, bulbs on a string, plastic chairs, a crate of empties, and the house rule on a board. Everything is in
 * table widths, and nothing here moves. Shadows are painted on, so there's no light to drop on a slow phone.
 */

export const NIGHT = '#1f0b16'
const FLOOR = -0.72

type At = [x: number, z: number, turn: number]

export function buildSpot(stage: Stage, K: number) {
  const { keep, sheet } = stage
  const spot = new THREE.Group()
  spot.scale.setScalar(K)
  stage.scene.add(spot)
  const mat = (color: string, roughness = 0.6, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))
  const add = (to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(keep(geo), m)
    o.position.set(x, y, z)
    to.add(o)
    return o
  }
  const flat = (w: number, d = w) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2)

  /* ── the floor: cement tiles, and the lamp's light on them ── */
  const tile = sheet(256)
  {
    const g = tile.g
    for (const [x, y, c] of [[0, 0, '#6e2338'], [128, 0, '#5c1b2e'], [0, 128, '#5c1b2e'], [128, 128, '#6e2338']] as const) {
      g.fillStyle = c
      g.fillRect(x, y, 128, 128)
    }
    // a small star in the middle of each tile
    for (const cx of [64, 192]) for (const cy of [64, 192]) {
      g.fillStyle = cx === cy ? '#a5603f' : '#8f4a55'
      g.beginPath()
      for (let k = 0; k < 16; k++) {
        const r = k % 2 ? 8 : 20
        g.lineTo(cx + Math.sin((k * Math.PI) / 8) * r, cy - Math.cos((k * Math.PI) / 8) * r)
      }
      g.fill()
    }
    g.strokeStyle = '#3d101e'
    g.lineWidth = 4
    g.strokeRect(0, 0, 128, 128)
    g.strokeRect(128, 128, 128, 128)
    g.strokeRect(0, 0, 256, 256)
    tile.t.wrapS = tile.t.wrapT = THREE.RepeatWrapping
    tile.t.repeat.set(16, 16)
  }
  add(spot, flat(9), keep(new THREE.MeshBasicMaterial({ map: tile.t, toneMapped: false, fog: false })), 0, FLOOR)
  const glow = sheet(512)
  {
    const r = glow.g.createRadialGradient(256, 256, 40, 256, 256, 256)
    r.addColorStop(0, 'rgba(31,11,22,0)')
    r.addColorStop(0.32, 'rgba(31,11,22,.12)')
    r.addColorStop(0.62, 'rgba(31,11,22,.72)')
    r.addColorStop(1, NIGHT)
    glow.g.fillStyle = r
    glow.g.fillRect(0, 0, 512, 512)
  }
  const dusk = keep(new THREE.MeshBasicMaterial({ map: glow.t, transparent: true, depthWrite: false, toneMapped: false, fog: false }))
  add(spot, flat(9), dusk, 0, FLOOR + 0.004).renderOrder = 1

  /* ── shadows and light, painted ── */
  const blob = (color: string, hard = 0) => {
    const b = sheet(64)
    const r = b.g.createRadialGradient(32, 32, 32 * hard, 32, 32, 32)
    r.addColorStop(0, color)
    r.addColorStop(1, 'rgba(0,0,0,0)')
    b.g.fillStyle = r
    b.g.fillRect(0, 0, 64, 64)
    return b.t
  }
  const dark = keep(new THREE.MeshBasicMaterial({ map: blob('rgba(12,3,8,.75)', 0.45), transparent: true, depthWrite: false, toneMapped: false, fog: false }))
  const shade = (to: THREE.Object3D, w: number, d = w) => void (add(to, flat(w, d), dark, 0, FLOOR + 0.008).renderOrder = 2)

  const things: { g: THREE.Group; stand: At; lie: At }[] = []
  /** where it goes when the table stands up the screen, and when it lies across it */
  const thing = (stand: At, lie: At) => {
    const g = new THREE.Group()
    spot.add(g)
    things.push({ g, stand, lie })
    return g
  }

  /* ── plastic chairs ── */
  const chair = (color: string, stand: At, lie: At) => {
    const g = thing(stand, lie)
    const m = mat(color, 0.42)
    shade(g, 0.72)
    add(g, new RoundedBoxGeometry(0.4, 0.03, 0.4, 3, 0.015), m, 0, FLOOR + 0.38, 0)
    const back = add(g, new RoundedBoxGeometry(0.4, 0.36, 0.03, 3, 0.015), m, 0, FLOOR + 0.56, -0.22)
    back.rotation.x = -0.22
    const gap = mat('#2a0d1a', 0.9)
    for (const x of [-0.11, 0, 0.11]) add(back, new THREE.BoxGeometry(0.035, 0.22, 0.034), gap, x, 0.01, 0)
    for (const x of [-1, 1]) {
      add(g, new RoundedBoxGeometry(0.045, 0.025, 0.36, 3, 0.012), m, x * 0.21, FLOOR + 0.52, -0.02)
      for (const z of [-1, 1]) add(g, new THREE.BoxGeometry(0.035, 0.5, 0.035), m, x * 0.19, FLOOR + 0.25, z * 0.18)
    }
  }
  chair('#cdc3b2', [-0.92, -1.62, 0.5], [-0.22, -1.16, 0.3])
  chair('#d97a22', [1.02, 0.72, -1.9], [1.05, -1.12, -0.5])
  chair('#cdc3b2', [-1.08, 0.35, 1.35], [1.66, 0.5, -1.7])

  /* ── a small round table with somebody's drinks on it ── */
  {
    const g = thing([0.98, -1.5, 0], [-1.72, -0.35, 0])
    shade(g, 0.86)
    add(g, new THREE.CylinderGeometry(0.29, 0.29, 0.025, 48), mat('#2f8f83', 0.4), 0, FLOOR + 0.55)
    add(g, new THREE.TorusGeometry(0.285, 0.013, 8, 48).rotateX(Math.PI / 2), mat('#d9c08f', 0.4), 0, FLOOR + 0.56)
    add(g, new THREE.CylinderGeometry(0.03, 0.05, 0.54, 12), mat('#22333a', 0.5), 0, FLOOR + 0.27)
    const glass = mat('#5a2c12', 0.15)
    const cap = mat('#f2c230', 0.35)
    for (const [x, z] of [[-0.12, -0.05], [0.08, -0.14]]) {
      add(g, new THREE.CylinderGeometry(0.035, 0.035, 0.13, 20), glass, x, FLOOR + 0.63, z)
      add(g, new THREE.CylinderGeometry(0.014, 0.032, 0.08, 16), glass, x, FLOOR + 0.735, z)
      add(g, new THREE.CylinderGeometry(0.017, 0.017, 0.012, 14), cap, x, FLOOR + 0.78, z)
    }
    for (const [x, z] of [[0.02, 0.08], [0.15, 0.03]]) {
      add(g, new THREE.CylinderGeometry(0.036, 0.03, 0.09, 24, 1, true), mat('#dfeef2', 0.1, { transparent: true, opacity: 0.45, side: THREE.DoubleSide }), x, FLOOR + 0.61, z)
      add(g, new THREE.CircleGeometry(0.032, 24).rotateX(-Math.PI / 2), mat('#b8551c', 0.15), x, FLOOR + 0.635, z)
    }
  }

  /* ── a crate of empties ── */
  {
    const g = thing([-0.98, -0.62, 0.12], [0.36, -1.12, 0.06])
    shade(g, 0.72, 0.6)
    const yellow = mat('#f0b01e', 0.5)
    const w = 0.44
    const d = 0.32
    for (const s of [-1, 1]) {
      add(g, new RoundedBoxGeometry(w, 0.24, 0.025, 2, 0.01), yellow, 0, FLOOR + 0.12, (s * d) / 2)
      add(g, new RoundedBoxGeometry(0.025, 0.24, d, 2, 0.01), yellow, (s * w) / 2, FLOOR + 0.12, 0)
    }
    add(g, flat(w, d), mat('#3b1a10', 0.9), 0, FLOOR + 0.03)
    for (const k of [-1, 0, 1]) add(g, new THREE.BoxGeometry(0.012, 0.17, d), yellow, k * 0.11, FLOOR + 0.1, 0)
    for (const k of [-0.5, 0.5]) add(g, new THREE.BoxGeometry(w, 0.17, 0.012), yellow, 0, FLOOR + 0.1, k * 0.107)
    const green = mat('#1f7a45', 0.15)
    const brown = mat('#5a2c12', 0.15)
    for (let i = 0; i < 12; i++) {
      if (i === 5 || i === 10) continue // somebody's still drinking those
      const x = ((i % 4) - 1.5) * 0.11
      const z = (Math.floor(i / 4) - 1) * 0.107
      const m = i % 3 ? green : brown
      add(g, new THREE.CylinderGeometry(0.036, 0.036, 0.17, 18), m, x, FLOOR + 0.11, z)
      add(g, new THREE.CylinderGeometry(0.014, 0.034, 0.08, 16), m, x, FLOOR + 0.235, z)
    }
  }

  /* ── the house rule ── */
  {
    const g = thing([0.01, -1.86, 0], [-0.84, -0.92, 0])
    const b = sheet(512, 300)
    b.g.fillStyle = '#23302c'
    b.g.fillRect(0, 0, 512, 300)
    b.g.fillStyle = 'rgba(255,255,255,.05)'
    for (let k = 0; k < 9; k++) b.g.fillRect(20 + k * 53, 20 + (k % 3) * 40, 90, 34)
    b.g.textAlign = 'center'
    b.g.fillStyle = '#fff6e0'
    b.g.font = '800 86px "Bricolage Grotesque", sans-serif'
    b.g.fillText('WINNER', 256, 132)
    b.g.fillStyle = '#ffcf4a'
    b.g.fillText('STAYS ON', 256, 226)
    b.t.needsUpdate = true
    shade(g, 0.8, 0.55)
    const board = new THREE.Group()
    board.position.y = 0.1
    board.scale.setScalar(0.72)
    board.rotation.x = -1.05
    g.add(board)
    add(board, new RoundedBoxGeometry(0.6, 0.37, 0.025, 2, 0.01), mat('#a8672f', 0.5))
    add(board, new THREE.PlaneGeometry(0.55, 0.32), keep(new THREE.MeshBasicMaterial({ map: b.t, toneMapped: false })), 0, 0, 0.014)
  }

  /* ── bulbs on a string ── */
  const bulb = keep(new THREE.SphereGeometry(0.026, 14, 10))
  const lit = keep(new THREE.MeshBasicMaterial({ color: '#ffe9b0', toneMapped: false }))
  const halo = keep(new THREE.MeshBasicMaterial({ map: blob('rgba(255,178,72,.6)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))
  const wire = mat('#120609', 0.9)
  const string = (stand: At, lie: At, long: number, n: number) => {
    const g = thing(stand, lie)
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, k) => {
      const u = k / 12
      return new THREE.Vector3((u - 0.5) * long, 0.12 - Math.sin(((u * 3) % 1) * Math.PI) * 0.12, Math.sin(((u * 3) % 1) * Math.PI) * 0.1)
    }))
    add(g, new THREE.TubeGeometry(curve, 90, 0.005, 5), wire)
    for (let k = 0; k < n; k++) {
      const p = curve.getPoint((k + 0.5) / n)
      const b = new THREE.Mesh(bulb, lit)
      b.position.copy(p).y -= 0.03
      g.add(b)
      add(g, flat(0.34), halo, p.x, p.y - 0.02, p.z).renderOrder = 3
    }
  }
  string([0, -1.32, 0], [0, -0.82, 0], 4.4, 18)

  return {
    /** `lying`: the table is across the screen */
    lay(lying: boolean) {
      for (const { g, stand, lie } of things) {
        const [x, z, turn] = lying ? lie : stand
        g.position.set(x, 0, z)
        g.rotation.y = turn
      }
    },
  }
}
