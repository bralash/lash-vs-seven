import * as THREE from 'three'
import { buildFigure, cheering, despair, hanging, planted, running, type Costume, type Stance } from '../../../match/board3d/figure'
import { PARTY, scraps } from '../../../match/board3d/lumps'
import { createStage } from '../../../match/board3d/stage'
import { FLIGHT, golden, went, worth, type Seat } from '../engine'
import { BALL, EYE, LOOK_Y, RIM, act, block, half, type Act, type Block, type View } from '../ways'
import { buildCourt } from './court'
import { boxHead } from './defender'

/* The two of them shooting at one hoop, as the match says it is (`read`); nothing here decides anything. */

const TALL = 0.56
const SHIRTS = ['#fb4707', '#2456ff']
const GILT = ['#ffd23f', '#fff3b8', '#ffb300']
const FIRE = ['#ffd23f', '#ff8a1f', '#ff4d17']
export type HoopsScene = Awaited<ReturnType<typeof createHoopsScene>>

export async function createHoopsScene(host: HTMLElement, onFail: () => void, read: () => View) {
  const stage = await createStage(host, onFail, { background: '#e9a394', fog: [22, 60], exposure: 1, environment: 0.35, from: [0, 0.2, 1], corners: [], own }, step)
  const { calm, scene, keep, sheet } = stage
  const court = buildCourt(stage)
  const bits = scraps(stage, 150, 0.12)
  const men = SHIRTS.map((shirt) => buildFigure(stage, { size: TALL, kit: { shirt, shorts: '#fffaf0' } }))
  // a defender each, for when one comes over
  const guards = SHIRTS.map(() => {
    const f = buildFigure(stage, { size: TALL * 1.04, kit: { shirt: '#1c1512', shorts: '#3a3554' } })
    f.wear(boxHead())
    f.show(false)
    return f
  })

  /* ── the balls ── */
  const skin = sheet(256, 128)
  {
    const { g } = skin
    g.fillStyle = '#ff8b2e'
    g.fillRect(0, 0, 256, 128)
    g.strokeStyle = '#3a1a10'
    g.lineWidth = 5
    g.beginPath()
    g.moveTo(0, 64)
    g.lineTo(256, 64)
    for (const x of [2, 66, 130, 194]) (g.moveTo(x, 0), g.lineTo(x, 128))
    g.stroke()
  }
  const gilt = keep(new THREE.MeshStandardMaterial({ map: skin.t, color: '#ffe27a', roughness: 0.3, emissive: '#ffb300', emissiveIntensity: 0.65 }))
  const round = keep(new THREE.SphereGeometry(BALL, 22, 14))
  const balls = [0, 1].map(() => {
    const m = keep(new THREE.MeshStandardMaterial({ map: skin.t, roughness: 0.65, emissive: '#ff3c00', emissiveIntensity: 0 }))
    // one in the hands, one on its way
    return { m, two: [0, 1].map(() => {
      const b = new THREE.Mesh(round, m)
      b.castShadow = true
      scene.add(b)
      return b
    }) }
  })

  /* ── the two places each can shoot from: a plain ring close in (it banks), a broken one further out ── */
  const spots = SHIRTS.map((color, s) => {
    const signs = Array.from({ length: 9 }, (_, n) => {
      const { g, t } = sheet(96)
      g.fillStyle = '#fffaf0'
      g.beginPath()
      g.arc(48, 48, 44, 0, 7)
      g.fill()
      g.fillStyle = color
      g.font = '800 70px "Bricolage Grotesque", sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(String(n + 1), 48, 53)
      return t
    })
    const flat = (geo: THREE.BufferGeometry, m: THREE.Material, y: number, order: number) => {
      const o = new THREE.Mesh(keep(geo), m)
      o.position.y = y
      o.renderOrder = order
      scene.add(o)
      return o
    }
    const dashes = () => {
      const l = Array.from({ length: 7 }, (_, k) => new THREE.RingGeometry(0.5, 0.6, 6, 1, (k / 7) * Math.PI * 2, 0.6))
      const geo = new THREE.BufferGeometry()
      const at = l.flatMap((q) => [...q.toNonIndexed().attributes.position.array])
      l.forEach((q) => q.dispose())
      geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
      return geo
    }
    const two = (['near', 'far'] as const).map((side) => {
      const m = keep(new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false }))
      const sign = keep(new THREE.MeshBasicMaterial({ map: signs[0], transparent: true, depthWrite: false, toneMapped: false }))
      const ring = flat((side === 'near' ? new THREE.RingGeometry(0.5, 0.6, 40) : dashes()).rotateX(-Math.PI / 2), m, 0.014, 1)
      const plate = flat(new THREE.PlaneGeometry(0.42, 0.42).rotateX(-Math.PI / 2), sign, 0.016, 2)
      return { side, m, sign, ring, plate }
    })
    return { two, signs, side: s ? 1 : -1 }
  })

  /* ── how they stand ── */
  const wide: Stance['feet'] = [[-0.3, 0.1, 0.02], [0.3, 0.1, -0.06]]
  const tucked: Stance['feet'] = [[-0.2, 0.16, 0.2], [0.2, 0.14, 0.12]]
  const stance = (a: Act, now: number, s: Seat): Stance => {
    const [x, z] = a.at
    const turn = Math.atan2(x, z)
    const base = { at: [x, a.up, z] as const, turn, face: 'idle' as const }
    /** both hands to the ball in front of them, this high */
    const onBall = (y: number, f: number): Stance['hands'] => {
      const up = (y - a.up) / TALL - 1.98 + a.dip * 0.4
      return [[0.2, up, -f / TALL], [-0.2, up, -f / TALL]]
    }
    switch (a.kind) {
      case 'cheer':
        return { at: [x, calm ? 0 : Math.abs(Math.sin(now * 0.0085 + s)) * 0.34, z], turn: Math.PI, hands: cheering(now), feet: planted, face: 'win' }
      case 'sulk':
        return { at: [x, 0, z], turn: Math.PI, low: 0.16, bow: 0.16, hands: despair, feet: planted, face: 'sulk' }
      case 'hold':
        return { ...base, low: 0.42 * a.dip, bow: 0.2 * a.dip, hands: onBall(a.held!.y, a.held!.f), feet: a.up > 0.05 ? tucked : wide }
      case 'after': {
        const l = a.last!
        // the arm stays up after it; then they know
        if (a.since < FLIGHT) return { ...base, hands: [[0.05, 0.75, -0.75], [0.02, 1.1, -0.55]], feet: a.up > 0.05 ? tucked : wide, face: 'idle' }
        return went(l.out) ? { ...base, hands: [[-0.3, -0.5, -0.4], [0.2, 1.05, -0.2]], feet: planted, face: 'win' } : { ...base, low: 0.1, hands: despair, feet: planted, face: 'ouch' }
      }
      case 'run': {
        const n = a.last!
        const dx = n.next.x - n.spot.x
        const dz = n.next.z - n.spot.z
        const way = Math.atan2(-dx * (s ? 1 : -1), -dz)
        return { ...base, turn: a.k > 0.86 ? turn : way, ...running(a.k * Math.max(5, Math.hypot(dx, dz) * 4.6)) }
      }
      default: {
        const b = a.held
        if (!b) return { ...base, hands: hanging, feet: planted }
        // one hand on the bounce
        return { ...base, low: 0.16, bow: 0.16, hands: [[-0.3, -0.72, -0.3], [-0.1, Math.max(-1, (b.y + 0.1) / TALL - 1.8), -b.f / TALL]], feet: wide }
      }
    }
  }

  const guarding = (g: Block, now: number, a: Act): Stance => {
    const [x, z] = g.at
    const base = { at: [x, g.up, z] as const }
    // square to the shooter
    const turn = Math.atan2(-(a.at[0] - x), -(a.at[1] - z))
    switch (g.kind) {
      case 'run':
        return { ...base, turn: Math.atan2(-g.way[0], -g.way[1]), face: 'idle', ...running(g.k * 7) }
      case 'leap':
        return { ...base, turn, hands: [[-0.12, 1.15, -0.3], [0.12, 1.18, -0.34]], feet: tucked, face: g.way[1] ? 'win' : 'shock' }
      case 'off':
        return { ...base, turn, low: 0.2, hands: despair, feet: planted, face: 'ouch' }
      default: {
        const w = calm ? 0 : Math.sin(now * 0.012) * 0.16
        return { ...base, turn, low: 0.12, hands: [[-0.42 + w, 0.98, -0.3], [0.42 + w, 0.98, -0.3]], feet: wide, face: 'idle' }
      }
    }
  }

  /* ── where it's seen from ── */
  let knock = { at: -9999, by: 0 }
  let shape = 1
  function own(camera: THREE.PerspectiveCamera, now: number, aspect: number) {
    shape = aspect
    const j = calm ? 0 : knock.by * Math.max(0, 1 - (now - knock.at) / 320) ** 2
    camera.position.set(0, EYE.y, EYE.z)
    camera.lookAt(Math.sin(now * 0.09) * j, LOOK_Y + Math.cos(now * 0.11) * j, 0)
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half(aspect)))
  }

  const seen = ['', '']
  const spun = new THREE.Vector3()
  let posed = false
  function step(now: number) {
    const v = read()
    const hot = [false, false]
    for (const s of [0, 1] as Seat[]) {
      const a = act(v, s)
      hot[s] = a.hot
      men[s].pose(stance(a, now, s), now, !posed ? 0 : a.kind === 'hold' ? 26 : 60)

      const { two: [held, sent], m } = balls[s]
      held.material = a.gold[0] ? gilt : m
      sent.material = a.gold[1] ? gilt : m
      const flame = a.hot || (a.last?.hot && a.since < FLIGHT)
      m.emissiveIntensity = flame ? 0.55 + (calm ? 0 : Math.sin(now * 0.02) * 0.2) : 0
      held.visible = !!a.held
      if (a.held) {
        const turn = a.kind === 'run' ? 0 : Math.atan2(...a.at)
        // to the right hand while it's bouncing, square in front once it's going up
        const off = a.kind === 'ready' ? 0.2 : 0
        held.position.set(a.at[0] - Math.sin(turn) * a.held.f + Math.cos(turn) * off, a.held.y, a.at[1] - Math.cos(turn) * a.held.f - Math.sin(turn) * off)
        if (a.gold[0] && !calm && Math.random() < 0.3) bits.burst(now, held.position, 1, 0.8, GILT, 520, { big: 0.9, up: 1.5, fall: 0.3 })
        else if (flame && !calm && Math.random() < 0.2) bits.burst(now, held.position, 1, 0.5, FIRE, 420, { big: 1.1, up: 2, fall: -0.6 })
      }
      sent.visible = !!a.ball
      if (a.ball) {
        spun.copy(sent.position)
        sent.position.set(...a.ball)
        if (spun.distanceTo(sent.position) < 1.5) sent.rotation.x += spun.distanceTo(sent.position) * 1.6
        sent.scale.setScalar(Math.min(1, (1700 - a.since) / 250))
        if (a.gold[1] && !calm && a.since < FLIGHT) bits.burst(now, sent.position, 2, 0.5, GILT, 560, { big: 1.2, up: 0.6, fall: 0.3 })
        else if (a.last!.hot && !calm && a.since < FLIGHT) bits.burst(now, sent.position, 2, 0.45, FIRE, 460, { big: 1.3, up: 1, fall: 0.2 })
      }

      // where they can shoot from, and what it's worth from there
      const me = s === v.mine
      const run = v.runs[s]
      for (const { side, m: paint, sign, ring, plate } of spots[s].two) {
        const from = run.turn[side]
        const on = v.cheer === null && a.kind !== 'after'
        ring.visible = plate.visible = on
        if (!on) continue
        const x = spots[s].side * from.x
        ring.position.x = x
        ring.position.z = from.z
        plate.position.x = x + spots[s].side * 0.78
        plate.position.z = from.z + 0.12
        // the one you've gone for stands out; until then, both
        const passed = run.spot && run.spot !== from
        paint.opacity = (me ? 0.95 : 0.4) * (passed ? 0.3 : 1)
        sign.opacity = (me ? 1 : 0.55) * (passed ? 0.3 : 1)
        ring.scale.setScalar(me && !calm && !passed ? 1 + Math.sin(now * 0.006) * 0.04 : 1)
        sign.map = spots[s].signs[Math.min(9, worth(from, side, run.ride)) - 1]
      }

      // the defender
      const g = block(v, s, a)
      guards[s].show(!!g)
      if (g) guards[s].pose(guarding(g, now, a), now, g.kind === 'leap' ? 40 : 80)

      // the moment it gets there (nothing for one that was over before this came up)
      const k = a.last && v.cheer === null && a.since >= FLIGHT ? `${v.seed}:${a.last.d}` : ''
      if (k && seen[s] !== k) {
        seen[s] = k
        const l = a.last!
        if (posed && a.since < FLIGHT + 400) {
          if (went(l.out)) {
            court.swish(now)
            if (l.out === 'in') court.clang(now, 0.05)
            if (l.out === 'clean') bits.burst(now, [0, RIM.y - 0.2, 0], 14, 1.6, PARTY, 900)
            if (me) knock = { at: now, by: l.out === 'clean' ? 0.05 : 0.025 }
          } else if (l.out !== 'short' && l.out !== 'block') {
            court.clang(now, l.out === 'long' ? 0.12 : 0.09)
            if (me) knock = { at: now, by: 0.05 }
          }
        }
      }
    }
    court.gild(v.cheer === null && golden(v.golds, v.t[v.mine]))
    court.mood(v.cheer !== null ? 1 : hot[0] ? 0.8 : 0.12, v.cheer !== null ? 1 : hot[1] ? 0.8 : 0.12)
    posed = true
    court.step(now)
    bits.step(now)
    return true
  }

  await stage.warm()
  stage.wake()
  const at = new THREE.Vector3()
  return {
    dress: (side: 0 | 1, on: Costume) => men[side].wear(on),
    /** where a spot on the court is on the page, and how many pixels a metre is there */
    place(x: number, y: number, z: number) {
      const p = stage.onPage(at.set(x, y, z))
      return { ...p, m: stage.onPage(at.set(x + 1, y, z)).x - p.x }
    },
    shape: () => shape,
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
