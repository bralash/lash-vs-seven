import * as THREE from 'three'
import { buildCrowd, type Fan } from '../../../match/board3d/crowd'
import { buildFigure, cheering, despair, planted, type Costume, type Stance } from '../../../match/board3d/figure'
import { PARTY, lumps, scraps } from '../../../match/board3d/lumps'
import { createStage } from '../../../match/board3d/stage'
import { palm, sky, tree } from '../../../match/board3d/village'
import { SHOW_MS, beatOf, type AmpeLive, type Foot, type Seat } from '../engine'

/*
 * The school yard at break: the two of them face you side by side on a chalk circle, the class round them clapping.
 * You're always on the left. Left and right are the screen's, as everywhere in this game.
 */

export interface YardView {
  /** the match's clock */
  t: number
  live: AmpeLive
  mine: Seat
  /** your foot for this exchange, for you only */
  pick: Foot
}
export type YardScene = Awaited<ReturnType<typeof createYardScene>>

const APART = 1.22
const CIRCLE = 2.25
const SHIRTS = ['#fb4707', '#1c49f5']
const DUST = ['#f0cf9c', '#d9a86c', '#fff0d2']
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const both = (u: number) => clamp(u) ** 2 * (3 - 2 * clamp(u))

export async function createYardScene(host: HTMLElement, onFail: () => void, read: () => YardView) {
  await document.fonts.load('800 40px "Bricolage Grotesque"').catch(() => {})
  const corners = [[-2.35, 0, 3], [2.35, 0, 3], [-2.2, 4.7, 0], [2.2, 4.7, 0]].map((p) => new THREE.Vector3(...p))
  const stage = await createStage(host, onFail, { background: '#cdeaf0', fog: [26, 70], exposure: 1, environment: 0.4, from: [0, 0.3, 1], fromWide: [0, 0.24, 1], corners, upright: true }, step)
  const { calm, scene, keep, put, sheet } = stage
  sky(stage, '#58b4e6', '#e4f5ee', '#ffffff', 7)
  const sun = stage.addSun('#fff0cf', 3.9, [7, 14, 9], 0.6, 0.8)
  sun.target.position.set(0, 0, -2)
  scene.add(new THREE.HemisphereLight('#e4f4ff', '#d39a5e', 1.1))
  const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...extra }))

  /* ── swept sand, the chalk circle, a hopscotch somebody left ── */
  const N = 1024
  const sand = sheet(N)
  {
    const { g } = sand
    const m = N / 20
    g.fillStyle = '#eec38a'
    g.fillRect(0, 0, N, N)
    // the marks of the morning's broom
    for (let k = 0; k < 900; k++) {
      g.strokeStyle = k % 2 ? 'rgba(255,238,205,.35)' : 'rgba(186,126,70,.2)'
      g.lineWidth = 1.5
      const x = Math.random() * N
      const y = Math.random() * N
      g.beginPath()
      g.arc(x, y + 60, 60 + Math.random() * 20, -2, -1.1)
      g.stroke()
    }
    for (let k = 0; k < 2600; k++) {
      g.fillStyle = k % 2 ? 'rgba(255,244,220,.4)' : 'rgba(140,84,40,.22)'
      g.fillRect(Math.random() * N, Math.random() * N, 2, 2)
    }
    const c = N / 2
    for (const [w, a] of [[9, 0.45], [5.5, 0.9]]) {
      g.strokeStyle = `rgba(255,255,255,${a})`
      g.lineWidth = w
      g.beginPath()
      g.arc(c, c, CIRCLE * m, 0, 7)
      g.stroke()
      for (const [i, j] of [[0, 0], [1, 0], [2, -0.5], [2, 0.5], [3, 0], [4, -0.5], [4, 0.5]]) g.strokeRect(c - 6.6 * m + j * 44, c + 1.4 * m - i * 44, 44, 44)
    }
  }
  put(new THREE.PlaneGeometry(20, 20).rotateX(-Math.PI / 2), mat('#ffffff', { map: sand.t }), 0, 0, 0, false)
  put(new THREE.PlaneGeometry(150, 150).rotateX(-Math.PI / 2), mat('#ecc088'), 0, -0.03, 0, false)

  /* ── the school ── */
  const l = lumps()
  const box = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, turn?: [number, number, number]) => l.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, turn)
  const Z = -11
  box(24, 4.4, 4, '#ffd3c2', 0, 2.2, Z - 2)
  box(24.1, 1.3, 4.1, '#e07a5f', 0, 0.65, Z - 2)
  box(25, 0.3, 2.6, '#e9ddc8', 0, 0.15, Z + 1)
  for (let k = 0; k < 7; k++) {
    const x = -10.8 + k * 3.6
    box(0.26, 4, 0.26, '#fffaf0', x, 2.1, Z + 2)
    box(0.36, 0.7, 0.36, '#3aa79b', x, 0.6, Z + 2)
  }
  for (let k = 0; k < 6; k++) {
    const x = -9 + k * 3.6
    if (k % 3 === 1) {
      box(1.3, 2.7, 0.12, '#3aa79b', x, 1.65, Z + 0.04)
      box(1.1, 1.1, 0.14, '#53beb1', x, 2.2, Z + 0.05)
    } else {
      box(2.1, 1.5, 0.12, '#fffaf0', x, 2.45, Z + 0.04)
      for (let j = 0; j < 5; j++) box(1.9, 0.18, 0.2, '#58788f', x, 1.9 + j * 0.27, Z + 0.08, [0.5, 0, 0])
    }
  }
  // the roof: a long slope over the verandah
  box(26, 0.14, 5, '#c4553f', 0, 4.95, Z + 0.4, [0.24, 0, 0])
  for (let k = 0; k < 27; k++) box(0.12, 0.1, 5, '#a94433', -12.8 + k * 0.985, 5.06, Z + 0.4, [0.24, 0, 0])
  // the flag on its pole, benches, a bell on a post
  l.add(new THREE.CylinderGeometry(0.07, 0.1, 9, 8), '#fffaf0', 6.4, 4.5, -7.4)
  for (const [i, c] of ['#ce1126', '#fcd116', '#0a7a4a'].entries()) box(2.2, 0.45, 0.04, c, 7.55, 8.5 - i * 0.45, -7.4)
  l.add(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 5).rotateX(Math.PI / 2), '#1c1512', 7.55, 8.05, -7.36)
  for (const x of [-8.4, 8.6]) {
    box(2.6, 0.14, 0.7, '#b9713f', x, 0.7, -3.4)
    for (const e of [-1, 1]) box(0.14, 0.7, 0.6, '#8b4f2b', x + e, 0.35, -3.4)
  }
  tree(l, -8.6, -6.4, 2, '#3f9a56')
  tree(l, 11.6, -7, 1.7, '#57a84e')
  tree(l, -16, -12, 2.2, '#4d9f4a')
  palm(l, 13.5, -14, 2, 0.8)
  palm(l, -12.8, -16, 2.1, -0.7)
  scene.add(l.mesh(stage))
  // its name over the verandah
  const name = sheet(1024, 128)
  name.g.fillStyle = '#23483f'
  name.g.fillRect(0, 0, 1024, 128)
  name.g.strokeStyle = '#c98a4e'
  name.g.lineWidth = 14
  name.g.strokeRect(5, 5, 1014, 118)
  name.g.fillStyle = '#fffaf0'
  name.g.font = '800 62px "Bricolage Grotesque", sans-serif'
  name.g.textAlign = 'center'
  name.g.textBaseline = 'middle'
  name.g.fillText('LASH & SEVEN BASIC SCHOOL', 512, 68, 960)
  put(new THREE.PlaneGeometry(9, 1.12), mat('#ffffff', { map: name.t }), 0, 5.95, Z + 1.6)

  /* ── the class, in uniform, in a ring that's open on your side ── */
  const fans: Fan[] = []
  for (let row = 0; row < 2; row++) {
    const r = 5 + row * 1.15
    const n = 15 + row * 3
    for (let k = 0; k < n; k++) {
      const a = Math.PI * (-0.08 + (1.16 * k) / (n - 1))
      const [x, z] = [Math.cos(a) * r, -Math.sin(a) * r * 0.8 - 0.4]
      fans.push({ x, y: 0, z, s: 1.12 + ((k * 7 + row * 5) % 5) * 0.05, turn: Math.atan2(-x, -z), beat: k * 1.9 + row * 2.7 })
    }
  }
  const crowd = buildCrowd(stage, fans, { shirts: [['#ffc531', '#fff3dc', '#a85a32', '#ffc531', '#fff3dc'], []], casts: true })
  const bits = scraps(stage, 110, 0.17)
  const seats = [read().mine, 1 - read().mine]
  const girls = seats.map((s) => buildFigure(stage, { size: 1, kit: { shirt: SHIRTS[s], shorts: '#7a4526' } }))

  /* ── L and R chalked on the ground, and the ring that closes on the circle as the kick comes ── */
  const flat = (color: string, extra: THREE.MeshBasicMaterialParameters = {}) => keep(new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false, ...extra }))
  const letters = ['L', 'R'].map((c, i) => {
    const { g, t } = sheet(256)
    g.fillStyle = '#ffffff'
    g.font = '800 200px "Bricolage Grotesque", sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(c, 128, 138)
    const x = i ? 1.6 : -1.6
    const m = put(new THREE.PlaneGeometry(1.05, 1.05).rotateX(-Math.PI / 2), flat('#ffffff', { map: t }), x, 0.02, 2.05, false)
    const disc = put(new THREE.CircleGeometry(0.62, 36).rotateX(-Math.PI / 2), flat('#1c1512'), x, 0.014, 2.05, false)
    m.receiveShadow = disc.receiveShadow = false
    return { m, disc }
  })
  const ring = put(new THREE.RingGeometry(0.965, 1, 72).rotateX(-Math.PI / 2), flat('#fff6a8'), 0, 0.012, 0, false)

  /* ── jump, clap, kick ── */
  const side: Stance['hands'] = [[-0.3, -0.98, -0.1], [0.3, -0.98, -0.1]]
  const together: Stance['hands'] = [[0.38, 0.1, -0.66], [-0.38, 0.1, -0.66]]
  const flung: Stance['hands'] = [[-0.85, 0.35, -0.15], [0.85, 0.35, -0.15]]
  const stance = (v: YardView, who: 0 | 1, now: number): Stance => {
    const { live: g, t } = v
    const seat = seats[who]
    const x = who ? APART : -APART
    const at = (y = 0, z = 0) => [x, y, z] as const
    const bob = calm ? 0 : Math.sin(now * 0.0052 + who * 1.3) * 0.045
    const ready: Stance = { at: at(), turn: Math.PI, low: 0.07 + bob, hands: side, feet: planted, face: 'idle' }
    const last = g.last
    const kickAt = g.start - SHOW_MS
    if (last && (g.result || t < g.start) && t >= kickAt - 200) {
      const foot = last.feet[seat]
      const won = last.winner === seat
      const e = t - kickAt
      const hop = calm ? 0 : Math.abs(Math.sin(now * 0.0088 + who)) * 0.55
      if (g.result && e > 700) return won ? { at: at(hop), turn: Math.PI, hands: cheering(now), feet: planted, face: 'win' } : { at: at(), turn: Math.PI, low: 0.72, bow: 0.25, hands: despair, feet: [[-0.36, 0.1, 0.1], [0.36, 0.1, 0.1]], face: 'sulk' }
      if (!foot) return { at: at(), turn: Math.PI, low: 0.12, bow: 0.2, hands: [[-0.2, -1, -0.15], [0.2, -1, -0.15]], feet: planted, face: 'shock' }
      // the foot's out: to its side of the screen, and towards you (their right is your left)
      if (e < 720) {
        const out: Stance['feet'] = foot === -1 ? [[-0.2, 0.1, 0.1], [0.86, 0.62, -0.86]] : [[-0.86, 0.62, -0.86], [0.2, 0.1, 0.1]]
        return { at: at(), turn: Math.PI, low: 0.1, lean: foot * 0.24, bow: -0.14, hands: flung, feet: out, face: 'idle' }
      }
      if (last.winner === -1) return { ...ready, face: 'shock' }
      return won ? { at: at(hop * 0.8), turn: Math.PI, hands: cheering(now), feet: planted, face: 'win' } : { at: at(), turn: Math.PI, low: 0.1, hands: despair, feet: planted, face: 'ouch' }
    }
    if (!g.start || g.result) return ready
    const u = (t - g.start) / beatOf(g.n)
    if (u < 0) return ready
    const air = (from: number, to: number, high: number) => {
      const k = (u - from) / (to - from)
      return calm ? 0 : 4 * k * (1 - k) * high
    }
    if (u < 0.09) return { at: at(), turn: Math.PI, low: 0.42, bow: 0.18, hands: [[-0.42, -0.86, 0.4], [0.42, -0.86, 0.4]], feet: planted, face: 'idle' }
    if (u < 0.37) return { at: at(air(0.09, 0.37, 0.85)), turn: Math.PI, hands: [[-0.62, 0.72, -0.1], [0.62, 0.72, -0.1]], feet: [[-0.3, 0.32, 0.3], [0.3, 0.32, 0.3]], face: 'idle' }
    if (u < 0.62) return { at: at(), turn: Math.PI, low: 0.2 - 0.12 * both((u - 0.4) / 0.2), hands: u < 0.52 ? together : [[-0.5, -0.1, -0.5], [0.5, -0.1, -0.5]], feet: planted, face: 'idle' }
    if (u < 0.7) return { at: at(), turn: Math.PI, low: 0.42, bow: 0.18, hands: [[-0.42, -0.86, 0.4], [0.42, -0.86, 0.4]], feet: planted, face: 'idle' }
    // up again, both feet tucked away: nobody can tell which one's coming
    if (u < 1) return { at: at(air(0.7, 1.02, 0.95)), turn: Math.PI, hands: flung, feet: [[-0.2, 0.5, 0.5], [0.2, 0.5, 0.5]], face: 'idle' }
    return { at: at(), turn: Math.PI, low: 0.34, hands: flung, feet: [[-0.2, 0.12, 0.15], [0.2, 0.12, 0.15]], face: 'idle' }
  }

  let shown = -1
  let landed = 0
  let hushAt = 0
  let next = 0
  let drawn = 0
  function step(now: number) {
    const v = read()
    const { live: g, t } = v
    for (const who of [0, 1] as const) girls[who].pose(stance(v, who, now), now, drawn ? 42 : 0)
    drawn++

    const n = g.last?.n ?? 0
    if (shown < 0) shown = t < g.start - SHOW_MS + 400 ? n - 1 : n
    if (g.last && n !== shown) {
      shown = n
      const { winner, feet } = g.last
      stage.shake(0.1)
      feet.forEach((f, s) => f && bits.burst(now, [(seats[0] === s ? -APART : APART) + f * 0.5, 0.06, 0.7], 9, 1.3, DUST, 560))
      if (winner !== -1) {
        crowd.mood(1)
        hushAt = now + (g.result ? 9e9 : 1000)
        bits.burst(now, [winner === seats[0] ? -APART : APART, 3.4, 0.2], 16, 2.6, PARTY, 1200)
      }
    }
    if (hushAt && now > hushAt) {
      hushAt = 0
      crowd.mood(0)
    }
    if (g.result && now > next) {
      next = now + 280
      bits.burst(now, [(Math.random() - 0.5) * 4, 4.4, -0.5], 12, 3, PARTY, 1700, { big: 1.2 })
    }

    const u = g.start && !g.result ? (t - g.start) / beatOf(g.n) : -1
    // back on the ground after the first jump: a puff of dust
    if (u > 0.37 && u < 0.6 && landed !== g.n) {
      landed = g.n
      for (const x of [-APART, APART]) bits.burst(now, [x, 0.05, 0.1], 6, 1, DUST, 420, { big: 0.8 })
    }
    ring.visible = u >= 0 && u <= 1
    ring.scale.setScalar(CIRCLE * (1 + 0.55 * (1 - clamp(u))))
    ;(ring.material as THREE.MeshBasicMaterial).opacity = 0.25 + 0.75 * clamp(u)
    letters.forEach(({ m, disc }, i) => {
      const on = v.pick === (i ? 1 : -1)
      disc.visible = on
      ;(m.material as THREE.MeshBasicMaterial).opacity = on ? 1 : 0.85
      ;(m.material as THREE.MeshBasicMaterial).color.set(on ? '#ffe39a' : '#ffffff')
      const k = m.scale.x + ((on ? 1.12 : 1) - m.scale.x) * 0.3
      m.scale.setScalar(k)
      disc.scale.setScalar(k)
    })
    crowd.step(now)
    bits.step(now)
    return true
  }

  await stage.warm()
  stage.enter([0, 6.5, 15], [0, 2.4, -3], 1300)
  stage.wake()
  return { dress: (who: 0 | 1, on: Costume) => girls[who].wear(on), stats: stage.stats, dispose: stage.dispose }
}
