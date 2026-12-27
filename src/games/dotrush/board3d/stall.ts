import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Stage } from '../../../match/board3d/stage'
import { HUES } from '../engine'

/*
 * Where Dot Rush is played: a bead seller's table at Krobo market. A felt-lined tray for the beads in play, a strip
 * of calico for each player's string, and the rest of her stock pushed aside. Nothing here moves.
 */

/** the tray's half width, inside its rim; the beads lie inside it */
export const TRAY = 4.2
export const RIM = 0.26
/** a player's calico: middle, and size */
export const CALICO = { x: 2.26, z: -5.5, w: 4.3, d: 1.72 }

const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

/** turmeric cotton, waxed with rings and leaves a little darker than itself */
function waxPrint(stage: Stage) {
  const S = 1024
  const { g, t } = stage.sheet(S)
  g.fillStyle = '#eda62f'
  g.fillRect(0, 0, S, S)
  const step = S / 4
  for (let r = 0; r <= 4; r++)
    for (let c = 0; c <= 4; c++) {
      const x = c * step + (r % 2 ? step / 2 : 0)
      const y = r * step
      for (const [q, col] of [[0.34, '#d98a1f'], [0.29, '#f3b84c'], [0.2, '#d98a1f'], [0.13, '#fbd27c']] as const) {
        g.fillStyle = col
        g.beginPath()
        g.arc(x, y, step * q, 0, 7)
        g.fill()
      }
      g.fillStyle = '#d98a1f'
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2
        g.beginPath()
        g.ellipse(x + Math.cos(a) * step * 0.42, y + Math.sin(a) * step * 0.42, step * 0.05, step * 0.022, a, 0, 7)
        g.fill()
      }
    }
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(5, 4)
  return t
}

/** dark green felt, worn into a hollow where each bead sits */
function felt(stage: Stage) {
  const S = 1024
  const { g, t } = stage.sheet(S)
  g.fillStyle = '#23372f'
  g.fillRect(0, 0, S, S)
  const cell = S / 6
  for (let r = 0; r < 6; r++)
    for (let c = 0; c < 6; c++) {
      const [x, y] = [(c + 0.5) * cell, (r + 0.5) * cell]
      const hollow = g.createRadialGradient(x, y - cell * 0.04, cell * 0.1, x, y, cell * 0.42)
      hollow.addColorStop(0, '#15241e')
      hollow.addColorStop(0.75, '#1b2d26')
      hollow.addColorStop(1, '#23372f')
      g.fillStyle = hollow
      g.fillRect(x - cell / 2, y - cell / 2, cell, cell)
    }
  return t
}

/** calico with a coloured hem, and the lines the strings lie along */
function calico(stage: Stage, hem: string, rows: number) {
  const [W, H] = [1024, Math.round((1024 * CALICO.d) / CALICO.w)]
  const { g, t } = stage.sheet(W, H)
  g.fillStyle = '#fbf0d9'
  g.fillRect(0, 0, W, H)
  g.fillStyle = hem
  g.fillRect(0, 0, W, 22)
  g.fillRect(0, H - 22, W, 22)
  g.strokeStyle = 'rgba(120,84,40,.3)'
  g.lineWidth = 3
  g.setLineDash([9, 9])
  for (let r = 0; r < rows; r++) {
    const y = 22 + ((r + 0.5) / rows) * (H - 44)
    g.beginPath()
    g.moveTo(30, y)
    g.lineTo(W - 30, y)
    g.stroke()
  }
  return t
}

export function buildStall(stage: Stage, rows: number) {
  const { scene, keep, put } = stage
  const paint = (color: string, roughness = 0.7, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))
  stage.addSun('#fff0d6', 3.2, [-7, 17, -4], 0.8, 0.6)
  scene.add(new THREE.HemisphereLight('#fff8ec', '#c98f4a', 1.3))

  put(new THREE.PlaneGeometry(56, 40).rotateX(-Math.PI / 2), paint('#ffffff', 0.95, { map: waxPrint(stage) }), 0, -0.3, 0, false)

  /* the tray */
  const wood = paint('#7a4424', 0.5, { envMapIntensity: 1.4 })
  put(new THREE.PlaneGeometry(TRAY * 2, TRAY * 2).rotateX(-Math.PI / 2), paint('#ffffff', 1, { map: felt(stage) }), 0, 0, 0, false)
  const side = TRAY * 2 + RIM * 2
  for (const s of [-1, 1]) {
    put(new RoundedBoxGeometry(side, 0.62, RIM, 3, 0.1), wood, 0, 0, s * (TRAY + RIM / 2))
    put(new RoundedBoxGeometry(RIM, 0.62, side, 3, 0.1), wood, s * (TRAY + RIM / 2), 0, 0)
  }

  /* each player's calico */
  ;['#ff6f4a', '#3f63f7'].forEach((hem, s) => {
    const x = s ? CALICO.x : -CALICO.x
    put(new RoundedBoxGeometry(CALICO.w, 0.06, CALICO.d, 2, 0.02), paint('#fbf0d9', 0.95), x, -0.26, CALICO.z)
    put(new THREE.PlaneGeometry(CALICO.w, CALICO.d).rotateX(-Math.PI / 2), paint('#ffffff', 0.95, { map: calico(stage, hem, rows) }), x, -0.225, CALICO.z, false)
  })

  /* her stock: every loose bead on the table is one mesh */
  const loose: { x: number; y: number; z: number; s: number; c: string }[] = []
  const rnd = dice(41)
  const mixed = [...HUES, '#fff3dc', '#1fb3b0', '#ff7fa5', '#8a4a22']
  const bowl = (x: number, z: number, r: number, shell: string, colours: string[]) => {
    const m = put(new THREE.LatheGeometry([[0.001, 0], [r * 0.6, 0.02], [r * 0.92, r * 0.28], [r, r * 0.55], [r * 0.93, r * 0.55], [r * 0.85, r * 0.3], [0.001, r * 0.22]].map(([a, b]) => new THREE.Vector2(a, b)), 40), paint(shell, 0.4, { side: THREE.DoubleSide, envMapIntensity: 1.3 }), x, -0.3, z)
    m.receiveShadow = true
    const n = Math.round(r * r * 46)
    for (let k = 0; k < n; k++) {
      const q = Math.sqrt(k / n) * r * 0.84
      const a = k * 2.39996
      loose.push({ x: x + Math.cos(a) * q, y: -0.3 + r * 0.42 + (1 - (q / r) ** 2) * r * 0.2 + rnd() * 0.05, z: z + Math.sin(a) * q, s: 0.13, c: colours[Math.floor(rnd() * colours.length)] })
    }
  }
  /** a finished string, tied and laid down in a ring */
  const hank = (x: number, z: number, r: number, squash: number, turn: number, a: string, b: string) => {
    const n = Math.round((r * (1 + squash) * Math.PI) / 0.25)
    for (let k = 0; k < n; k++) {
      const t = (k / n) * Math.PI * 2
      const [px, pz] = [Math.cos(t) * r, Math.sin(t) * r * squash + Math.sin(t * 3) * 0.07]
      loose.push({ x: x + px * Math.cos(turn) - pz * Math.sin(turn), y: -0.17, z: z + px * Math.sin(turn) + pz * Math.cos(turn), s: k % 6 ? 0.125 : 0.17, c: k % 6 ? a : b })
    }
  }
  bowl(-2.9, 6.7, 1.45, '#c98238', ['#ff7fa5', '#fff3dc', HUES[0]])
  bowl(3.2, 7.1, 1.2, '#2f8f86', [HUES[1], '#fff3dc', HUES[2]])
  hank(0.35, 6.2, 1.05, 0.62, 0.3, HUES[3], '#fff3dc')
  hank(0.55, 8.4, 1.3, 0.55, -0.25, HUES[0], HUES[1])
  bowl(-8.6, -2.4, 2.1, '#c98238', mixed)
  bowl(-8.2, 2.9, 1.6, '#e7e2d6', [HUES[3], '#1fb3b0', '#fff3dc'])
  bowl(8.4, 2.4, 2.2, '#c98238', [HUES[4], '#ff7fa5', HUES[1]])
  bowl(8.3, -2.6, 1.6, '#2f8f86', mixed)
  for (const [x, z, a, b] of [[-13, -4, 0, 1], [-13.2, 0, 2, 0], [-12.8, 4, 4, 1], [12.9, -4, 3, 0], [13.2, 0, 1, 2], [12.8, 4, 0, 3], [-6.6, -7.4, 2, 1], [6.8, -7.2, 4, 1], [6.4, 6.4, 0, 1], [-6.6, 6.6, 2, 3]] as const) hank(x, z, 1.5, 0.7, x * 0.3 + z, HUES[a], HUES[b])
  const rest = new THREE.InstancedMesh(keep(new THREE.SphereGeometry(1, 9, 7)), paint('#ffffff', 0.3, { envMapIntensity: 1.3 }), loose.length)
  const at = new THREE.Matrix4()
  const tint = new THREE.Color()
  loose.forEach((b, k) => {
    rest.setMatrixAt(k, at.makeScale(b.s, b.s, b.s).setPosition(b.x, b.y, b.z))
    rest.setColorAt(k, tint.set(b.c))
  })
  rest.receiveShadow = true
  keep(rest)
  scene.add(rest)

  /* a reel of cotton for the threading */
  const reel = paint('#e9c792', 0.6)
  for (const [y, r, h, m] of [[-0.24, 0.42, 0.1, reel], [0.2, 0.33, 0.8, paint('#fff6e2', 0.9)], [0.64, 0.42, 0.1, reel]] as const) put(new THREE.CylinderGeometry(r, r, h, 24), m, -0.75, y, 7.7)
}
