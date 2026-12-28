import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { createStage } from '../../../match/board3d/stage'
import { COLORS, HOME, HOME_COL, OFFSET, OPPOSITE, TRACK, YARD, allColors, cellOf, colorsOf, type Color, type LastMove, type Live } from '../engine'
import { PAINT, type Way } from '../ways'
import { buildBarber } from './barber'

/*
 * A painted Ludo board in a barbershop. The die lies in the yard of whoever's go it is and is thrown from there;
 * tokens hop square by square, and a kicked one is knocked through the air back to its yard. Turns are shown one
 * after another, however fast they come in. It draws, animates and says where a finger is; the page owns the rules.
 */

export type Noise = 'rattle' | 'throw' | 'knock' | 'pass' | 'step' | 'out' | 'kick' | 'land' | 'home'
/** the board’s colours (PAINT) under the shop's lights, which pale everything */
const DEEP: Record<Color, string> = { red: '#cf1a10', blue: '#0f3bd6', green: '#0b7a38', yellow: '#f59a00' }

export interface LudoScene {
  /** the game as it stands; `game` changes for a new one. What happened since is played out first, in order */
  set(live: Live, game: number): void
  /** what the player whose go it is may do; `roll`: the die is waiting for them */
  mark(m: { ways: Way[]; roll: boolean }): void
  /** the die is being shaken in a hand */
  shake(on: boolean): void
  faces(f: Partial<Record<Color, CanvasImageSource>>): void
  /** the board square (in squares from the top left, as painted for red) under a point on the page */
  at(x: number, y: number): [number, number] | null
  /** where on the board a token with this position stands, in the same squares */
  spot(c: Color, i: number, pos: number): [number, number]
  where(x: number, y: number): { x: number; y: number }
  stats(): { drawn: number; level: number; ms: number }
  dispose(): void
}

const ease = (k: number) => k * k * (3 - 2 * k)
const clamp = (k: number) => Math.min(1, Math.max(0, k))
const lerp = THREE.MathUtils.lerp

/** where the tokens of a yard wait, from its middle: the die lands between them */
const NOOK = 1.42
const HOME_DIR: Record<Color, [number, number]> = { red: [-1, 0], blue: [0, -1], green: [1, 0], yellow: [0, 1] }
const yardMid = (c: Color): [number, number] => [YARD[c][0] + 3, YARD[c][1] + 3]

export function spotOf(c: Color, i: number, pos: number): [number, number] {
  if (pos === 0) {
    const [x, y] = yardMid(c)
    return [x + (i % 2 ? NOOK : -NOOK), y + (i > 1 ? NOOK : -NOOK)]
  }
  if (pos >= HOME) {
    const [dx, dy] = HOME_DIR[c]
    const along = [-0.75, -0.25, 0.25, 0.75][i]
    return [7.5 + dx * 1.12 + dy * along, 7.5 + dy * 1.12 + dx * along]
  }
  const [x, y] = cellOf(c, pos)!
  return [x + 0.5, y + 0.5]
}

const SPREAD: [number, number][][] = [[[0, 0]], [[-0.23, 0], [0.23, 0]], [[-0.23, -0.16], [0.23, -0.16], [0, 0.22]], [[-0.23, -0.22], [0.23, -0.22], [-0.23, 0.22], [0.23, 0.22]]]

const TIME = { throw: 640, read: 200, none: 320, pass: 240, step: 105, out: 300, fly: 560, jump: 360, home: 420, settle: 160 }
const DIE = 1.12
/** the turn that puts each number on top */
const UP: Record<number, THREE.Quaternion> = Object.fromEntries(
  ([[1, 0, 0], [6, Math.PI, 0], [2, -Math.PI / 2, 0], [5, Math.PI / 2, 0], [3, 0, Math.PI / 2], [4, 0, -Math.PI / 2]] as const).map(([v, x, z]) => [v, new THREE.Quaternion().setFromEuler(new THREE.Euler(x, 0, z))]),
)

interface Token {
  c: Color
  i: number
  g: THREE.Group
  /** where it stands when nothing's happening to it, and how big it is there */
  rest: THREE.Vector3
  size: number
  pos: number
  from: { p: THREE.Vector3; size: number; at: number } | null
  held: boolean
}
type Act = (now: number) => boolean

/**
 * `turn`: quarter turns that bring the player's own colour to the bottom left. `onShown` says a position has been
 * played out and is what's on the table now.
 */
export async function createLudoScene(host: HTMLElement, onFail: () => void, turn: number, onNoise: (n: Noise) => void, onShown: (live: Live) => void): Promise<LudoScene> {
  const R = 8.02
  const corners = [-1, 1].flatMap((s) => [new THREE.Vector3(s * R, 0, R), new THREE.Vector3(s * R, 0, -R), new THREE.Vector3(s * (R - 1), 0.95, -R + 0.6)])
  const stage = await createStage(host, onFail, { background: '#cfa877', fog: [52, 92], exposure: 0.9, environment: 0.34, from: [0, 2.25, 1], fromWide: [0, 1.75, 1], corners }, step)
  const { calm, scene, keep, wake } = stage
  buildBarber(stage)

  /* ── from squares to the scene and back ── */
  const cos = Math.round(Math.cos((turn * Math.PI) / 2))
  const sin = Math.round(Math.sin((turn * Math.PI) / 2))
  const to = ([x, y]: [number, number], h = 0) => new THREE.Vector3((x - 7.5) * cos - (y - 7.5) * sin, h, (x - 7.5) * sin + (y - 7.5) * cos)

  /* ── the board ── */
  const PX = 128
  const { g, t: boardMap } = stage.sheet(15 * PX)
  let faces: Partial<Record<Color, CanvasImageSource>> = {}
  let inPlay: Color[] = []
  function paintBoard() {
    const cream = '#f7e3bb'
    const ink = 'rgba(58,34,18,.55)'
    const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
      g.beginPath()
      g.roundRect(x, y, w, h, r)
      g.fillStyle = fill
      g.fill()
    }
    g.save()
    g.setTransform(PX * cos, PX * sin, -PX * sin, PX * cos, 7.5 * PX, 7.5 * PX)
    g.translate(-7.5, -7.5)
    g.fillStyle = cream
    g.fillRect(0, 0, 15, 15)
    for (const c of COLORS) {
      const [x, y] = YARD[c]
      const on = inPlay.includes(c)
      g.globalAlpha = on ? 1 : 0.34
      box(x, y, 6, 6, 0, DEEP[c])
      g.globalAlpha = 1
      box(x + 0.55, y + 0.55, 4.9, 4.9, 0.8, cream)
      const [mx, my] = yardMid(c)
      g.beginPath()
      g.arc(mx, my, 1.14, 0, 7)
      g.fillStyle = PAINT[c]
      g.globalAlpha = on ? 0.24 : 0.1
      g.fill()
      g.globalAlpha = 1
      const face = on && faces[c]
      if (face) {
        // the right way up for whoever is looking, whichever way the board is turned
        g.save()
        g.translate(mx, my)
        g.rotate((-turn * Math.PI) / 2)
        g.beginPath()
        g.arc(0, 0, 1.14, 0, 7)
        g.clip()
        g.drawImage(face, -0.98, -0.9, 1.96, 1.96)
        g.restore()
      }
      for (let i = 0; i < 4; i++) {
        const [sx, sy] = spotOf(c, i, 0)
        g.beginPath()
        g.arc(sx, sy, 0.52, 0, 7)
        g.globalAlpha = on ? 1 : 0.35
        g.strokeStyle = DEEP[c]
        g.lineWidth = 0.11
        g.stroke()
        g.globalAlpha = 1
      }
    }
    const square = ([x, y]: [number, number], fill: string) => {
      g.fillStyle = fill
      g.fillRect(x, y, 1, 1)
      g.strokeStyle = ink
      g.lineWidth = 0.045
      g.strokeRect(x, y, 1, 1)
    }
    TRACK.forEach((s, k) => {
      const exit = COLORS.find((c) => OFFSET[c] === k)
      square(s, exit ? DEEP[exit] : cream)
      if (!exit) return
      // the way out of the yard: an arrow the way the tokens go
      const [nx, ny] = TRACK[k + 1]
      g.save()
      g.translate(s[0] + 0.5, s[1] + 0.5)
      g.rotate(Math.atan2(ny - s[1], nx - s[0]))
      g.beginPath()
      g.moveTo(0.3, 0)
      g.lineTo(-0.14, -0.27)
      g.lineTo(-0.14, 0.27)
      g.fillStyle = cream
      g.fill()
      g.restore()
    })
    for (const c of COLORS) for (const s of HOME_COL[c]) square(s, DEEP[c])
    for (const [c, a, b] of [['red', [6, 6], [6, 9]], ['blue', [6, 6], [9, 6]], ['green', [9, 6], [9, 9]], ['yellow', [6, 9], [9, 9]]] as const) {
      g.beginPath()
      g.moveTo(a[0], a[1])
      g.lineTo(b[0], b[1])
      g.lineTo(7.5, 7.5)
      g.closePath()
      g.fillStyle = DEEP[c]
      g.fill()
      g.strokeStyle = cream
      g.lineWidth = 0.07
      g.stroke()
    }
    g.restore()
    boardMap.needsUpdate = true
  }
  paintBoard()
  const mat = (color: string, roughness = 0.6, extra: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness, ...extra }))
  const wood = mat('#5a2d18', 0.45)
  stage.put(new RoundedBoxGeometry(16, 0.7, 16, 3, 0.12), wood, 0, -0.39, 0)
  stage.put(new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), mat('#ffffff', 0.5, { map: boardMap }), 0, 0, 0, false)
  // the raised edge keeps the die in
  for (const s of [-1, 1]) {
    stage.put(new RoundedBoxGeometry(16.1, 0.5, 0.52, 3, 0.1), wood, 0, 0, s * 7.78)
    stage.put(new RoundedBoxGeometry(0.52, 0.5, 16.1, 3, 0.1), wood, s * 7.78, 0, 0)
  }

  /* ── flat marks on it ── */
  const flat = (geo: THREE.BufferGeometry, color: string, h: number, opacity = 1) => {
    const m = new THREE.Mesh(geo, keep(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false })))
    m.position.y = h
    m.visible = false
    m.renderOrder = h * 1000
    scene.add(m)
    return m
  }
  const lying = (geo: THREE.BufferGeometry) => keep(geo.rotateX(-Math.PI / 2))
  const disc = lying(new THREE.CircleGeometry(0.43, 36))
  const ring = lying(new THREE.RingGeometry(0.33, 0.47, 36))
  const dot = lying(new THREE.CircleGeometry(0.12, 16))
  const under = lying(new THREE.RingGeometry(0.42, 0.56, 36))
  const burst = (() => {
    const s = new THREE.Shape()
    for (let k = 0; k < 20; k++) {
      const r = k % 2 ? 0.58 : 0.88
      const a = (k / 20) * Math.PI * 2
      if (k) s.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      else s.moveTo(r, 0)
    }
    return lying(new THREE.ShapeGeometry(s))
  })()
  const curl = (() => {
    // an arrow that turns back
    const s = new THREE.Shape()
    s.absarc(0, 0, 0.25, -0.6, Math.PI, false)
    s.absarc(0, 0, 0.14, Math.PI, -0.6, true)
    const head = new THREE.Shape([new THREE.Vector2(-0.34, 0.02), new THREE.Vector2(-0.05, 0.02), new THREE.Vector2(-0.195, -0.2)])
    return lying(new THREE.ShapeGeometry([s, head]))
  })()
  const goals = Array.from({ length: 16 }, () => ({ burst: flat(burst, '#e01f12', 0.014), disc: flat(disc, '#fffaf0', 0.018), ring: flat(ring, '#fff', 0.022), curl: flat(curl, '#fff', 0.024) }))
  const dots = Array.from({ length: 96 }, () => flat(dot, '#fff', 0.012, 0.9))
  const halos = Array.from({ length: 8 }, () => flat(under, '#1c1512', 0.016))
  const fence = lying((() => {
    const s = new THREE.Shape([new THREE.Vector2(-0.49, -0.49), new THREE.Vector2(0.49, -0.49), new THREE.Vector2(0.49, 0.49), new THREE.Vector2(-0.49, 0.49)])
    s.holes.push(new THREE.Path([new THREE.Vector2(-0.35, -0.35), new THREE.Vector2(-0.35, 0.35), new THREE.Vector2(0.35, 0.35), new THREE.Vector2(0.35, -0.35)]))
    return new THREE.ShapeGeometry(s)
  })())
  const fences = Array.from({ length: 8 }, () => flat(fence, '#fff', 0.01))
  const call = flat(lying(new THREE.RingGeometry(1.0, 1.2, 48)), '#fff', 0.013)

  /* ── tokens ── */
  const outline = new THREE.Path()
  outline.moveTo(0.001, 0)
  outline.lineTo(0.4, 0)
  outline.quadraticCurveTo(0.44, 0.04, 0.42, 0.13)
  outline.quadraticCurveTo(0.3, 0.2, 0.25, 0.32)
  outline.quadraticCurveTo(0.17, 0.5, 0.17, 0.58)
  outline.lineTo(0.27, 0.62)
  outline.lineTo(0.17, 0.68)
  const skirt = keep(new THREE.LatheGeometry(outline.getPoints(8), 32))
  const head = keep(new THREE.SphereGeometry(0.265, 24, 18))
  const band = keep(new THREE.TorusGeometry(0.405, 0.035, 8, 36).rotateX(Math.PI / 2))
  const gloss = Object.fromEntries(COLORS.map((c) => [c, mat(DEEP[c], 0.26, { envMapIntensity: 1.5 })])) as Record<Color, THREE.MeshStandardMaterial>
  const white = mat('#fff8ea', 0.4)
  const tokens: Token[] = COLORS.flatMap((c) =>
    [0, 1, 2, 3].map((i) => {
      const group = new THREE.Group()
      for (const [geo, m, y] of [[skirt, gloss[c], 0], [head, gloss[c], 0.86], [band, white, 0.05]] as const) {
        const p = new THREE.Mesh(geo, m)
        p.position.y = y
        p.castShadow = p.receiveShadow = true
        group.add(p)
      }
      group.visible = false
      scene.add(group)
      return { c, i, g: group, rest: new THREE.Vector3(), size: 1, pos: 0, from: null, held: false }
    }),
  )
  const token = (c: Color, i: number) => tokens.find((t) => t.c === c && t.i === i)!

  /* ── the die ── */
  const die = new THREE.Group()
  const cube = new THREE.Mesh(keep(new RoundedBoxGeometry(DIE, DIE, DIE, 5, 0.17)), mat('#fffaf0', 0.28, { envMapIntensity: 1.4 }))
  cube.castShadow = cube.receiveShadow = true
  die.add(cube)
  const pip = keep(new THREE.CircleGeometry(0.115, 20))
  const pipOne = keep(new THREE.CircleGeometry(0.17, 24))
  const black = mat('#1c1512', 0.5)
  const redPip = mat('#d8291c', 0.5)
  const SPOTS: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] }
  for (const v of [1, 2, 3, 4, 5, 6]) {
    const side = new THREE.Group()
    for (const [x, y] of SPOTS[v]) {
      const p = new THREE.Mesh(v === 1 ? pipOne : pip, v === 1 ? redPip : black)
      p.rotation.x = -Math.PI / 2
      p.position.set(x * 0.28, DIE / 2 + 0.004, y * 0.28)
      side.add(p)
    }
    side.quaternion.copy(UP[v]).invert()
    die.add(side)
  }
  scene.add(die)
  const dieHome = (c: Color) => to(yardMid(c), DIE / 2)

  /* ── bits of paper when one gets home ── */
  const bits = Array.from({ length: 40 }, (_, k) => {
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.22, 0.14)), keep(new THREE.MeshBasicMaterial({ color: ['#fffaf0', '#ffbf1a', '#e23a2c', '#2458f0', '#1c9a52'][k % 5], side: THREE.DoubleSide })))
    m.visible = false
    scene.add(m)
    return { m, a: k * 2.4, up: 3 + (k % 7) * 0.5, out: 0.8 + (k % 5) * 0.55 }
  })
  let party: { at: number; p: THREE.Vector3; big: number } | null = null

  /* ── what's on the table, and what's still to be shown ── */
  let game = -1
  let cur: Live | null = null
  const queue: Live[] = []
  let acts: Act[] = []
  let marks: { ways: Way[]; roll: boolean } = { ways: [], roll: false }
  let shaking = 0
  let rattled = 0
  let cheer: { c: Color[]; at: number } | null = null

  const seatColor = (l: Live) => colorsOf(l, l.turn)[0] ?? 'yellow'

  /** everything where the position says it stands */
  function place(l: Live, slide: boolean) {
    const now = performance.now()
    const groups = new Map<string, Token[]>()
    for (const t of tokens) {
      const pos = l.tokens[t.c]?.[t.i]
      t.g.visible = pos !== undefined
      if (pos === undefined) continue
      t.pos = pos
      const key = spotOf(t.c, t.i, pos).join()
      groups.set(key, [...(groups.get(key) ?? []), t])
    }
    let f = 0
    fences.forEach((m) => (m.visible = false))
    for (const list of groups.values()) {
      const spread = SPREAD[Math.min(list.length, 4) - 1]
      list.forEach((t, k) => {
        const at = to(spotOf(t.c, t.i, t.pos))
        const [dx, dz] = spread[k % 4]
        at.x += dx
        at.z += dz
        const size = t.pos >= HOME ? 0.66 : list.length > 1 ? 0.74 : 1
        if (slide && !calm && (at.distanceTo(t.g.position) > 0.01 || size !== t.size)) t.from = { p: t.g.position.clone(), size: t.g.scale.x, at: now }
        else {
          t.from = null
          t.g.position.copy(at)
          t.g.scale.setScalar(size)
        }
        t.g.rotation.set(0, 0, 0)
        t.rest.copy(at)
        t.size = size
      })
      // two of a colour: nothing gets past
      const [a] = list
      if (a.pos > 0 && a.pos < 52 && COLORS.some((c) => list.filter((t) => t.c === c).length > 1) && fences[f]) {
        const twin = COLORS.find((c) => list.filter((t) => t.c === c).length > 1)!
        fences[f].visible = true
        fences[f].position.copy(to(spotOf(a.c, a.i, a.pos), 0.01))
        ;(fences[f++].material as THREE.MeshBasicMaterial).color.set(PAINT[twin])
      }
    }
  }

  /** an act that runs for `dur`, called with how far through it is */
  const act = (dur: number, run: (k: number) => void, end?: () => void): Act => {
    let from = 0
    return (now) => {
      from ||= now
      const k = clamp((now - from) / (calm ? Math.min(dur, 60) : dur))
      run(k)
      if (k === 1) end?.()
      return k === 1
    }
  }

  function throwDie(l: Live) {
    const d = l.die!
    const by = colorsOf(l, d.s)[0]
    const home = dieHome(by)
    let a: THREE.Quaternion
    // it lands a little askew, as dice do
    const end = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ((d.n * 37) % 11) / 11 - 0.5).multiply(UP[d.v])
    const axis = new THREE.Vector3(1, 0.3, ((d.n * 13) % 7) / 4 - 0.8).normalize()
    const spin = new THREE.Quaternion()
    let hit = 0
    const mid = home.clone().multiplyScalar(0.55)
    acts.push(
      act(TIME.throw, (k) => {
        if (!a) {
          a = die.quaternion.clone()
          onNoise('throw')
        }
        // up over the board, down into the yard, two short bounces
        const h = k < 0.62 ? 5.2 * Math.sin((k / 0.62) * Math.PI) : k < 0.85 ? 0.9 * Math.sin(((k - 0.62) / 0.23) * Math.PI) : 0.22 * Math.sin(((k - 0.85) / 0.15) * Math.PI)
        const out = Math.sin(clamp(k / 0.62) * Math.PI)
        die.position.lerpVectors(home, mid, out * 0.55)
        die.position.y = DIE / 2 + h
        const e = 1 - (1 - k) ** 2.2
        spin.setFromAxisAngle(axis, (1 - e) * Math.PI * 5)
        die.quaternion.slerpQuaternions(a, end, clamp(k * 1.7)).premultiply(spin)
        const now = k >= 0.85 ? 2 : k >= 0.62 ? 1 : 0
        if (now > hit) {
          hit = now
          onNoise('knock')
          if (now === 1) stage.shake(0.05)
        }
      }, () => {
        die.position.copy(home)
        die.quaternion.copy(end)
      }),
      act(d.none ? TIME.none : TIME.read, () => {}),
    )
  }

  function hop(t: Token, end: THREE.Vector3, dur: number, up: number, done?: () => void, size = 1) {
    let a: THREE.Vector3
    let was = 1
    acts.push(
      act(dur, (k) => {
        if (!a) {
          a = t.g.position.clone()
          was = t.g.scale.x
          t.held = true
        }
        t.g.position.lerpVectors(a, end, up > 1 ? ease(k) : k)
        t.g.position.y = lerp(a.y, end.y, k) + Math.sin(k * Math.PI) * up
        const squash = up < 1 ? 1 + Math.sin(k * Math.PI) * 0.12 : 1
        t.g.scale.setScalar(lerp(was, size, k))
        t.g.scale.y *= squash
      }, done),
    )
  }

  /** knocked off: through the air, over and over, back to its yard */
  function knockHome(list: { c: Color; i: number }[]) {
    const from = list.map(({ c, i }) => ({ t: token(c, i), a: new THREE.Vector3(), b: to(spotOf(c, i, 0)) }))
    let begun = false
    acts.push(
      act(TIME.fly, (k) => {
        if (!begun) {
          begun = true
          onNoise('kick')
          stage.shake(0.16)
          for (const f of from) {
            f.a.copy(f.t.g.position)
            f.t.held = true
          }
        }
        for (const { t, a, b } of from) {
          t.g.position.lerpVectors(a, b, k)
          t.g.position.y = Math.sin(k * Math.PI) * (2.2 + a.distanceTo(b) * 0.16)
          t.g.rotation.set(k * Math.PI * 4, 0, k * Math.PI * 2)
          t.g.scale.setScalar(1)
        }
      }, () => {
        for (const { t } of from) t.g.rotation.set(0, 0, 0)
        onNoise('land')
      }),
    )
  }

  function moveToken(m: LastMove) {
    const t = token(m.c, m.i)
    const out = t.pos === 0
    // going back onto the one square this colour never visits (the colour opposite calls it 26): it lands there, then steps into its home column
    const door = !!m.back && m.path.at(-1) === 52
    const land = (p: number) => (door && p === 52 ? spotOf(OPPOSITE[m.c], m.i, 26) : spotOf(m.c, m.i, p))
    m.path.forEach((p) => {
      const home = p >= HOME
      hop(t, to(land(p)), out ? TIME.out : home ? TIME.home : TIME.step, out || home ? 1.7 : 0.42, () => {
        onNoise(home ? 'home' : out ? 'out' : 'step')
        if (home) party = { at: performance.now(), p: to(spotOf(m.c, m.i, p)), big: 1 }
      }, home ? 0.66 : 1)
    })
    const at = m.path.at(-1)!
    const here = land(at).join()
    const kicks = m.kicks ?? []
    const direct = kicks.filter((v) => spotOf(v.c, v.i, v.from).join() === here)
    const across = kicks.filter((v) => !direct.includes(v))
    if (direct.length) knockHome(direct)
    if (across.length && m.jump !== undefined) {
      hop(t, to(spotOf(m.c, m.i, m.jump)), TIME.jump, 1.5)
      knockHome(across)
    } else if (door) hop(t, to(spotOf(m.c, m.i, at)), TIME.step, 0.42, () => onNoise('step'))
  }

  /** the next position waiting: works out what happened, and lines up how to show it */
  function next() {
    const l = queue.shift()!
    const was = cur
    cur = l
    const rolled = !!was && (l.die?.n ?? 0) === (was.die?.n ?? 0) + 1
    const moved = !!was && (l.last?.n ?? 0) === (was.last?.n ?? 0) + 1
    const same = !!was && l.die?.n === was.die?.n && l.last?.n === was.last?.n && allColors(l).length === allColors(was).length
    if (!same) marks = { ways: [], roll: false }
    paintMarks()
    if (rolled) throwDie(l)
    if (moved) moveToken(l.last!)
    if (rolled || moved) acts.push(act(1, () => {}, () => place(l, true)))
    else {
      place(l, false)
      if (!l.rolled) die.position.copy(dieHome(seatColor(l)))
      else die.position.copy(dieHome(colorsOf(l, l.die!.s)[0]))
      if (l.die) die.quaternion.copy(UP[l.die.v])
    }
    // the die is handed on
    const nextHome = dieHome(seatColor(l))
    if (l.winner === undefined && !l.rolled && (rolled || moved) && die.position.distanceTo(nextHome) + (was!.turn === l.turn ? 0 : 1) > 0.01) {
      let a: THREE.Vector3
      acts.push(act(TIME.pass, (k) => {
        a ??= die.position.clone()
        die.position.lerpVectors(a, nextHome, ease(k))
        die.position.y = DIE / 2 + Math.sin(k * Math.PI) * 1.6
      }, () => was!.turn !== l.turn && onNoise('pass')))
    }
    acts.push(act(1, () => {}, () => {
      for (const t of tokens) t.held = false
      if (l.winner !== undefined && was) {
        cheer = { c: colorsOf(l, l.winner), at: performance.now() }
        party = { at: performance.now(), p: new THREE.Vector3(), big: 2.6 }
      }
      onShown(l)
    }))
  }

  /* ── marks ── */
  function paintMarks() {
    goals.forEach((x) => Object.values(x).forEach((m) => (m.visible = false)))
    dots.forEach((m) => (m.visible = false))
    halos.forEach((m) => (m.visible = false))
    call.visible = marks.roll
    if (marks.roll && cur) {
      call.position.copy(dieHome(seatColor(cur))).setY(0.013)
      ;(call.material as THREE.MeshBasicMaterial).color.set(PAINT[seatColor(cur)])
    }
    let d = 0
    marks.ways.forEach((w, k) => {
      const x = goals[k]
      if (!x) return
      const p = to(spotOf(w.c, w.i, w.end))
      for (const m of [x.disc, x.ring]) {
        m.visible = true
        m.position.set(p.x, m.position.y, p.z)
      }
      ;(x.ring.material as THREE.MeshBasicMaterial).color.set(PAINT[w.c])
      if (w.kicks.length) {
        // round the token to tap (a line kick can carry yours past its square, into the home column)
        const [a] = w.aims
        const q = a && cur ? to(spotOf(a.c, a.i, cur.tokens[a.c]![a.i])) : p
        x.burst.visible = true
        x.burst.position.set(q.x, x.burst.position.y, q.z)
      }
      if (w.back) {
        x.curl.visible = true
        x.curl.position.set(p.x, x.curl.position.y, p.z)
        ;(x.curl.material as THREE.MeshBasicMaterial).color.set(PAINT[w.c])
      }
      // a line kick goes the same way as the move it follows on from: one lot of dots will do
      const last = marks.ways[k - 1]
      if (last && last.c === w.c && last.i === w.i && last.n === w.n && !!last.back === !!w.back) return
      for (const s of w.path.slice(0, w.path.at(-1) === w.end ? -1 : undefined)) {
        const m = dots[d++]
        if (!m) break
        m.visible = true
        const q = to(spotOf(w.c, w.i, s))
        m.position.set(q.x, m.position.y, q.z)
        ;(m.material as THREE.MeshBasicMaterial).color.set(w.c === 'yellow' ? '#d08a00' : PAINT[w.c])
      }
    })
    movers().forEach((t, k) => {
      const m = halos[k]
      if (!m) return
      m.visible = true
      m.position.set(t.rest.x, m.position.y, t.rest.z)
      m.scale.setScalar(t.size)
    })
  }
  const movers = () => tokens.filter((t) => marks.ways.some((w) => w.c === t.c && w.i === t.i))

  function step(now: number): boolean | 'idle' {
    let busy = false
    /** only something waiting to be tapped is moving */
    let idle = false
    // finished acts hand straight over to the next, so nothing waits a frame
    while (acts.length || queue.length) {
      if (!acts.length) next()
      busy = true
      if (!acts[0]?.(now)) break
      acts.shift()
    }
    const lifting = movers()
    for (const t of tokens) {
      if (!t.g.visible || t.held) continue
      if (t.from) {
        const k = clamp((now - t.from.at) / TIME.settle)
        t.g.position.lerpVectors(t.from.p, t.rest, ease(k))
        t.g.scale.setScalar(lerp(t.from.size, t.size, k))
        if (k === 1) t.from = null
        busy = true
        continue
      }
      t.g.position.copy(t.rest)
      if (cheer?.c.includes(t.c)) {
        t.g.position.y = Math.abs(Math.sin((now - cheer.at) / 170 + t.i)) * 0.9
        idle = true
      } else if (lifting.includes(t) && !calm) {
        t.g.position.y = 0.1 + Math.abs(Math.sin(now / 230)) * 0.32
        idle = true
      }
    }
    if (marks.ways.length && !calm) {
      const s = 1 + Math.sin(now / 160) * 0.09
      for (const x of goals) x.burst.scale.setScalar(s)
      idle = true
    }
    if (marks.roll && !acts.length && cur) {
      const home = dieHome(seatColor(cur))
      if (shaking && !calm) {
        const t = now - shaking
        die.position.set(home.x + Math.sin(t / 21) * 0.24, home.y + 1.1 + Math.sin(t / 27) * 0.3, home.z + Math.cos(t / 24) * 0.2)
        die.rotation.x += 0.31
        die.rotation.z += 0.23
        busy = true
        if (now - rattled > 95) {
          rattled = now
          onNoise('rattle')
        }
      } else {
        // waiting to be picked up: a nudge every so often
        const t = calm ? 0 : (now % 1500) / 1500
        die.position.copy(home)
        if (t < 0.22) die.position.y += Math.sin((t / 0.22) * Math.PI) * 0.34
        call.scale.setScalar(calm ? 1 : 1 + Math.sin(now / 230) * 0.06)
      }
      idle ||= !calm
    }
    if (party) {
      const k = (now - party.at) / (900 * Math.sqrt(party.big))
      for (const b of bits) {
        b.m.visible = k < 1 && !calm
        const up = b.up * party.big * k - 7 * party.big * k * k
        b.m.position.set(party.p.x + Math.cos(b.a) * b.out * party.big * k, Math.max(0.05, 0.6 + up), party.p.z + Math.sin(b.a) * b.out * party.big * k)
        b.m.rotation.set(k * 9 + b.a, k * 7, b.a)
      }
      if (k >= 1) party = null
      else busy = true
    }
    return busy || (idle && 'idle')
  }

  return {
    set(l, n) {
      const colours = allColors(l)
      if (n !== game || colours.join() !== inPlay.join()) {
        inPlay = colours
        paintBoard()
      }
      if (n !== game) {
        // another game: straight to it
        game = n
        queue.length = acts.length = 0
        cur = cheer = null
        for (const t of tokens) t.held = false
      }
      queue.push(l)
      wake()
    },
    mark(m) {
      marks = m
      if (!m.roll) shaking = 0
      paintMarks()
      wake()
    },
    shake(on) {
      if (on && !marks.roll) return
      shaking = on ? performance.now() : 0
      wake()
    },
    faces(f) {
      faces = f
      paintBoard()
      wake()
    },
    at(x, y) {
      const r = stage.point(x, y)
      if (r.direction.y > -0.01) return null
      // fingers aim at a token's body, a little above the board
      const k = (0.3 - r.origin.y) / r.direction.y
      const [a, b] = [r.origin.x + r.direction.x * k, r.origin.z + r.direction.z * k]
      return [7.5 + a * cos + b * sin, 7.5 - a * sin + b * cos]
    },
    spot: spotOf,
    where: (x, y) => stage.onPage(to([x, y], 0.3)),
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
