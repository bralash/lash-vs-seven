import * as THREE from 'three'
import type { Costume } from '../../../match/board3d/figure'
import { createStage } from '../../../match/board3d/stage'
import type { Side } from '../../pingpong/engine'
import type { Flight, Lane } from '../engine'
import type { Act, Phase } from '../PongMatch'
import { D, FLOOR, W, buildTable } from './court'
import { NIGHT, buildMarket, type Mood } from './market'
import { buildPlayer, type Doing } from './player'

/*
 * Ping Pong at a real table. It draws whatever `read` says is happening, every frame, and decides nothing: who
 * hits what, and when, is the match's (PongMatch.tsx and engine.ts), the same with or without it.
 */

export interface CourtView {
  /** the rally's clock (it stops while a smash waits on the bat) */
  t: number
  phase: Phase
  flight: Flight | null
  lane: [Lane, Lane]
  act: [Act, Act]
  /** learning: a ring where the ball will reach your bat. `now`: hit it. */
  ring: { to: Lane; left: number; open: boolean; now: boolean } | null
  hits: number
  mood: Mood
}
export interface CourtScene {
  dress(side: Side, on: Costume): void
  stats(): { drawn: number; level: number; ms: number }
  dispose(): void
}

const BALL = 0.11
const TRAIL = 16
const BITS = 90
/** where the ball meets each end's bat, where it lands, and where the players stand */
const contact = (s: Side, lane: Lane, to = new THREE.Vector3()) => to.set(lane * 1.18, 0.5, (s ? -1 : 1) * (D + 0.32))
const landing = (s: Side, lane: Lane) => new THREE.Vector3(lane * 0.88, BALL, (s ? -1 : 1) * D * 0.62)
const standX = (lane: Lane) => lane * 1.9
const STAND_Z = D + 1.1
const HOT = '#ff7a2e'

/** where the ball is at `t`, having left the bat at `a` */
function ballAt(f: Flight, t: number, a: THREE.Vector3, out: THREE.Vector3) {
  const recv = (1 - f.by) as Side
  const way = f.by === 0 ? -1 : 1
  const b = landing(recv, f.to)
  let lift = f.smash ? 0.3 : f.serve ? 0.5 : 0.62
  if (f.fault === 'net') {
    b.set((a.x + b.x) / 2, 0.2, -way * 0.07)
    lift = 0.25
  } else if (f.fault === 'long') {
    b.set(f.to * 1.5, FLOOR + BALL, way * (D + 2.1))
    lift = 1.6
  }
  if (t <= f.tb) {
    const u = Math.max(0, (t - f.t0) / (f.tb - f.t0))
    out.lerpVectors(a, b, u)
    out.y += 4 * lift * u * (1 - u)
    return out
  }
  if (f.fault === 'net') {
    // it drops down the net and rolls back a little
    const u = Math.min(1, (t - f.tb) / 260)
    return out.set(b.x, BALL + (0.2 - BALL) * (1 - u * u), b.z - way * 0.4 * u)
  }
  if (f.fault === 'long') {
    const u = Math.min(1, (t - f.tb) / 420)
    return out.set(b.x, b.y + Math.sin(Math.PI * u) * 0.5, b.z + way * u * 0.9)
  }
  // off the table and up to the bat; past it, and down to the ground, if nobody gets there
  const end = contact(recv, f.to)
  const u = (t - f.tb) / (f.t1 - f.tb)
  out.lerpVectors(b, end, u)
  out.y += 4 * 0.34 * u * (1 - u)
  out.y = Math.max(out.y, u > 1.05 ? FLOOR + BALL : BALL)
  return out
}

export async function createCourtScene(host: HTMLElement, onFail: () => void, read: () => CourtView): Promise<CourtScene> {
  await document.fonts.load('800 60px "Bricolage Grotesque"').catch(() => {})
  const corners = [-1, 1].flatMap((x) => [new THREE.Vector3(x * 2.7, FLOOR, STAND_Z), new THREE.Vector3(x * 2.4, FLOOR + 3.2, -STAND_Z), new THREE.Vector3(x * 2.4, 0, D)])
  const stage = await createStage(host, onFail, { background: NIGHT, fog: [24, 60], exposure: 1.05, environment: 0.32, from: [0, 0.84, 1], fromWide: [0, 0.5, 1], corners }, step)
  const { calm, scene, keep, put, sheet } = stage
  const table = buildTable(stage)
  const market = buildMarket(stage)
  const players = [buildPlayer(stage, 0), buildPlayer(stage, 1)]
  const flat = (color: string, extra: THREE.MeshBasicMaterialParameters = {}) => keep(new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false, ...extra }))

  /* ── the rally's length, on a board behind the far end ── */
  const count = sheet(256, 192)
  const post = keep(new THREE.MeshStandardMaterial({ color: '#4c2f63', roughness: 0.7 }))
  put(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8), post, 0, FLOOR + 0.65, -5.05, false)
  put(new THREE.BoxGeometry(1.36, 1.04, 0.1), post, 0, FLOOR + 1.6, -4.98, false)
  put(new THREE.PlaneGeometry(1.24, 0.93), flat('#ffffff', { map: count.t }), 0, FLOOR + 1.6, -4.92, false)
  let counted = -1
  const write = (n: number) => {
    if (n === counted) return
    counted = n
    const { g, t } = count
    g.fillStyle = n >= 12 ? '#e8332a' : '#17122e'
    g.fillRect(0, 0, 256, 192)
    g.textAlign = 'center'
    g.fillStyle = n >= 12 ? '#fff3dc' : '#b9a5ff'
    g.font = '700 38px "Bricolage Grotesque", sans-serif'
    g.fillText('RALLY', 128, 48)
    g.fillStyle = n >= 6 ? '#ffd35c' : '#fffaf0'
    g.font = '800 124px "Bricolage Grotesque", sans-serif'
    g.fillText(String(n), 128, 162)
    t.needsUpdate = true
  }
  write(0)

  /* ── the ball: its shadow, the streak behind it, the mark where it bounces ── */
  const ballM = keep(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.35, emissive: '#ffffff', emissiveIntensity: 0.45 }))
  const ball = put(new THREE.SphereGeometry(BALL, 24, 18), ballM)
  const soft = sheet(64)
  {
    const r = soft.g.createRadialGradient(32, 32, 4, 32, 32, 32)
    r.addColorStop(0, 'rgba(6,6,30,.8)')
    r.addColorStop(0.55, 'rgba(6,6,30,.55)')
    r.addColorStop(1, 'rgba(6,6,30,0)')
    soft.g.fillStyle = r
    soft.g.fillRect(0, 0, 64, 64)
  }
  const shadowM = flat('#ffffff', { map: soft.t, transparent: true, depthWrite: false })
  const shadow = put(new THREE.PlaneGeometry(0.42, 0.42).rotateX(-Math.PI / 2), shadowM, 0, 0, 0, false)
  shadow.renderOrder = 2
  const bead = keep(new THREE.SphereGeometry(BALL * 0.9, 12, 8))
  const trail = Array.from({ length: TRAIL }, (_, i) => {
    const m = new THREE.Mesh(bead, flat('#fff', { transparent: true, opacity: 0.32 * (1 - i / TRAIL), depthWrite: false }))
    m.scale.setScalar(1 - (i / TRAIL) * 0.8)
    m.renderOrder = 3
    scene.add(m)
    return m
  })
  const markM = flat('#ffffff', { transparent: true, depthWrite: false })
  const mark = put(new THREE.RingGeometry(0.75, 1, 40).rotateX(-Math.PI / 2), markM, 0, 0.012, 0, false)
  mark.renderOrder = 2
  let bouncedAt = -9999

  /* ── learning: the ring, and the letters painted on the ground either side ── */
  const ringM = flat('#ffd35c', { transparent: true, depthTest: false })
  const ring = put(new THREE.RingGeometry(0.86, 1, 48), ringM, 0, 0, 0, false)
  const fullM = flat('#ffffff', { transparent: true, opacity: 0.55, depthTest: false })
  const full = put(new THREE.CircleGeometry(0.86, 40), fullM, 0, 0, 0, false)
  ring.renderOrder = full.renderOrder = 5
  const letters = [-1, 1].map((x) => {
    const s = sheet(128)
    s.g.fillStyle = '#fff'
    s.g.font = '800 118px "Bricolage Grotesque", sans-serif'
    s.g.textAlign = 'center'
    s.g.fillText(x < 0 ? 'L' : 'R', 64, 106)
    const m = flat('#ffffff', { map: s.t, transparent: true, opacity: 0.4, depthWrite: false })
    put(new THREE.PlaneGeometry(1, 1.25).rotateX(-Math.PI / 2), m, x * 2.35, FLOOR + 0.012, 0.6, false)
    return m
  })

  /* ── the sweep of a bat, and bits of paper ── */
  const SWEEP = 12
  const sweeps = [0, 1].map(() => {
    const geo = keep(new THREE.BufferGeometry())
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SWEEP * 6), 3))
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SWEEP * 6), 3))
    geo.setIndex(Array.from({ length: SWEEP - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat())
    const m = new THREE.Mesh(geo, keep(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false })))
    m.frustumCulled = false
    scene.add(m)
    return { geo, was: [] as { p: THREE.Vector3; at: number; k: number }[] }
  })
  const white = new THREE.Color('#ffffff')
  const fire = new THREE.Color(HOT)
  const tint = new THREE.Color()
  const drawSweep = (s: Side, now: number, bat: THREE.Vector3, on: number) => {
    const w = sweeps[s]
    w.was.unshift({ p: bat.clone(), at: now, k: on })
    w.was.length = Math.min(w.was.length, SWEEP)
    const pos = w.geo.attributes.position as THREE.BufferAttribute
    const col = w.geo.attributes.color as THREE.BufferAttribute
    for (let i = 0; i < SWEEP; i++) {
      const q = w.was[Math.min(i, w.was.length - 1)]
      const left = Math.max(0, 1 - (now - q.at) / 190) * (calm ? 0 : 1)
      const wide = 0.28 * left
      pos.setXYZ(i * 2, q.p.x, q.p.y + wide, q.p.z)
      pos.setXYZ(i * 2 + 1, q.p.x, q.p.y - wide, q.p.z)
      tint.copy(q.k > 1 ? fire : white).multiplyScalar(left * Math.min(1, q.k) * (q.k > 1 ? 0.6 : 0.14))
      col.setXYZ(i * 2, tint.r, tint.g, tint.b)
      col.setXYZ(i * 2 + 1, tint.r, tint.g, tint.b)
    }
    pos.needsUpdate = col.needsUpdate = true
  }
  const bits = Array.from({ length: BITS }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), spin: 0, at: 0, life: 0, size: 0 }))
  const scraps = keep(new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(0.13, 0.09)), flat('#ffffff', { side: THREE.DoubleSide }), BITS))
  scraps.frustumCulled = false
  for (let i = 0; i < BITS; i++) scraps.setColorAt(i, white)
  scene.add(scraps)
  let bit = 0
  const burst = (now: number, p: THREE.Vector3, n: number, speed: number, colours: string[], life: number, size = 1) => {
    if (calm) return
    for (let k = 0; k < n; k++) {
      const i = bit++ % BITS
      const a = Math.random() * Math.PI * 2
      const v = speed * (0.4 + Math.random() * 0.6)
      bits[i].p.copy(p)
      bits[i].v.set(Math.cos(a) * v, speed * (0.3 + Math.random() * 0.8), Math.sin(a) * v)
      Object.assign(bits[i], { spin: Math.random() * 14, at: now, life: life * (0.6 + Math.random() * 0.4), size })
      scraps.setColorAt(i, tint.set(colours[k % colours.length]))
    }
    scraps.instanceColor!.needsUpdate = true
  }
  const PARTY = ['#ffc531', '#ff6f4a', '#4ac1a2', '#f0567f', '#fffaf0', '#7f9bff']

  /* ── every frame ── */
  const o = new THREE.Object3D()
  const p = new THREE.Vector3()
  const q = new THREE.Vector3()
  /** the ball in the air, and where it left the bat */
  let cur: Flight | null = null
  const from = new THREE.Vector3()
  let landed = false
  let was = 0
  let leaning = 0
  const men = ([0, 1] as Side[]).map((s) => ({
    x: standX(s === 0 ? -1 : 1),
    z: (s ? -1 : 1) * STAND_Z,
    bat: contact(s, s === 0 ? -1 : 1),
    act: null as Act | null,
    /** where this swing met the ball */
    met: new THREE.Vector3(),
    turn: 0,
    pointAt: 0,
  }))

  function step(now: number) {
    const v = read()
    const dt = Math.min(50, now - was)
    was = now
    const f = v.flight

    /* a shot goes off: it leaves from wherever the bat met the last one */
    const held = cur
    if (f !== cur) {
      if (f) {
        if (held && held.by !== f.by && !held.fault) ballAt(held, f.t0, from.clone(), q)
        else contact(f.by, f.from, q)
        // never from beyond where an arm could be
        q.y = Math.max(0.16, q.y)
        from.copy(q)
        landed = false
        if (f.smash) {
          stage.shake(0.1)
          burst(now, q, 14, 2.6, [HOT, '#ffd35c', '#fffaf0'], 420)
        }
      }
      cur = f
    }

    /* the ball */
    const server = v.phase === 'serve-me' ? 0 : v.phase === 'serve-them' ? 1 : null
    const flying = f && (v.phase === 'rally' || v.phase === 'point') && v.t <= f.t1 + 900
    ball.visible = !!flying || server !== null
    if (flying) {
      ballAt(f, v.t, from, ball.position)
      if (!landed && v.t >= f.tb) {
        landed = true
        if (f.fault === 'net') table.clip(now, ball.position.x, f.by === 0 ? -0.2 : 0.2)
        else if (!f.fault) {
          bouncedAt = now
          mark.position.set(ball.position.x, 0.012, ball.position.z)
          burst(now, mark.position, f.smash ? 9 : 4, f.smash ? 1.7 : 1, ['#dfeaff', '#8fb8ff'], 300, 0.6)
        }
      }
    } else if (server !== null) {
      // tossed up from the free hand
      const s = server ? -1 : 1
      const u = calm ? 0 : Math.abs(Math.sin(now * 0.0031))
      ball.position.set(men[server].x - s * 0.5, FLOOR + 1.95 + u * 0.7, men[server].z - s * 0.75)
    }
    const hot = !!f?.smash && !!flying
    ballM.color.set(hot ? HOT : '#ffffff')
    ballM.emissive.set(hot ? HOT : '#ffffff')
    const over = Math.abs(ball.position.x) < W && Math.abs(ball.position.z) < D && ball.position.y > 0
    const high = ball.position.y - (over ? 0 : FLOOR)
    shadow.visible = ball.visible
    shadow.position.set(ball.position.x, (over ? 0 : FLOOR) + 0.014, ball.position.z)
    shadow.scale.setScalar(0.85 + high * 0.35)
    shadowM.opacity = Math.max(0.3, 1 - high * 0.4)
    trail.forEach((m, i) => {
      const at = v.t - (i + 1) * (hot ? 13 : 9)
      m.visible = !!flying && !!f && at > f.t0 && !calm
      if (!m.visible) return
      ballAt(f!, at, from, m.position)
      const mat = m.material as THREE.MeshBasicMaterial
      mat.color.set(hot ? '#ffb347' : '#ffffff')
      mat.opacity = (hot ? 0.6 : 0.26) * (1 - i / TRAIL)
    })
    const since = (now - bouncedAt) / 330
    mark.visible = since < 1
    mark.scale.setScalar(0.1 + since * 0.36)
    markM.opacity = 0.85 * (1 - since)

    /* the players */
    for (const s of [0, 1] as Side[]) {
      const m = men[s]
      const act = v.act[s]
      const lane = v.lane[s]
      const out = s ? -1 : 1 // away from the table, for them
      if (act !== m.act) {
        if (act.kind === 'swing') {
          // on the ball if there's one to hit, or where one would have been
          if (f && f.by === s && f.t0 === act.at) m.met.copy(from)
          else if (f && f.by !== s && f.to === act.side) ballAt(f, act.at, from, m.met)
          else contact(s, act.side, m.met)
          m.met.y = Math.max(0.16, m.met.y)
          // from where it was drawn back, through the ball
          sweeps[s].was.length = 0
          p.copy(m.met).addScaledVector(q.set(act.side * 0.8, -0.15, s ? -0.45 : 0.45), 1)
          drawSweep(s, now, p, act.smash ? 2 : 1)
          m.bat.copy(m.met)
        }
        if (act.kind === 'point') m.pointAt = now
        m.act = act
      }
      const e = 'at' in act ? v.t - act.at : 9999
      const swinging = act.kind === 'swing' && e < 420
      const over_ = act.kind === 'point'
      const won = over_ && act.won
      const big = over_ && act.game
      const age = now - m.pointAt

      // across to their side of the table, and a step to reach a ball that's early, late or wide
      contact(s, lane, q)
      const dx = swinging ? THREE.MathUtils.clamp((m.met.x - q.x) * 0.7, -0.6, 0.6) : 0
      const dz = swinging ? THREE.MathUtils.clamp((m.met.z - q.z) * 0.75, -1.1, 1.1) : 0
      const x0 = m.x
      const slide = (k: number) => 1 - Math.exp(-dt / k)
      m.x += (standX(lane) + dx - m.x) * slide(swinging ? 35 : 75)
      m.z += (out * STAND_Z + dz - m.z) * slide(swinging ? 40 : 110)
      const speed = dt ? ((m.x - x0) / dt) * 1000 : 0

      /* the bat */
      const fore = s === 0 ? lane < 0 : lane > 0
      const coming = v.phase === 'rally' && !!f && f.by !== s && !f.fault && f.to === lane && v.t > f.tb - 220
      let quick = 65
      if (swinging) {
        const u = Math.min(1, e / 170)
        const k = 1 - (1 - u) ** 2
        const far = act.smash ? 1.35 : 1
        p.copy(m.met)
        p.x -= lane * 0.55 * k * far
        p.y += (act.smash ? -0.12 : 0.5) * k + (act.smash ? 0.25 * Math.sin(u * Math.PI) : 0)
        p.z -= out * 0.75 * k * far
        quick = 12
      } else if (act.kind === 'stretch') {
        contact(s, act.side, p)
        p.z += out * 0.3
        p.x -= lane * 0.35
        p.y -= Math.min(0.5, e / 700)
        quick = 45
      } else if (over_) {
        // up in the air, or trailing on the ground
        const wave = Math.sin(now * 0.014) * 0.14
        const side = s === 0 && m.turn > 0.5 ? -1 : s ? -1 : 1
        if (won) p.set(m.x + side * 0.75 + wave, FLOOR + 3.15, m.z)
        else p.set(m.x + side * 0.72, FLOOR + 1.05, m.z - out * 0.15)
        quick = 90
      } else if (coming) {
        contact(s, lane, p)
        p.x += lane * (fore ? 0.75 : 0.28)
        p.z += out * (fore ? 0.75 : 0.42)
        p.y += 0.12
        quick = 60
      } else {
        // ready, in front of them
        p.set(m.x + out * 0.55, FLOOR + 1.95 + Math.sin(now * 0.004) * 0.03, m.z - out * 0.72)
      }
      m.bat.lerp(p, slide(quick))
      drawSweep(s, now, m.bat, swinging && e < 190 ? (act.kind === 'swing' && act.smash ? 2 : 1) : 0)

      const turn = s === 0 && over_ && age > 180 ? 1 : 0
      m.turn += (turn - m.turn) * slide(90)
      if (Math.abs(turn - m.turn) < 0.01) m.turn = turn
      const doing: Doing = {
        bat: m.bat,
        x: m.x,
        z: m.z,
        speed,
        face: won ? 'win' : over_ ? 'sulk' : act.kind === 'stretch' ? 'ouch' : act.kind === 'sweat' ? 'shock' : 'idle',
        turn: m.turn,
        jump: won && !calm ? Math.abs(Math.sin(age * (big ? 0.0085 : 0.0075))) * (big ? 0.6 : 0.36) : 0,
        slump: over_ && !won ? Math.min(1, age / 260) : 0,
        cheer: won ? 1 : 0,
        toss: server === s ? q.set(ball.position.x, FLOOR + 1.95, ball.position.z) : null,
        now,
      }
      players[s].pose(doing)
      if (big && won && act.kind === 'point' && age < 40) burst(now, p.set(m.x, 1.8, m.z), 40, 3.6, PARTY, 1500, 1.5)
    }

    /* learning */
    const r = v.ring
    ring.visible = full.visible = !!r
    letters.forEach((m, i) => (m.opacity = r && r.to === (i ? 1 : -1) ? 1 : 0.35))
    if (r) {
      contact(0, r.to, ring.position)
      full.position.copy(ring.position)
      ring.rotation.x = full.rotation.x = -0.55
      ring.scale.setScalar(0.3 + r.left * 1.1)
      full.scale.copy(ring.scale)
      ringM.color.set(r.now ? '#ffffff' : '#ffd35c')
      ringM.opacity = r.open ? 1 : 0.65
      full.visible = r.now
    }

    write(v.hits)
    market.mood(v.mood)
    market.step(now)
    table.step(now)

    // the view slides a little towards the side the ball's coming to
    const lean = !calm && v.phase === 'rally' && f?.by === 1 ? -f.to * 0.2 : 0
    leaning += (lean - leaning) * (1 - Math.exp(-dt / 140))
    scene.position.x = leaning

    bits.forEach((b, i) => {
      const t = (now - b.at) / 1000
      const left = b.life ? 1 - (now - b.at) / b.life : 0
      o.position.copy(b.p).addScaledVector(b.v, t)
      o.position.y -= 4.5 * t * t
      o.rotation.set(b.spin * t, b.spin * t * 0.7, b.spin)
      o.scale.setScalar(left > 0 ? b.size * Math.min(1, left * 2) : 0)
      o.updateMatrix()
      scraps.setMatrixAt(i, o.matrix)
    })
    scraps.instanceMatrix.needsUpdate = true
    return true
  }

  await stage.warm()
  stage.enter([4.5, 2.5, 9], [0, 0.5, -3], 1500)
  stage.wake()
  return { dress: (s, on) => players[s].wear(on), stats: stage.stats, dispose: stage.dispose }
}
