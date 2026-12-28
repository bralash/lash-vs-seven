import * as THREE from 'three'
import { buildFigure, cheering, despair, planted, running, type Costume, type Stance } from '../../../match/board3d/figure'
import { PARTY, scraps } from '../../../match/board3d/lumps'
import { createStage } from '../../../match/board3d/stage'
import { FLIGHT_MS, RUN_MS, closeCall, colOf, isHigh, landing, scored, type Kick, type Seat, type Spot } from '../engine'
import { BALL, GOAL_H, GOAL_W, SPOT, buildPark } from './park'

/*
 * A kick in the park, from wherever it's best seen: behind the ball while you aim, behind the goal while you keep and
 * for the kick itself, then up close with whoever's happy (or isn't). The match says what's happening through `read`;
 * nothing here decides anything.
 *
 * The match measures x the way the keeper sees it, so it's the other way round here (−x).
 */

export interface KickView {
  /** the match's clock */
  t: number
  /** the kick just taken, and its own clock (slowed through a close call) */
  last: Kick | null
  kt: number
  /** when the ball's struck, once that's set */
  strike: number
  cam: 'keeper' | 'shooter'
  shooter: Seat
  /** your dive, while you can still change it, and whether the six spots show */
  dive: Spot | null
  zones: boolean
  aim: { x: number; y: number } | null
  /** on easy: where their keeper's leaning (a spot), and which side their shooter's going to */
  giveaway: Spot | null
  tell: number
  winner: Seat | null
}
export type KickScene = Awaited<ReturnType<typeof createKickScene>>

const TALL = 0.56
const KEEP_Z = 0.45
/** a man's reach, feet to gloves, in the scene */
const REACH = 3.1 * TALL
const SHIRTS = ['#fb4707', '#1c49f5']
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const lerp = (a: number, b: number, u: number) => a + (b - a) * u
const out = (u: number) => 1 - (1 - clamp(u)) ** 2
const both = (u: number) => clamp(u) ** 2 * (3 - 2 * clamp(u))
/** after the flight: when it cuts to someone's face */
const CLOSE_MS = 720

export async function createKickScene(host: HTMLElement, onFail: () => void, read: () => KickView) {
  const stage = await createStage(host, onFail, { background: '#ffe0ac', fog: [34, 90], exposure: 1, environment: 0.35, from: [0, 0.2, 1], corners: [], own }, step)
  const { calm, scene, keep, sheet } = stage
  const park = buildPark(stage)
  const bits = scraps(stage, 130, 0.13)
  const men = SHIRTS.map((shirt) => buildFigure(stage, { size: TALL, kit: { shirt, shorts: '#fffaf0' } }))

  /* ── the ball ── */
  const skin = sheet(256, 128)
  {
    const { g } = skin
    g.fillStyle = '#ffffff'
    g.fillRect(0, 0, 256, 128)
    g.fillStyle = '#1c1512'
    for (let r = 0; r < 3; r++) for (let k = 0; k < 5; k++) {
      const w = r === 1 ? 13 : 17
      g.beginPath()
      for (let a = 0; a < 5; a++) g.lineTo(26 + k * 51 + (r % 2) * 25 + Math.cos(a * 1.257 - 1.57) * w, 24 + r * 40 + Math.sin(a * 1.257 - 1.57) * 12)
      g.fill()
    }
  }
  const ball = stage.put(new THREE.SphereGeometry(BALL, 24, 16), keep(new THREE.MeshStandardMaterial({ map: skin.t, roughness: 0.5 })))
  const flat = (color: string, opacity = 1) => keep(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: false, toneMapped: false, fog: false, side: THREE.DoubleSide }))

  /* ── in goal: the six spots ── */
  const box = sheet(192, 128)
  {
    const { g } = box
    g.strokeStyle = '#ffffff'
    g.lineWidth = 5
    g.setLineDash([13, 10])
    g.strokeRect(7, 7, 178, 114)
  }
  const cellW = (GOAL_W * 2) / 3
  const cell = keep(new THREE.PlaneGeometry(cellW, GOAL_H / 2))
  const lines = flat('#ffffff', 0.85)
  lines.map = box.t
  const fill = flat('#ffd23f', 0.5)
  const at = (s: Spot) => [-colOf(s) * cellW, (isHigh(s) ? 0.75 : 0.25) * GOAL_H, 0.02] as const
  const zones = ([0, 1, 2, 3, 4, 5] as Spot[]).map((s) => {
    const m = new THREE.Mesh(cell, lines)
    m.position.set(...at(s))
    m.renderOrder = 5
    scene.add(m)
    return m
  })
  const picked = new THREE.Mesh(cell, fill)
  picked.renderOrder = 4
  scene.add(picked)

  /* ── shooting: the aim ── */
  const ringM = flat('#fffaf0')
  const reticle = new THREE.Group()
  for (const geo of [new THREE.RingGeometry(0.27, 0.35, 32), new THREE.CircleGeometry(0.07, 16), ...[0, 1, 2, 3].map((k) => new THREE.PlaneGeometry(0.22, 0.07).translate(0.46, 0, 0).rotateZ((k * Math.PI) / 2))]) {
    const m = new THREE.Mesh(keep(geo), ringM)
    m.renderOrder = 6
    reticle.add(m)
  }
  const edge = new THREE.Mesh(keep(new THREE.RingGeometry(0.35, 0.4, 32)), flat('#1c1512', 0.65))
  edge.renderOrder = 6
  reticle.add(edge)
  scene.add(reticle)

  /* ── the ball's way there ── */
  const B = new THREE.Vector3()
  const targetOf = (k: Kick) => ({ x: -k.x * GOAL_W, y: Math.max(BALL, k.y * GOAL_H) })
  const held = (k: Kick) => k.outcome === 'saved' && colOf(k.dive) === 0
  const ballAt = (k: Kick | null, kt: number) => {
    if (!k) return B.set(0, BALL, SPOT)
    const T = targetOf(k)
    const dt = kt - k.strike
    const u = dt / FLIGHT_MS
    // a save is made at his gloves, a little in front of the line
    const end = k.outcome === 'saved' || k.outcome === 'tips' || k.outcome === 'tipsIn' ? KEEP_Z + 0.15 : 0
    if (u <= 0) return B.set(0, BALL, SPOT)
    if (u <= 1) return B.set(lerp(0, T.x, u), lerp(BALL, T.y, u) + 0.5 * Math.sin(Math.PI * u) * (T.y > 1 ? 0.6 : 1), lerp(SPOT, end, u))
    const s = (dt - FLIGHT_MS) / 1000
    const v = out(s / 0.45)
    const side = Math.sign(T.x) || 1
    /** falling from h, with a bounce or two */
    const drop = (h: number, from = 0) => {
      let q = Math.max(0, s - from)
      let e = Math.max(0, h - BALL)
      let up = 0
      for (let b = 0; b < 4; b++) {
        const dur = Math.sqrt((2 * e) / 9.8) * (up ? 2 : 1)
        if (q < dur) return BALL + (up ? Math.sqrt(2 * 9.8 * e) * q - 4.9 * q * q : e - 4.9 * q * q)
        q -= dur
        e *= 0.3
        up = 1
      }
      return BALL
    }
    switch (k.outcome) {
      case 'goal':
      case 'tipsIn':
        return B.set(T.x * 0.98, drop(T.y, 0.12), lerp(end, -1.45, out(s / 0.13)) + 0.35 * both((s - 0.15) / 0.6))
      case 'saved':
        return held(k) ? B.set(0, 1.02 + (isHigh(k.dive) ? 0.5 * (1 - out(s / 0.3)) : -0.4 * (1 - out((s - 0.3) / 0.4))), KEEP_Z + 0.4) : B.set(T.x + side * 1.5 * v, drop(T.y), lerp(end, 3, out(s / 1.1)))
      case 'tips':
        return B.set(T.x + side * 2.2 * v, drop(T.y + 0.5 * Math.sin(Math.min(1, s / 0.4) * Math.PI)), lerp(end, -1.9, v))
      case 'post':
      case 'bar':
        return B.set(T.x * lerp(1, 0.55, out(s / 1.2)), drop(Math.min(T.y, GOAL_H)), lerp(0, 4.6, out(s / 1.2)))
      default:
        return B.set(T.x * (1 + s * 0.5), Math.max(BALL, T.y + s * 1.2 - s * s * 2), -s * 9)
    }
  }

  /* ── the two of them ── */
  const calmHands: Stance['hands'] = [[-0.55, -0.5, -0.55], [0.55, -0.5, -0.55]]
  const reach: Stance['hands'] = [[0.12, 1.15, -0.15], [-0.12, 1.15, -0.15]]
  const wide: Stance['feet'] = [[-0.46, 0.1, 0], [0.46, 0.1, 0]]
  const hug: Stance['hands'] = [[0.16, -0.42, -0.62], [-0.16, -0.42, -0.62]]
  const where = [new THREE.Vector3(), new THREE.Vector3()]
  let lastPose = 0

  const keeperStance = (v: KickView, now: number): Stance => {
    const beat = calm ? 0 : now * 0.0075
    const k = v.last
    if (!k) {
      const pick = v.cam === 'keeper' ? v.dive : v.giveaway
      if (pick !== null) {
        const c = colOf(pick)
        const high = isHigh(pick)
        return { at: [-c * 0.42, 0, KEEP_Z], turn: Math.PI, low: high ? 0.08 : 0.42, lean: c * 0.26, bow: 0.1, hands: high ? [[-0.4, 0.95, -0.2], [0.4, 0.95, -0.2]] : [[-0.7, -0.62, -0.5], [0.7, -0.62, -0.5]], feet: wide, face: 'idle' }
      }
      // on his toes, side to side, arms going now and then
      const wave = v.cam === 'shooter' && Math.sin(now * 0.0011) > 0.35
      return { at: [Math.sin(beat * 0.33) * 0.3, Math.abs(Math.sin(beat)) * 0.05, KEEP_Z], turn: Math.PI, low: 0.2, lean: Math.sin(beat * 0.33) * 0.08, bow: 0.12, hands: wave ? [[-0.75, 0.62 + Math.sin(now * 0.012) * 0.35, -0.1], [0.75, 0.62 - Math.sin(now * 0.012) * 0.35, -0.1]] : calmHands, feet: wide, face: 'idle' }
    }
    const dt = v.kt - k.strike
    const after = dt - FLIGHT_MS
    const c = colOf(k.dive)
    const high = isHigh(k.dive)
    const T = targetOf(k)
    const touched = k.outcome === 'saved' || k.outcome === 'tips' || k.outcome === 'tipsIn'
    const kept = k.outcome === 'saved' || k.outcome === 'tips'
    const beaten = scored(k.outcome)
    const u = out((dt - 90) / (FLIGHT_MS - 90))
    if (c === 0) {
      if (after < 260) {
        const y = high ? Math.sin(clamp(dt / (FLIGHT_MS + 260)) * Math.PI) * 0.5 : 0
        return high
          ? { at: [0, y, KEEP_Z], turn: Math.PI, hands: reach, feet: [[-0.3, 0.2, 0.1], [0.3, 0.1, 0]], face: 'idle' }
          : { at: [0, 0, KEEP_Z], turn: Math.PI, low: 0.72 * u, bow: 0.55 * u, hands: [[0.05, -0.85, -0.7], [-0.05, -0.85, -0.7]], feet: wide, face: 'idle' }
      }
      if (kept) return { at: [0, calm ? 0 : Math.abs(Math.sin(now * 0.008)) * 0.16, KEEP_Z], turn: Math.PI, hands: hug, feet: planted, face: 'win' }
    } else {
      const lie = high ? 0.95 : 1.36
      // the gloves get there: feet as far back along him as he's long
      const gx = touched ? T.x : -c * 2.7
      const own = high ? 1.75 : 0.42
      const gy = touched ? lerp(own, T.y, k.outcome === 'saved' ? 1 : 0.6) : own
      const fx = gx + c * Math.sin(lie) * REACH
      const fy = Math.max(0.02, gy - Math.cos(lie) * REACH)
      const up = both((after - 520) / 330)
      if (after < 520 || (!kept && after < 900) || (beaten && after < CLOSE_MS + 1700)) {
        const fall = both(after / 300)
        return { at: [fx * u, lerp(fy * Math.sin((u * Math.PI) / 2), 0.16, fall), KEEP_Z], turn: Math.PI, roll: c * lerp(lie * u, 1.45, fall), hands: after > 420 && !kept ? [[-0.2, 0.7, -0.3], [0.2, 0.8, -0.3]] : reach, feet: [[-0.2, 0.2, 0.25], [0.24, 0.1, 0]], face: after > 60 && beaten ? 'ouch' : 'idle' }
      }
      if (kept || !beaten) return { at: [fx, up > 0.98 && !calm ? Math.abs(Math.sin(now * 0.009)) * 0.3 : 0.12 * (1 - up), KEEP_Z], turn: Math.PI, roll: c * 1.45 * (1 - up), hands: cheering(now), feet: planted, face: 'win' }
    }
    if (beaten) return { at: [where[1 - k.shooter].x, 0, KEEP_Z], turn: Math.PI, low: 0.3, bow: 0.2, hands: despair, feet: wide, face: 'sulk' }
    return { at: [0, 0, KEEP_Z], turn: Math.PI, hands: cheering(now), feet: planted, face: 'win' }
  }

  const FROM = [2, SPOT + 2.1] as const
  const TO = [0.42, SPOT + 0.42] as const
  const shooterStance = (v: KickView, now: number): Stance => {
    const k = v.last
    const strike = k ? k.strike : v.strike
    if (!strike || v.t < strike - RUN_MS) {
      const breath = calm ? 0 : Math.sin(now * 0.003) * 0.03
      return { at: [FROM[0], 0, FROM[1]], turn: 0.55, low: 0.03 + breath, hands: [[-0.34, -0.72, 0.12], [0.34, -0.72, 0.12]], feet: planted, face: 'idle' }
    }
    if (!k && v.t < strike) {
      const u = clamp((v.t - (strike - RUN_MS)) / RUN_MS)
      const e = u * u * 0.4 + u * 0.6
      const base = { at: [lerp(FROM[0], TO[0], e), 0, lerp(FROM[1], TO[1], e)] as const, turn: 0.45 * (1 - u), lean: v.tell * 0.3, face: 'idle' as const }
      // the last step: planted, the foot drawn back
      if (u > 0.86) return { ...base, low: 0.14, bow: 0.1, hands: [[-0.8, 0.1, -0.3], [0.7, -0.4, 0.5]], feet: [[-0.2, 0.1, -0.25], [0.24, 0.72, 0.95]] }
      return { ...base, ...running(u * 15) }
    }
    const dt = k ? v.kt - k.strike : v.t - strike
    const after = dt - FLIGHT_MS
    const [x, z] = TO
    if (after < 120) {
      const f = both(dt / 130)
      const down = both((dt - 260) / 260)
      return { at: [x, 0, z - 0.25 * f], turn: 0, low: 0.06, bow: -0.12 * f + 0.1 * down, hands: [[-0.85, 0.05, 0.3], [0.8, 0.05, -0.35]], feet: [[-0.2, 0.1, 0], [0.12, lerp(lerp(0.72, 0.85, f), 0.1, down), lerp(lerp(0.95, -1, f), -0.3, down)]], face: 'idle' }
    }
    const s = after / 1000
    if (scored(k!.outcome)) {
      const go = out((after - 120) / 900)
      switch (k!.n % 4) {
        case 0: // both feet off the ground
          return { at: [x, calm ? 0 : Math.abs(Math.sin(now * 0.0085)) * 0.42, z - 0.4 * go], turn: 0, hands: cheering(now), feet: [[-0.25, 0.15, 0.2], [0.25, 0.15, 0.2]], face: 'win' }
        case 1: // sliding on his knees
          return { at: [x, 0, z - 1.6 * go], turn: 0, low: 0.74, bow: -0.22, hands: [[-0.95, 0.5, -0.1], [0.95, 0.5, -0.1]], feet: [[-0.3, 0.12, 0.62], [0.3, 0.12, 0.62]], face: 'win' }
        case 2: // an aeroplane
          return { at: [x + Math.sin(s * 2.6) * 0.5, 0, z - 1.2 * go], ...running(calm ? 0 : now * 0.014), turn: 0, lean: Math.sin(s * 5) * 0.3, hands: [[-1.12, 0.1, 0], [1.12, 0.1, 0]], face: 'win' }
        default: // a fist, again and again
          return { at: [x, 0, z - 0.5 * go], turn: 0, low: 0.16 + (calm ? 0 : Math.abs(Math.sin(now * 0.009)) * 0.18), hands: [[-0.4, -0.7, -0.2], [0.26, 0.5 + (calm ? 0 : Math.sin(now * 0.018) * 0.3), -0.5]], feet: wide, face: 'win' }
      }
    }
    if (k!.n % 2 || v.winner !== null) return { at: [x, 0, z], turn: 0, low: 0.5, bow: 0.45, hands: [[0, -0.8, -0.42], [0, -0.8, -0.42]], feet: wide, face: 'sulk' }
    return { at: [x, 0, z], turn: 0, low: 0.05, bow: -0.06, hands: despair, feet: planted, face: 'shock' }
  }

  /* ── where it's seen from ── */
  let shape = 1
  let perPx = 0.02
  let knock = { at: -9999, by: 0 }
  const eye = new THREE.Vector3()
  const look = new THREE.Vector3()
  function own(camera: THREE.PerspectiveCamera, now: number, aspect: number) {
    const v = read()
    shape = aspect
    const k = v.last
    const after = k ? v.kt - k.strike - FLIGHT_MS : -1
    let half: number
    let far: number
    if (k && after > CLOSE_MS) {
      // up close: whoever it went well for, or whoever's just missed
      const good = scored(k.outcome)
      const keeps = k.outcome === 'saved' || k.outcome === 'tips'
      const p = where[keeps ? 1 - k.shooter : k.shooter]
      const push = calm ? 0 : clamp((after - CLOSE_MS) / 1600)
      const d = 4.4 - push * 0.5
      const s = good ? 1 : -1
      eye.set(p.x + 1.2 * s, 1.15, p.z + (keeps ? d : -d))
      look.set(p.x, k.outcome === 'goal' && k.n % 4 === 1 ? 0.95 : 1.18, p.z)
      far = eye.distanceTo(look)
      half = Math.max(1.35, 1.15 / aspect)
      park.fromBehind(!keeps)
    } else if (v.cam === 'shooter') {
      const in_ = v.strike && !calm ? 1.3 * both((v.t - (v.strike - RUN_MS)) / RUN_MS) : 0
      eye.set(0, 2.1, SPOT + 6.4 - in_)
      look.set(0, 0.45, 0)
      far = SPOT + 6.4
      half = Math.max(4.15 / aspect, 3.1)
      park.fromBehind(false)
    } else {
      eye.set(0, 4.5, -11)
      look.set(0, 1.75, 0)
      far = 11.3
      half = Math.max(4.2 / aspect, 2.75)
      // in for a close call
      if (k && closeCall(k) && !calm) {
        const e = both((v.kt - k.strike - FLIGHT_MS * 0.45) / (FLIGHT_MS * 0.5)) * (1 - both((after - 250) / 300))
        const T = targetOf(k)
        look.x += T.x * 0.55 * e
        look.y += (T.y - 1.75) * 0.4 * e
        half *= 1 - 0.34 * e
      }
      park.fromBehind(true)
    }
    const j = calm ? 0 : knock.by * Math.max(0, 1 - (now - knock.at) / 350) ** 2
    look.x += Math.sin(now * 0.09) * j
    look.y += Math.cos(now * 0.11) * j
    camera.position.copy(eye)
    camera.lookAt(look)
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half / far))
    const slot = host.parentElement
    if (slot) perPx = (half * 2) / Math.max(1, slot.clientHeight)
  }

  /* ── every frame ── */
  let kicked = 0
  let landed = -1
  let first = true
  function step(now: number) {
    const v = read()
    const k = v.last
    const keeper = (1 - v.shooter) as Seat
    const quick = lastPose ? 65 : 0
    lastPose = now
    const poses: Stance[] = []
    poses[v.shooter] = shooterStance(v, now)
    poses[keeper] = keeperStance(v, now)
    for (const s of [0, 1] as const) {
      men[s].mitts(s === keeper)
      men[s].pose(poses[s], now, quick)
      where[s].set(...poses[s].at)
    }
    const b = ballAt(k, v.kt)
    const gone = ball.position.distanceTo(b)
    ball.position.copy(b)
    if (gone < 2) ball.rotation.x -= gone / BALL / 2.4

    // what happens as it happens (nothing for a kick that was over before the match came up)
    const strike = k ? k.strike : v.strike
    if (first) {
      first = false
      if (k && v.kt - k.strike > FLIGHT_MS + 600) (kicked = strike), (landed = k.n)
    }
    if (strike && v.t >= strike && kicked !== strike) {
      kicked = strike
      knock = { at: now, by: 0.12 }
      bits.burst(now, [0, 0.08, SPOT], 14, 1.7, ['#e0a071', '#c4683c', '#f0c096'], 620, { big: 0.8 })
    }
    if (k && v.kt >= k.strike + FLIGHT_MS && landed !== k.n) {
      landed = k.n
      const T = targetOf(k)
      if (scored(k.outcome)) {
        park.net(T.x, T.y, 0.75, now)
        park.mood(1)
        knock = { at: now, by: 0.16 }
        for (const x of [-GOAL_W, 0, GOAL_W]) bits.burst(now, [x, 2.4, SPOT * 0.45], 22, 3.2, PARTY, 2000, { big: 1.2 })
      } else {
        if (k.outcome === 'post' || k.outcome === 'bar') knock = { at: now, by: 0.3 }
        park.mood(k.outcome === 'saved' || k.outcome === 'tips' ? 0.85 : 0.35)
        if (colOf(k.dive)) bits.burst(now, [where[keeper].x, 0.08, KEEP_Z], 12, 1.5, ['#e0a071', '#c4683c', '#f0c096'], 700, { big: 0.8 })
      }
    }
    if (!k) park.mood(0)

    for (const z of zones) z.visible = v.zones
    picked.visible = v.dive !== null && !k
    if (v.dive !== null) picked.position.set(...at(v.dive))
    fill.opacity = 0.42 + (calm ? 0 : Math.sin(now * 0.006) * 0.1)
    reticle.visible = !!v.aim
    if (v.aim) {
      reticle.position.set(-v.aim.x * GOAL_W, v.aim.y * GOAL_H, 0.1)
      ringM.color.set(landing(v.aim.x, v.aim.y).miss ? '#ff3b1f' : '#fffaf0')
    }
    park.step(now)
    bits.step(now)
    return true
  }

  await stage.warm()
  stage.wake()
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
  const hit = new THREE.Vector3()
  return {
    dress: (side: 0 | 1, on: Costume) => men[side].wear(on),
    /** the spot in the goal under a point on the page */
    spot(px: number, py: number): Spot | null {
      const q = stage.point(px, py).intersectPlane(plane, hit)
      if (!q) return null
      const col = -q.x / GOAL_W < -1 / 3 ? 0 : -q.x / GOAL_W > 1 / 3 ? 2 : 1
      return (col + (q.y > GOAL_H / 2 ? 3 : 0)) as Spot
    },
    /** metres in the goal to a pixel on the page */
    perPx: () => perPx,
    shape: () => shape,
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
