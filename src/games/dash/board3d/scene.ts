import * as THREE from 'three'
import { buildFigure, cheering, despair, hanging, planted, running, type Costume, type Stance } from '../../../match/board3d/figure'
import { PARTY, scraps } from '../../../match/board3d/lumps'
import { createStage } from '../../../match/board3d/stage'
import { CANNON, MAX_MS, PR, RESPAWN_MS, SCENES, SPIKE, ballsAt, platAt, sawAt, spikesAt, type Run, type Scene, type Seat } from '../engine'
import { BACK, FRONT, LOOKS, U, X, Y, buildPlace } from './places'

/*
 * A race in 3D, from the side: the two of them in a lane each, you at the front. The run is worked out in engine.ts;
 * this only draws it where it says, 20 of its units to one here.
 */

export interface RaceView {
  scene: number
  /** seconds into the race; under 0, still waiting for it */
  t: number
  seat: Seat
  you: Run
  them: Run
  /** how it went, once it has */
  winner: Seat | -1 | null
}
export type RaceScene = Awaited<ReturnType<typeof createRaceScene>>

const SIZE = 0.66
const LANES = [0.45, -0.85]
const MID = (FRONT + BACK) / 2
const DEEP = FRONT - BACK
const SHIRTS = ['#fb4707', '#1c49f5']
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const both = (u: number) => clamp(u) ** 2 * (3 - 2 * clamp(u))
/** facing the way they run, a little towards you */
const RIGHT = -(Math.PI / 2 + 0.42)

export async function createRaceScene(host: HTMLElement, onFail: () => void, read: () => RaceView) {
  const stage = await createStage(host, onFail, { background: LOOKS[read().scene].fog, fog: [21, 62], exposure: 1, environment: 0.35, from: [0, 0.2, 1], corners: [], own }, step)
  const { calm, scene, keep, sheet } = stage
  const sun = stage.addSun('#ffffff', 3.6, [-7, 14, 11], 0.72, 0.8)
  const hemi = new THREE.HemisphereLight('#ffffff', '#888888', 1.1)
  scene.add(hemi)
  const bits = scraps(stage, 140, 0.16)
  const men = SHIRTS.map((shirt) => buildFigure(stage, { size: SIZE, kit: { shirt, shorts: '#fffaf0' } }))
  const paper = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.75, flatShading: true, ...extra }))

  /* ── what moves, the same shapes in every scene ── */
  const bad = paper('#e8332a')
  const badDark = paper('#1c1512')
  const cream = paper('#fffaf0')
  const gold = paper('#ffc531', { emissive: '#ffb000', emissiveIntensity: 0.35 })
  const cloth = paper('#ffc531', { side: THREE.DoubleSide })
  const grey = paper('#d9d2c4', { side: THREE.DoubleSide })
  const teeth = new THREE.Shape(Array.from({ length: 22 }, (_, k) => {
    const a = (k / 22) * Math.PI * 2
    const r = k % 2 ? 1.08 : 0.8
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)
  }))
  const roller = keep(new THREE.ExtrudeGeometry(teeth, { depth: DEEP - 0.5, bevelEnabled: false }).translate(0, 0, -(DEEP - 0.5) / 2))
  const ink = keep(new THREE.MeshBasicMaterial({ color: '#1c1512', fog: false, side: THREE.BackSide }))
  const hub = keep(new THREE.CylinderGeometry(0.42, 0.42, DEEP - 0.36, 12).rotateX(Math.PI / 2))
  const nut = keep(new THREE.CylinderGeometry(0.17, 0.17, DEEP - 0.26, 6).rotateX(Math.PI / 2))
  const spike = keep(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-SPIKE / U, 0), new THREE.Vector2(0, 0.2), new THREE.Vector2(SPIKE / U, 0), new THREE.Vector2(0, -0.2)]), { depth: DEEP - 0.6, bevelEnabled: false }).translate(0, 0, -(DEEP - 0.6) / 2))
  const shot = keep(new THREE.CylinderGeometry(0.3, 0.3, DEEP - 0.7, 9).rotateX(Math.PI / 2))
  const band = keep(new THREE.CylinderGeometry(0.315, 0.315, 0.2, 9).rotateX(Math.PI / 2))
  const five = new THREE.Shape(Array.from({ length: 10 }, (_, k) => {
    const a = Math.PI / 2 + (k * Math.PI) / 5
    const r = k % 2 ? 0.24 : 0.56
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)
  }))
  const star = keep(new THREE.ExtrudeGeometry(five, { depth: 0.16, bevelEnabled: false }).translate(0, 0, -0.08))
  const swirl = sheet(256)
  {
    const { g } = swirl
    g.translate(128, 128)
    for (let k = 0; k < 60; k++) {
      g.rotate(0.21)
      g.fillStyle = ['#7f5cff', '#ff6fb5', '#ffe39a', '#53d0c4'][k % 4]
      g.globalAlpha = 0.9
      g.beginPath()
      g.moveTo(0, 0)
      g.quadraticCurveTo(60, 12, 126 - (k % 4) * 8, 60)
      g.lineTo(118, 88)
      g.quadraticCurveTo(48, 40, 0, 0)
      g.fill()
    }
  }
  const swirlM = keep(new THREE.MeshBasicMaterial({ map: swirl.t, transparent: true, side: THREE.DoubleSide, toneMapped: false }))
  const doorway = keep(new THREE.TorusGeometry(1.25, 0.17, 8, 28))
  const inside = keep(new THREE.CircleGeometry(1.2, 28))
  const mesh = (geo: THREE.BufferGeometry, m: THREE.Material, into: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, m)
    o.position.set(x, y, z)
    o.castShadow = o.receiveShadow = true
    into.add(o)
    return o
  }
  /** the same shape a bit bigger, only its far side drawn: it shows as a line round the edge */
  const edge = (o: THREE.Mesh, by: number) => {
    o.scale.set(by, by, 1.03)
    o.castShadow = false
  }
  const poleGeo = keep(new THREE.CylinderGeometry(0.05, 0.05, 1, 6).translate(0, 0.5, 0))

  type Moving = { x: number; group: THREE.Object3D; move: (v: RaceView, now: number) => void }
  const build = (i: number) => {
    const s: Scene = SCENES[i]
    const place = buildPlace(stage, i)
    const things: Moving[] = []
    const thing = (x: number, make: (g: THREE.Group) => Moving['move']) => {
      const group = new THREE.Group()
      place.group.add(group)
      things.push({ x, group, move: make(group) })
    }
    for (const sw of s.saws)
      thing(X(sw.x), (g) => {
        const k = sw.r / U
        const w = new THREE.Group()
        g.add(w)
        mesh(roller, bad, w)
        // a dark edge round whatever matters, so it's plain over any scene
        edge(mesh(roller, ink, w), 1.13)
        mesh(hub, cream, w)
        mesh(nut, badDark, w)
        w.scale.set(k, k, 1)
        // one that bobs runs up and down a pole
        if (sw.bob) for (const z of [BACK + 0.12, FRONT - 0.12]) mesh(poleGeo, badDark, g, X(sw.x), Y(sw.y) - k, z).scale.y = sw.bob / U + 2.2 * k
        return ({ t }) => {
          w.position.set(X(sw.x), Y(sawAt(sw, t).y), MID)
          w.rotation.z = -t * 7
        }
      })
    for (const r of s.rings ?? [])
      thing(X(r.x), (g) => {
        g.position.set(X(r.x), Y(r.y), MID)
        const rim = keep(new THREE.TorusGeometry(r.r / U, 0.045, 6, 48))
        for (const z of [-DEEP / 2 + 0.3, DEEP / 2 - 0.3]) mesh(rim, cream, g, 0, 0, z)
        const all = Array.from({ length: r.spikes }, () => {
          const o = mesh(spike, bad, g)
          edge(mesh(spike, ink, o), 1.2)
          return o
        })
        return ({ t }) =>
          spikesAt(r, t).forEach((a, k) => {
            // (its y goes down, ours up)
            all[k].position.set((Math.cos(a) * r.r) / U, (-Math.sin(a) * r.r) / U, 0)
            all[k].rotation.z = -a
          })
      })
    for (const c of s.cannons ?? [])
      thing(X(c.x), (g) => {
        const body = new THREE.Group()
        g.add(body)
        body.position.set(X(c.x), Y(c.y), MID)
        const half = CANNON / U
        mesh(keep(new THREE.BoxGeometry(half * 2, half * 2, DEEP - 0.5)), badDark, body, 0, half, 0)
        mesh(keep(new THREE.BoxGeometry(half * 2 + 0.1, 0.2, DEEP - 0.4)), bad, body, 0, half * 2, 0)
        const barrel = mesh(keep(new THREE.BoxGeometry(0.6, 0.72, DEEP - 0.6)), bad, body, -half - 0.1, 0.52, 0)
        const mouth = mesh(keep(new THREE.BoxGeometry(0.1, 0.5, DEEP - 0.8)), badDark, body, -half - 0.4, 0.52, 0)
        const shots = Array.from({ length: 4 }, () => {
          const q = new THREE.Group()
          mesh(shot, cream, q)
          edge(mesh(shot, ink, q), 1.2)
          for (const z of [-0.7, 0, 0.7]) mesh(band, bad, q, 0, 0, z)
          g.add(q)
          return q
        })
        return ({ t }) => {
          const age = (((t - c.phase) % c.every) + c.every) % c.every
          const back = t >= c.phase && age < 0.18 ? (1 - age / 0.18) * 0.3 : 0
          barrel.position.x = -half - 0.1 + back
          mouth.position.x = -half - 0.4 + back
          const balls = t > 0 ? ballsAt(c, t) : []
          shots.forEach((q, k) => {
            q.visible = k < balls.length
            if (balls[k]) q.position.set(X(balls[k].x), Y(balls[k].y), MID), (q.rotation.z = -balls[k].x / 6)
          })
        }
      })
    s.portals.forEach((q) => {
      for (const p of [q.a, q.b])
        thing(X(p.x), (g) => {
          g.position.set(X(p.x), Y(p.y), MID)
          g.rotation.y = -0.85
          mesh(doorway, gold, g)
          const disc = mesh(inside, swirlM, g)
          disc.castShadow = false
          return ({ t }) => {
            disc.rotation.z = -t * 3
            g.scale.setScalar(1 + (calm ? 0 : Math.sin(t * 4 + p.x) * 0.04))
          }
        })
    })
    for (const q of s.pads ?? [])
      thing(X(q.x), (g) => {
        g.position.set(X(q.x), Y(q.y), MID)
        const drum = new THREE.Group()
        g.add(drum)
        const wide = keep(new THREE.CylinderGeometry(0.76, 0.6, 0.5, 14).scale(1, 1, 1.5))
        mesh(wide, bad, drum, 0, 0.02, 0)
        mesh(keep(new THREE.CylinderGeometry(0.8, 0.8, 0.12, 14).scale(1, 1, 1.5)), cream, drum, 0, 0.26, 0)
        for (let k = 0; k < 8; k++) mesh(keep(new THREE.BoxGeometry(0.1, 0.44, 0.1)), gold, drum, Math.cos(k * 0.785) * 0.72, 0.02, Math.sin(k * 0.785) * 1.06)
        // arrows up over it, so you can see what it does
        const up = [0, 1].map((k) => mesh(keep(new THREE.ConeGeometry(0.26, 0.3, 4)), gold, g, 0, 1 + k * 0.5, 0))
        let hit = -9
        return ({ you, them, t }) => {
          for (const r of [you, them]) if (Math.abs(r.x - q.x) < 22 && r.vy < -640) hit = t
          const e = t - hit
          drum.scale.y = e >= 0 && e < 0.5 ? 1 + Math.sin(e * 26) * Math.exp(-e * 7) * 0.7 : 1
          up.forEach((m, k) => (m.position.y = 1.1 + k * 0.45 + (calm ? 0 : Math.sin(t * 5 - k) * 0.12)))
        }
      })
    s.stars.forEach((q, k) =>
      thing(X(q.x), (g) => {
        g.position.set(X(q.x), Y(q.y), LANES[0])
        mesh(star, gold, g)
        edge(mesh(star, ink, g), 1.24)
        let had = false
        return ({ you, t }, now) => {
          const has = !!(you.stars & (1 << k))
          if (has && !had && t > 0.1) bits.burst(now, g.position, 14, 2.4, ['#ffc531', '#ffe39a', '#fffaf0'], 700, { big: 0.9 })
          had = has
          g.visible = !has
          // (it swings rather than spins, so it's never edge-on)
          g.rotation.y = calm ? 0 : Math.sin(t * 2.4 + k) * 0.55
          g.position.y = Y(q.y) + (calm ? 0 : Math.sin(t * 3 + k) * 0.12)
        }
      }),
    )
    /** a flag that flies: the cloth's own corners go up and down */
    const flying = (g: THREE.Object3D, high: number, w: number, h: number, m: THREE.MeshStandardMaterial) => {
      mesh(poleGeo, cream, g).scale.set(w > 1 ? 1.5 : 1, high, w > 1 ? 1.5 : 1)
      const geo = keep(new THREE.PlaneGeometry(w, h, 6, 1).translate(w / 2, 0, 0))
      const o = mesh(geo, m, g, 0, high - h / 2, 0)
      const p = geo.attributes.position as THREE.BufferAttribute
      const still = Array.from({ length: p.count }, (_, k) => p.getX(k))
      return {
        cloth: o,
        fly(t: number, by: number) {
          for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(t * 7 - still[k] * 3.4) * 0.16 * by * (still[k] / w))
          p.needsUpdate = true
        },
      }
    }
    s.checks.slice(1).forEach((c, k) => {
      const p = s.plats.find((q) => q.x1 <= c + 10 && q.x2 >= c + 10)
      if (!p) return
      thing(X(c + 10), (g) => {
        g.position.set(X(c + 10), Y(p.y), BACK + 0.25)
        const f = flying(g, 1.9, 0.95, 0.6, grey)
        return ({ you, t, seat }) => {
          const past = you.check > k
          f.cloth.material = past ? mine[seat] : grey
          f.fly(t, past && !calm ? 1 : 0.15)
          const want = past ? 1.6 : 1
          f.cloth.position.y += (want - f.cloth.position.y) * 0.2
        }
      })
    })
    const last = s.plats[s.plats.length - 1]
    thing(X(s.flag), (g) => {
      g.position.set(X(s.flag) + 0.5, Y(last.y), BACK + 0.5)
      const own = cloth.clone()
      keep(own).color.set(place.look.flag)
      const f = flying(g, 5, 2.6, 1.6, own)
      mesh(keep(new THREE.IcosahedronGeometry(0.2, 0)), gold, g, 0, 5.1, 0)
      return ({ you, them, seat, t }) => {
        // whoever's there first makes it theirs
        const [a, b] = [you.finish ?? Infinity, them.finish ?? Infinity]
        own.color.set(a === b ? place.look.flag : SHIRTS[a < b ? seat : 1 - seat])
        f.fly(t, calm ? 0.3 : 1)
      }
    })
    scene.add(place.group)
    return { ...place, things }
  }
  const mine = SHIRTS.map((c) => paper(c, { side: THREE.DoubleSide }))

  const places: (ReturnType<typeof build> | undefined)[] = []
  let place!: ReturnType<typeof build>
  let shown = -1
  const goTo = (i: number) => {
    if (shown === i) return
    shown = i
    const was = place
    place = places[i] ??= build(i)
    if (was) was.group.visible = false
    place.group.visible = true
    const { fog, sun: light, up, bad: spikes } = place.look
    ;(scene.background as THREE.Color).set(fog)
    ;(scene.fog as THREE.Fog).color.set(fog)
    sun.color.set(light[0])
    sun.intensity = light[1]
    hemi.color.set(up[0])
    hemi.groundColor.set(up[1])
    hemi.intensity = up[2]
    bad.color.set(spikes)
    badDark.color.set(i === 1 || i === 9 ? '#0f0d26' : '#1c1512')
    place.crowd.mood(0)
    slack.set(0, 0)
    eye.y = NaN
  }

  /* ── the two of them ── */
  // a little arrow over you
  const arrow = new THREE.Mesh(keep(new THREE.ConeGeometry(0.27, 0.4, 4).rotateX(Math.PI)), keep(new THREE.MeshBasicMaterial({ color: '#fffaf0', toneMapped: false, fog: false })))
  {
    // your colour, with an edge
    arrow.material.color.set(SHIRTS[read().seat])
    const round = new THREE.Mesh(arrow.geometry, ink)
    round.scale.setScalar(1.4)
    arrow.add(round)
  }
  scene.add(arrow)
  type Mind = { x: number; y: number; air: boolean; down: boolean; flipAt: number; jumps: number; hidden: boolean }
  const minds: Mind[] = [0, 1].map(() => ({ x: 0, y: 0, air: false, down: false, flipAt: -9, jumps: 0, hidden: false }))
  /** the ground right under them, if there is any */
  const under = (s: Scene, x: number, y: number, t: number) => {
    let best: number | null = null
    for (const p of s.plats) {
      if (x < p.x1 - 5 || x > p.x2 + 5) continue
      const top = platAt(p, t)
      if (top >= y + PR - 3 && (best === null || top < best)) best = top
    }
    return best
  }
  const stanceOf = (v: RaceView, r: Run, who: 0 | 1, now: number): Stance | null => {
    const s = SCENES[v.scene]
    const m = minds[who]
    const z = LANES[who]
    const seat = who ? 1 - v.seat : v.seat
    let [x, y] = [X(r.x), Y(r.y + PR)]
    const g = under(s, r.x, r.y, Math.max(0, v.t))
    const ground = g === null ? -99 : Y(g)
    const dust = place.look.up[1]
    if (r.down > 0 && r.downAt) {
      if (!m.down) {
        bits.burst(now, [X(r.downAt.x), Y(r.downAt.y), z], 16, 3, [SHIRTS[seat], '#fffaf0', '#1c1512'], 650)
        if (!who) stage.wake(), (knock = now)
      }
      m.down = true
      const p = 1 - r.down / RESPAWN_MS
      if (p > 0.72) return null
      // knocked over backwards, and off
      return { at: [X(r.downAt.x) - p * 2, Y(r.downAt.y + PR) + Math.sin(p * 3.6) * 1.8 - p * p * 3, z + p * 0.4], turn: RIGHT, roll: p * 6.5, hands: [[-0.7, 0.8, 0], [0.7, 0.8, 0]], feet: [[-0.5, 0.3, 0.2], [0.5, 0.3, -0.2]], face: 'ouch', ground: -99 }
    }
    if (m.down) {
      m.down = false
      bits.burst(now, [x, y + 0.3, z], 10, 1.6, [SHIRTS[seat], '#fffaf0'], 450)
      m.air = false
    }
    if (r.finish !== null) {
      // over the line: on a few steps, then round to face you
      const since = v.t - r.finish / 1000
      const on = both(since / 0.45)
      const won = v.winner === null || v.winner === seat
      x += on * (who ? 2.5 : 1.4)
      y = Y(s.plats[s.plats.length - 1].y) + (won && !calm && since > 0.4 ? Math.abs(Math.sin(now * 0.0088)) * 0.55 : 0) + (since < 0.3 ? Math.max(0, Y(r.y + PR) - Y(s.plats[s.plats.length - 1].y)) * (1 - since / 0.3) : 0)
      const at = [x, y, z] as const
      const turn = RIGHT + on * (-Math.PI - RIGHT)
      return won ? { at, turn, hands: cheering(now), feet: planted, face: 'win', ground } : { at, turn, low: 0.1, hands: despair, feet: planted, face: 'sulk', ground }
    }
    if (v.winner !== null) return { at: [x, g === null ? y : ground, z], turn: -Math.PI, low: 0.35, bow: 0.25, hands: despair, feet: planted, face: 'sulk', ground }
    if (v.t <= 0) {
      // on their marks
      const near = v.t > -1
      const bob = calm ? 0 : Math.sin(now * 0.006 + who * 2) * 0.05
      return { at: [x, y, z], turn: RIGHT, low: (near ? 0.35 : 0.1) + bob, bow: near ? 0.35 : 0, hands: near ? [[-0.15, -0.6, -0.5], [0.15, -0.6, 0.5]] : hanging, feet: near ? [[-0.2, 0.1, -0.35], [0.2, 0.1, 0.4]] : planted, face: 'idle', ground }
    }
    if (r.ground) {
      if (m.air) bits.burst(now, [x, y + 0.05, z], 5, 0.9, [dust, '#fffaf0'], 320, { big: 0.6 })
      m.air = false
      m.jumps = 0
      return { at: [x, y, z], turn: RIGHT, ...running(r.x * 0.052 + who), face: 'idle', ground }
    }
    if (r.jumps === 2 && m.jumps !== 2) m.flipAt = v.t
    m.jumps = r.jumps
    m.air = true
    const e = v.t - m.flipAt
    if (r.jumps === 2 && e < 0.42 && !calm) {
      // the second jump: head over heels, tucked up
      const roll = -both(e / 0.42) * Math.PI * 2
      const c = 1.05
      return { at: [x + Math.sin(roll) * c, y + c - Math.cos(roll) * c, z], turn: RIGHT, roll, low: 0.3, hands: [[-0.2, -0.5, -0.5], [0.2, -0.5, -0.5]], feet: [[-0.2, 0.75, -0.35], [0.2, 0.75, -0.35]], face: 'idle', ground }
    }
    const rise = clamp(-r.vy / 420, -1, 1)
    return {
      at: [x, y, z],
      turn: RIGHT,
      bow: 0.12,
      hands: rise > 0 ? [[-0.4, 0.75, -0.35], [0.4, -0.5, 0.45]] : [[-0.85, 0.35, 0], [0.85, 0.35, 0]],
      feet: rise > 0 ? [[-0.18, 0.62, -0.55], [0.18, 0.2, 0.6]] : [[-0.2, 0.25, -0.5], [0.2, 0.42, 0.3]],
      face: 'idle',
      ground,
    }
  }

  /* ── the camera keeps you near the left, with what's coming on the right ── */
  /** what's left of a jump the runner made and the view hasn't (back to a post, through a doorway) */
  const slack = new THREE.Vector2()
  const eye = new THREE.Vector2(0, NaN)
  let before = NaN
  let clock = 0
  let knock = -9999
  let seen: RaceView | null = null
  function own(camera: THREE.PerspectiveCamera, now: number, aspect: number) {
    // (the same moment the runners were just drawn at)
    const v = seen ?? read()
    const r = v.you
    const dt = Math.min(80, now - clock)
    clock = now
    const s = SCENES[v.scene]
    const x = X(Math.min(r.down && r.downAt ? r.downAt.x : r.x, s.flag))
    if (Math.abs(x - before) > 1.6) slack.x += before - x
    before = x
    slack.x *= Math.exp(-dt / 170)
    // (a fall is watched from above, not followed down)
    const y = r.finish !== null ? Y(s.plats[s.plats.length - 1].y - PR) : Math.max(-0.6, Y(r.down && r.downAt ? r.downAt.y : r.y))
    if (Number.isNaN(eye.y)) (eye.y = y), (slack.x = 0)
    eye.y += (y - eye.y) * (1 - Math.exp(-dt / 330))
    const cx = x + (Number.isFinite(slack.x) ? slack.x : 0)
    // tall screens see more sky, wide ones more road
    const half = Math.max(8.4 / aspect, aspect > 1.9 ? 6.5 : 5.7)
    const wide = half * aspect
    // over at the flag you come to the middle
    const end = both((v.t - (r.finish ?? MAX_MS) / 1000) / 0.8)
    // (on a phone on its side, right of the score card)
    const ahead = wide * (aspect > 1.9 ? 0.4 - 0.22 * end : 0.6 - 0.42 * end)
    const near = half * (1 - (r.finish !== null ? 0.25 * end : 0))
    const far = 19
    const j = calm ? 0 : Math.max(0, 1 - (now - knock) / 320) ** 2 * 0.35
    const look = cx + ahead
    // (on a phone on its side it follows a jump further up, clear of the scores)
    const high = aspect > 1.9 ? 2.3 + eye.y * 0.86 : 1.7 + eye.y * 0.62
    camera.position.set(look - 3.2, high + 3.6, far)
    camera.lookAt(look + Math.sin(now * 0.09) * j, high + Math.cos(now * 0.08) * j, 0)
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(near / Math.hypot(far, 3.6, 3.2)))
    camera.far = 160
    const [sx, sy, sz] = place?.look.sun[2] ?? [-7, 14, 11]
    sun.position.set(look + sx, 4 + sy, sz)
    sun.target.position.set(look + 1, 3, -1)
    if (place) {
      place.dome.position.x = look
      place.far?.position.set(look + 13, shown === 2 ? 6 : 17, -60)
    }
  }

  let partied = false
  let drawn = 0
  function step(now: number) {
    const v = (seen = read())
    goTo(v.scene)
    const quick = drawn++ ? 38 : 0
    const posed = [stanceOf(v, v.you, 0, now), stanceOf(v, v.them, 1, now)]
    posed.forEach((p, who) => {
      const man = men[who ? 1 - v.seat : v.seat]
      man.show(!!p)
      if (p) man.pose(p, now, quick)
    })
    const me = posed[0]
    arrow.visible = !!me && v.you.finish === null && v.winner === null
    if (me) arrow.position.set(me.at[0], Y(v.you.y) + 2.45 + (calm ? 0 : Math.sin(now * 0.006) * 0.08), LANES[0])
    const cx = X(v.you.x)
    for (const { plat, group } of place.lifts) group.position.y = Y(platAt(plat, Math.max(0, v.t)))
    if (place.rolling && !calm) place.rolling.group.position.x = -((now / 1000) * place.rolling.speed) % place.rolling.every
    for (const { x, group, move } of place.things) {
      if (Math.abs(x - cx) > 34) group.visible = false
      else (group.visible = true), move(v, now)
    }
    const home = (v.you.finish !== null && v.t > v.you.finish / 1000) || (v.them.finish !== null && v.winner !== null)
    if (home !== partied) {
      partied = home
      place.crowd.mood(home ? 1 : 0)
      if (home) for (const dx of [-2.5, 0.5, 3.5]) bits.burst(now, [X(SCENES[v.scene].flag) + dx, Y(SCENES[v.scene].plats[SCENES[v.scene].plats.length - 1].y) + 4, 0], 22, 3.4, PARTY, 2000, { big: 1.2 })
    }
    if (cx > X(SCENES[v.scene].flag) - 40) place.crowd.step(now)
    bits.step(now)
    return true
  }

  goTo(read().scene)
  await stage.warm()
  stage.wake()
  return {
    dress: (side: 0 | 1, on: Costume) => men[side].wear(on),
    /** gets the next race's scene ready while there's a break */
    ready(i: number) {
      if (places[i]) return
      const p = (places[i] = build(i))
      p.group.visible = false
    },
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
