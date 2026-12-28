import * as THREE from 'three'
import { PARTY, scraps } from '../../../match/board3d/lumps'
import { createStage } from '../../../match/board3d/stage'
import { BALL, BR, LENGTH, R, WIDTH, teamOf } from '../physics'
import type { Pull, Way } from '../Board'
import { groundOf } from '../places'
import { BLUE, ORANGE, S, X, Z, buildStadium, dustOf } from './stadium'

/*
 * The pitch in 3D. It draws where the match says everything is; the flicks themselves are physics.ts, the same with
 * or without it.
 */

export type PitchScene = Awaited<ReturnType<typeof createPitchScene>>

const THICK = 0.17
const RAD = R * S
const BALL_R = BR * S
const GLIDE_MS = 520
const DOTS = 9
/** the pitch as it stands on a tall screen: the way it's turned for a wide one, and for the player at the far end */
const turnOf = ({ lying, flip }: Way) => (lying ? -Math.PI / 2 : 0) + (flip ? Math.PI : 0)
const cornersOf = (lying: boolean) => {
  const x = S / 2 + 0.28
  const z = (LENGTH * S) / 2 + 0.55
  return [-1, 1].flatMap((a) => [-1, 1].map((b) => (lying ? new THREE.Vector3(a * z, 0, b * x) : new THREE.Vector3(a * x, 0, b * z))))
}

export async function createPitchScene(host: HTMLElement, onFail: () => void, way: Way, place = 0) {
  await document.fonts.load('800 40px "Bricolage Grotesque"').catch(() => {})
  const stage = await createStage(host, onFail, { background: groundOf(place).sky, fog: [40, 80], exposure: 1.02, environment: 0.4, from: [0, 1, 0.36], fromWide: [0, 1, 0.5], corners: cornersOf(way.lying) }, step)
  const { calm, scene, keep, sheet } = stage
  const world = new THREE.Group()
  world.rotation.y = turnOf(way)
  scene.add(world)
  const ground = buildStadium(stage, world, place)
  const dust = dustOf(place)
  ground.face(world.rotation.y)
  const bits = scraps(stage, 110, 0.15)
  const put = (geo: THREE.BufferGeometry, m: THREE.Material, y = 0, casts = false) => {
    const o = stage.put(geo, m, 0, y, 0, casts)
    world.add(o)
    return o
  }
  const flat = (color: string, extra: THREE.MeshBasicMaterialParameters = {}) => keep(new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false, ...extra }))

  /* ── the discs: chunky counters, plain in their side's colour, a ring let into the top ── */
  const shape = keep(new THREE.LatheGeometry([[0, 0], [RAD * 0.94, 0], [RAD, THICK * 0.2], [RAD, THICK * 0.55], [RAD * 0.97, THICK * 0.82], [RAD * 0.86, THICK], [0, THICK]].map(([x, y]) => new THREE.Vector2(x, y)), 44))
  const groove = keep(new THREE.RingGeometry(RAD * 0.52, RAD * 0.68, 40).rotateX(-Math.PI / 2))
  const pip = keep(new THREE.CircleGeometry(RAD * 0.2, 24).rotateX(-Math.PI / 2))
  const colours = [ORANGE, BLUE].map((c) => keep(new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25 })))
  const inlay = keep(new THREE.MeshStandardMaterial({ color: '#fff7ea', roughness: 0.5 }))
  const bodies = Array.from({ length: BALL }, (_, i) => {
    const g = new THREE.Group()
    const m = new THREE.Mesh(shape, colours[teamOf(i)])
    m.castShadow = true
    g.add(m)
    for (const geo of [groove, pip]) {
      const r = new THREE.Mesh(geo, inlay)
      r.position.y = THICK + 0.004
      g.add(r)
    }
    world.add(g)
    return g as THREE.Object3D
  })

  /* ── the ball: white with a black patch at each of twelve corners ── */
  const skin = sheet(512, 256)
  {
    const { g } = skin
    const pic = g.createImageData(512, 256)
    const q = (1 + Math.sqrt(5)) / 2
    const spots = [[0, 1, q], [0, -1, q], [0, 1, -q], [0, -1, -q], [1, q, 0], [-1, q, 0], [1, -q, 0], [-1, -q, 0], [q, 0, 1], [-q, 0, 1], [q, 0, -1], [-q, 0, -1]].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize())
    const v = new THREE.Vector3()
    for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) {
      const a = (x / 512) * Math.PI * 2
      const b = (y / 256) * Math.PI
      v.set(-Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b))
      const near = spots.map((s) => s.dot(v)).sort((m, n) => n - m)
      const dark = near[0] > 0.936 || (near[0] - near[1] < 0.022 && near[0] < 0.95)
      const c = near[0] > 0.936 ? 26 : dark ? 150 : 255
      pic.data.set([c, c, c * 0.98, 255], (y * 512 + x) * 4)
    }
    g.putImageData(pic, 0, 0)
  }
  const ball = put(new THREE.SphereGeometry(BALL_R, 32, 22), keep(new THREE.MeshPhysicalMaterial({ map: skin.t, roughness: 0.4, clearcoat: 0.4 })), BALL_R, true)
  bodies.push(ball)

  /* ── soft shadows, for when the real ones are off ── */
  const soft = sheet(64)
  {
    const r = soft.g.createRadialGradient(32, 32, 12, 32, 32, 32)
    r.addColorStop(0, 'rgba(8,40,20,.55)')
    r.addColorStop(1, 'rgba(8,40,20,0)')
    soft.g.fillStyle = r
    soft.g.fillRect(0, 0, 64, 64)
  }
  const softM = flat('#ffffff', { map: soft.t, toneMapped: true })
  const shades = bodies.map((_, i) => {
    const r = (i === BALL ? BALL_R : RAD) * 2.75
    return put(new THREE.PlaneGeometry(r, r).rotateX(-Math.PI / 2), softM, 0.006)
  })

  /* ── what a finger shows: which discs are yours to play, the pull, and the way it'll go ── */
  const halo = keep(new THREE.RingGeometry(RAD * 1.12, RAD * 1.3, 44).rotateX(-Math.PI / 2))
  const haloM = flat('#fff6a8')
  const halos = Array.from({ length: 5 }, () => {
    const m = put(halo, haloM, 0.014)
    m.visible = false
    return m
  })
  const band = put(new THREE.BufferGeometry(), flat('#ffffff', { opacity: 0.92, side: THREE.DoubleSide }), 0.03)
  band.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3))
  band.geometry.setIndex([0, 1, 2, 1, 3, 2])
  band.frustumCulled = false
  const knob = put(new THREE.CircleGeometry(0.17, 24).rotateX(-Math.PI / 2), flat('#fffaf0'), 0.034)
  const dotGeo = keep(new THREE.CircleGeometry(0.075, 18).rotateX(-Math.PI / 2))
  const dotM = flat('#ffffff')
  const dots = Array.from({ length: DOTS }, () => put(dotGeo, dotM, 0.02))
  const tip = put(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0.3), new THREE.Vector2(0.2, -0.06), new THREE.Vector2(0, 0.03), new THREE.Vector2(-0.2, -0.06)])).rotateX(-Math.PI / 2), dotM, 0.02)
  const power = put(new THREE.RingGeometry(RAD * 1.12, RAD * 1.34, 44).rotateX(-Math.PI / 2), flat('#ffd23f'), 0.016)
  const pulls = [band, knob, tip, power, ...dots]
  for (const m of pulls) m.visible = false
  const cool = new THREE.Color('#fff2a0')
  const hot = new THREE.Color('#ff3b1f')

  /* ── where everything is ── */
  const at = new Float32Array(bodies.length * 2).fill(NaN)
  const from = new Float32Array(at.length)
  const to = new Float32Array(at.length)
  let glide = 0
  const spin = new THREE.Quaternion()
  const axis = new THREE.Vector3()
  const set = (i: number, x: number, y: number) => {
    const dx = (x - at[i * 2]) * S
    const dy = (y - at[i * 2 + 1]) * S
    at[i * 2] = x
    at[i * 2 + 1] = y
    const o = bodies[i]
    o.position.x = shades[i].position.x = X(x)
    o.position.z = shades[i].position.z = Z(y)
    const far = Math.hypot(dx, dy)
    if (i === BALL && far > 1e-5) ball.quaternion.premultiply(spin.setFromAxisAngle(axis.set(dy / far, 0, -dx / far), far / BALL_R))
  }

  let ready: 0 | 1 | null = null
  let loudUntil = 0
  let party: { at: number; next: number; x: number; z: number } | null = null
  const p = new THREE.Vector3()

  function step(now: number) {
    let busy = false
    if (glide) {
      const k = calm ? 1 : Math.min(1, (now - glide) / GLIDE_MS)
      const e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2
      for (let i = 0; i < bodies.length; i++) set(i, from[i * 2] + (to[i * 2] - from[i * 2]) * e, from[i * 2 + 1] + (to[i * 2 + 1] - from[i * 2 + 1]) * e)
      if (k === 1) glide = 0
      busy = true
    }
    const beat = calm ? 0.5 : 0.5 + 0.5 * Math.sin(now * 0.005)
    haloM.opacity = 0.45 + beat * 0.5
    let n = 0
    for (let i = 0; i < BALL; i++) {
      if (teamOf(i) !== ready || pull) continue
      const h = halos[n++]
      h.visible = true
      h.position.x = bodies[i].position.x
      h.position.z = bodies[i].position.z
      h.scale.setScalar(1 + beat * 0.07)
    }
    for (; n < 5; n++) halos[n].visible = false
    if (loudUntil && now > loudUntil) {
      loudUntil = 0
      ground.crowd.mood(0)
    }
    if (party && now > party.next) {
      party.next = now + 260
      if (now - party.at > 1300) party = null
      else bits.burst(now, world.localToWorld(p.set(party.x + (Math.random() - 0.5) * 4, 1.6, party.z + (Math.random() - 0.5) * 1.5)), 18, 3.4, PARTY, 1500, { big: 1.3 })
    }
    if (ground.crowd.step(now)) busy = true
    if (ground.step(now)) busy = true
    if (bits.step(now) || party) busy = true
    return busy || (calm ? false : 'idle')
  }

  let pull: Pull | null = null
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -THICK / 2)
  const hit = new THREE.Vector3()
  const api = {
    /** where everything is: at once while it's rolling, otherwise gliding there if it's far (lining up again) */
    bodies(q: ArrayLike<number>, rolling: boolean) {
      let far = 0
      for (let i = 0; i < at.length; i++) far = Math.max(far, Math.abs(q[i] - (glide ? to[i] : at[i])))
      if (rolling || !(far > 0.03)) {
        if (rolling || !glide) {
          glide = 0
          for (let i = 0; i < bodies.length; i++) set(i, q[i * 2], q[i * 2 + 1])
        }
      } else {
        from.set(at)
        to.set(Array.from(q))
        glide = performance.now()
      }
      stage.wake()
    },
    /** whose discs can be flicked now */
    ready(seat: 0 | 1 | null) {
      ready = seat
      stage.wake()
    },
    pull(a: Pull | null) {
      pull = a
      const on = !!a && !a.off
      for (const m of pulls) m.visible = on
      if (a && on) {
        const x = bodies[a.disc].position.x
        const z = bodies[a.disc].position.z
        const [dx, dz] = [Math.cos(a.angle), Math.sin(a.angle)]
        const colour = cool.clone().lerp(hot, a.power ** 1.5)
        const back = RAD + a.power * 1.8 * (a.room ?? 1)
        const wide = 0.2 - a.power * 0.09
        const q = band.geometry.attributes.position as THREE.BufferAttribute
        q.setXYZ(0, x - dz * RAD * 0.75, 0, z + dx * RAD * 0.75)
        q.setXYZ(1, x + dz * RAD * 0.75, 0, z - dx * RAD * 0.75)
        q.setXYZ(2, x - dx * back - dz * wide, 0, z - dz * back + dx * wide)
        q.setXYZ(3, x - dx * back + dz * wide, 0, z - dz * back - dx * wide)
        q.needsUpdate = true
        ;(band.material as THREE.MeshBasicMaterial).color.copy(colour)
        knob.position.x = x - dx * back
        knob.position.z = z - dz * back
        power.position.x = x
        power.position.z = z
        ;(power.material as THREE.MeshBasicMaterial).color.copy(colour)
        const reach = RAD + 0.5 + a.power * 3.1
        dots.forEach((d, i) => {
          const r = RAD + 0.24 + ((reach - RAD - 0.24) * i) / DOTS
          d.position.x = x + dx * r
          d.position.z = z + dz * r
        })
        tip.position.x = x + dx * reach
        tip.position.z = z + dz * reach
        tip.rotation.y = -a.angle - Math.PI / 2
      }
      stage.wake()
    },
    /** something was hit, this hard */
    knock(x: number, y: number, speed: number) {
      if (speed > 0.9) bits.burst(performance.now(), world.localToWorld(p.set(X(x), 0.15, Z(y))), Math.min(9, Math.round(speed * 4)), 0.9 + speed * 0.5, dust, 420, { big: 0.6 })
      if (speed > 1.9) stage.shake(0.05 * speed)
    },
    /** it's in, at the top or the bottom */
    goal(end: 'top' | 'bottom', forSeat: 0 | 1, x: number) {
      const now = performance.now()
      const z = (end === 'top' ? -1 : 1) * (LENGTH * S) / 2
      ground.ripple(end === 'top' ? 0 : 1, now)
      ground.crowd.mood(forSeat === 0 ? 1 : 0, forSeat === 1 ? 1 : 0)
      loudUntil = now + 2600
      party = { at: now, next: now, x: X(x), z }
      stage.shake(0.22)
      stage.wake()
    },
    lie(w: Way) {
      const turn = turnOf(w)
      if (Math.abs(world.rotation.y - turn) < 0.01) return
      world.rotation.y = turn
      ground.face(turn)
      stage.frame(cornersOf(w.lying), 0, 0)
    },
    /** the pitch under a point on the page */
    at(px: number, py: number) {
      const q = stage.point(px, py).intersectPlane(plane, hit)
      if (!q) return null
      world.worldToLocal(q)
      return { x: q.x / S + WIDTH / 2, y: q.z / S + LENGTH / 2 }
    },
    /** so close: half of them are up for a moment */
    close() {
      ground.crowd.mood(0.45)
      loudUntil = Math.max(loudUntil, performance.now() + 900)
      stage.wake()
    },
    /** where a spot on the pitch is on the page */
    where: (x: number, y: number) => stage.onPage(world.localToWorld(new THREE.Vector3(X(x), THICK / 2, Z(y)))),
    stats: stage.stats,
    dispose: stage.dispose,
  }
  await stage.warm()
  stage.enter(way.lying ? [0, 7, 13] : [0, 6, 14], [0, 0, 1], 1300)
  stage.wake()
  return api
}
