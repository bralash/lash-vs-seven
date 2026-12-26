import * as THREE from 'three'
import type { Seat } from '../../../lobby/rooms'
import { createStage } from '../../../match/board3d/stage'
import { pairOf, type Flip } from '../engine'
import { FACES, faceSvg } from '../Faces'
import { CLOTH, buildTailor } from './tailor'

/*
 * The cards on the tailor's table: dealt out, lifted and turned over, and a found pair carried to its finder's side,
 * leaving its two places empty. Everything follows the match's `log` (cards come two to a go), and every card keeps
 * its own times, so a quick player or Ops never cuts an animation short: the next card waits its turn instead.
 *
 * A card's underside is blank until it's really turned over: nothing here knows more than the players have seen.
 */

export type Noise = 'deal' | 'find' | 'slap'
export interface Table {
  /** one board: another key is another deal */
  key: string
  size: number
  /** shuffled and ready to be laid out */
  ready: boolean
  log: Flip[]
  /** online: the card waiting for the other phone */
  lifting?: number
  winner: Seat | -1 | null
}
export interface Told {
  /** the first `n` cards of the log are face up on the table */
  up(n: number): void
  /** …and what came of them has played out: the pair is with its finder, or the miss has been seen */
  settled(n: number): void
  noise(n: Noise): void
}
export interface CardScene {
  set(t: Table): void
  mark(m: { over: number | null; focus: number | null }): void
  /** the card's place under a point on the page, or -1 */
  pick(x: number, y: number): number
  where(i: number): { x: number; y: number }
  stats(): { drawn: number; level: number; ms: number }
  dispose(): void
}

const WIDE = 8.2
const FLIP = 400
/** a miss stays up at least this long before anyone can turn another card */
const LOOK = 900
/** …and goes back by itself after this */
const STAY = 1500
const ADMIRE = 330
const CARRY = 560
/** the finders' piles: at the far edge, under each player's plate */
const PILE = { x: 2.24, z: -5.22, size: 1.02, wide: 4 }
const THICK = 0.055
const MAT = ['#ff6f4a', '#3f63f7']

interface Pose {
  x: number
  y: number
  z: number
  /** turned on the table */
  r: number
  /** 0 face down, 1 face up */
  up: number
  s: number
}
interface Job {
  at: number
  dur: number
  to: Partial<Pose>
  arc: number
  from?: Pose
  kind?: 'down'
}
interface Card {
  g: THREE.Group
  face: THREE.Mesh
  now: Pose
  jobs: Job[]
  hover: number
}

function picture(svg: string) {
  return new Promise<HTMLImageElement>((ok, no) => {
    const im = new Image()
    im.onload = () => ok(im)
    im.onerror = no
    im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  })
}

export async function createCardScene(host: HTMLElement, onFail: () => void, tell: Told): Promise<CardScene> {
  const pictures = await Promise.all(FACES.map((f) => picture(faceSvg(f, 384))))
  const corners: THREE.Vector3[] = []
  for (const x of [-CLOTH, CLOTH]) corners.push(new THREE.Vector3(x, 0, CLOTH), new THREE.Vector3(x, 0, PILE.z - 0.66))
  const stage = await createStage(host, onFail, { background: '#c08a55', fog: [45, 90], exposure: 0.7, environment: 0.22, from: [0, 1, 0.24], fromWide: [0, 1, 0.42], corners }, step)
  const { calm, scene, keep, put, sheet, wake } = stage
  buildTailor(stage)
  const paint = (extra: THREE.MeshStandardMaterialParameters) => keep(new THREE.MeshStandardMaterial({ roughness: 0.75, ...extra }))

  /* ── each finder's strip of felt ── */
  for (const s of [0, 1]) put(new THREE.PlaneGeometry(PILE.wide + 0.24, 1.3).rotateX(-Math.PI / 2), paint({ color: MAT[s], roughness: 1 }), s ? PILE.x : -PILE.x, -0.035, PILE.z, false)

  /* ── the cards ── */
  const shape = new THREE.Shape()
  {
    const h = 0.5
    const r = 0.1
    shape.moveTo(-h + r, -h)
    shape.lineTo(h - r, -h).quadraticCurveTo(h, -h, h, -h + r)
    shape.lineTo(h, h - r).quadraticCurveTo(h, h, h - r, h)
    shape.lineTo(-h + r, h).quadraticCurveTo(-h, h, -h, h - r)
    shape.lineTo(-h, -h + r).quadraticCurveTo(-h, -h, -h + r, -h)
  }
  const slab = keep(new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2))
  const flat = new THREE.ShapeGeometry(shape, 6)
  const spots = flat.getAttribute('position')
  flat.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: spots.count }, (_, k) => [spots.getX(k) + 0.5, spots.getY(k) + 0.5]).flat(), 2))
  flat.rotateX(-Math.PI / 2)
  keep(flat)
  const under = keep(flat.clone().rotateZ(Math.PI))

  const back = sheet(384)
  {
    // a wax print: rings and rays in cream on coral
    const { g } = back
    g.fillStyle = '#ef5b39'
    g.fillRect(0, 0, 384, 384)
    g.save()
    g.beginPath()
    g.rect(26, 26, 332, 332)
    g.clip()
    for (const [x, y] of [[192, 192], [26, 26], [358, 26], [26, 358], [358, 358]]) {
      for (const [r, c] of [[104, '#c23a20'], [92, '#ffd98a'], [80, '#ef5b39'], [44, '#c23a20'], [34, '#ffd98a'], [15, '#c23a20']] as const) {
        g.fillStyle = c
        g.beginPath()
        g.arc(x, y, r, 0, 7)
        g.fill()
      }
      g.fillStyle = '#ffd98a'
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2
        g.beginPath()
        g.arc(x + Math.cos(a) * 62, y + Math.sin(a) * 62, 7, 0, 7)
        g.fill()
      }
    }
    g.restore()
    g.strokeStyle = '#ffe9bf'
    g.lineWidth = 9
    g.strokeRect(24, 24, 336, 336)
  }
  const paper = paint({ color: '#fff6e2' })
  const backs = paint({ map: back.t })
  const blank = paint({ color: '#fff6e2' })
  const faces = pictures.map((im) => {
    const { g, t } = sheet(384)
    g.drawImage(im, 0, 0, 384, 384)
    // the pictures keep their own colours whatever the light does
    return keep(new THREE.MeshBasicMaterial({ map: t, color: '#f3efe8', toneMapped: false }))
  })

  let cards: Card[] = []
  let size = 4
  let cell = WIDE / size
  const wide = () => cell * 0.88
  /** laid by hand: never quite straight, but the same every time */
  const askew = (i: number) => (((i * 7919) % 13) - 6) * 0.0045
  const home = (i: number): Pose => ({ x: ((i % size) - (size - 1) / 2) * cell, y: 0, z: (Math.floor(i / size) - (size - 1) / 2) * cell, r: askew(i), up: 0, s: wide() })
  const add = (at: Pose) => {
    const g = new THREE.Group()
    const body = new THREE.Mesh(slab, paper)
    body.scale.y = THICK
    body.castShadow = body.receiveShadow = true
    const top = new THREE.Mesh(flat, backs)
    top.position.y = THICK + 0.001
    const face = new THREE.Mesh(under, blank)
    face.position.y = -0.001
    top.receiveShadow = face.receiveShadow = true
    g.add(body, top, face)
    scene.add(g)
    const c: Card = { g, face, now: { ...at }, jobs: [], hover: 0 }
    pose(c)
    return c
  }
  function pose(c: Card, lift = 0) {
    const { x, y, z, r, up, s } = c.now
    const tip = up * Math.PI
    // it turns over about its own middle, and never dips into the cloth
    c.g.scale.set(s, 1, s)
    c.g.rotation.set(0, r, 0)
    c.g.rotateZ(tip)
    c.g.position.set(x, y + lift + c.hover + THICK * (1 - Math.cos(tip)) * 0.5 + Math.sin(tip) * s * 0.5, z)
  }

  /* ── what happens when ── */
  let known: Table | null = null
  /** cards of the log that are already on their way */
  let done = 0
  /** the next card can start turning now */
  let free = 0
  let events: { at: number; run: () => void }[] = []
  let marks: { over: number | null; focus: number | null } = { over: null, focus: null }
  const quick = (ms: number) => (calm ? 1 : ms)
  const send = (i: number, at: number, dur: number, to: Partial<Pose>, arc = 0, kind?: Job['kind']) => cards[i].jobs.push({ at, dur: quick(dur), to, arc: calm ? 0 : arc, kind })
  const later = (at: number, run: () => void) => events.push({ at, run })

  /** where pair `k` of `n` lies in its finder's pile, and its second card with it */
  const inPile = (s: Seat, k: number, n: number, second: boolean): Pose => {
    const gap = Math.min(0.62, (PILE.wide - PILE.size - 0.1) / Math.max(1, n - 1))
    return { x: (s ? PILE.x : -PILE.x) + (k - (n - 1) / 2) * gap + (second ? 0.07 : -0.02), y: k * 0.03 + (second ? THICK + 0.01 : 0), z: PILE.z + (second ? 0.05 : -0.03), r: second ? -0.05 : 0.04, up: 1, s: PILE.size }
  }
  /** the pairs in the first `n` cards of the log, by finder */
  const pairsOf = (log: Flip[], n: number) => {
    const out: [Flip[][], Flip[][]] = [[], []]
    for (let k = 1; k < n; k += 2) if (pairOf(log[k - 1].c) === pairOf(log[k].c)) out[log[k].s].push([log[k - 1], log[k]])
    return out
  }
  const show = (f: Flip) => (cards[f.i].face.material = faces[pairOf(f.c)] ?? blank)

  function turn(log: Flip[], k: number) {
    const now = performance.now()
    const f = log[k]
    let start = Math.max(now, free)
    show(f)
    const second = k % 2 === 1
    // the last miss goes back as the next go begins, if it hasn't yet
    if (!second) for (const c of cards) for (const j of c.jobs) if (j.kind === 'down') j.at = Math.min(j.at, start)
    // the very card that was a miss, wanted again: it has to be back on the table first
    const before = cards[f.i].jobs.at(-1)
    if (before) start = Math.max(start, before.at + before.dur)
    send(f.i, start, FLIP, { up: 1 }, 0.35)
    later(start, () => tell.noise('deal'))
    const land = start + quick(FLIP)
    later(land, () => tell.up(k + 1))
    if (!second) {
      free = start + 220
      return
    }
    const mate = log[k - 1]
    if (pairOf(mate.c) !== pairOf(f.c)) {
      free = land + LOOK
      later(free, () => tell.settled(k + 1))
      for (const x of [mate, f]) send(x.i, land + STAY, FLIP, { up: 0 }, 0.25, 'down')
      return
    }
    free = land + 120
    later(land, () => tell.noise('find'))
    const pile = pairsOf(log, k + 1)[f.s]
    const go = land + ADMIRE
    pile.forEach(([a, b], n) => {
      const last = n === pile.length - 1
      send(a.i, go, last ? CARRY : 260, inPile(f.s, n, pile.length, false), last ? 1.5 : 0)
      send(b.i, go + (last ? 70 : 0), last ? CARRY : 260, inPile(f.s, n, pile.length, true), last ? 1.7 : 0)
    })
    later(go + quick(CARRY + 70), () => {
      tell.noise('slap')
      tell.settled(k + 1)
    })
  }

  /** the board as it stands, with nothing moving */
  function lay(t: Table) {
    for (const c of cards) scene.remove(c.g)
    size = t.size
    cell = WIDE / size
    events = []
    free = 0
    // waiting to be dealt: one squared-up deck in the middle of the cloth
    const deck = (i: number): Pose => ({ x: 0, y: i * (THICK + 0.004), z: 0, r: askew(i) * 2, up: 0, s: wide() })
    cards = Array.from({ length: size * size }, (_, i) => add(t.ready && t.log.length ? home(i) : deck(i)))
    done = t.log.length
    pairsOf(t.log, done).forEach((pile, s) =>
      pile.forEach((two, n) =>
        two.forEach((f, k) => {
          show(f)
          cards[f.i].now = inPile(s as Seat, n, pile.length, k === 1)
          pose(cards[f.i])
        }),
      ),
    )
    if (done % 2) {
      const f = t.log[done - 1]
      show(f)
      cards[f.i].now.up = 1
      pose(cards[f.i])
    }
    if (done) tell.up(done), tell.settled(done)
  }
  /** from the top of the deck, row by row */
  function deal() {
    const now = performance.now() + 250
    const gap = quick(size === 4 ? 55 : 26)
    const n = cards.length
    for (let k = 0; k < n; k++) {
      send(n - 1 - k, now + k * gap, 360, home(n - 1 - k), 0.7)
      if (k % (size === 4 ? 1 : 2) === 0) later(now + k * gap, () => tell.noise('deal'))
    }
    free = now + n * gap + quick(360)
  }

  function step(now: number) {
    let busy = false
    if (events.length) {
      const due = events.filter((e) => e.at <= now)
      events = events.filter((e) => e.at > now)
      due.forEach((e) => e.run())
      if (events.length) busy = true
    }
    cards.forEach((c, i) => {
      let lift = 0
      let moved = false
      while (c.jobs.length && now >= c.jobs[0].at) {
        const j = c.jobs[0]
        j.from ??= { ...c.now }
        const k = Math.min(1, (now - j.at) / j.dur)
        const e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2
        for (const key of Object.keys(j.to) as (keyof Pose)[]) c.now[key] = j.from[key] + (j.to[key]! - j.from[key]) * e
        lift = j.arc * 4 * k * (1 - k)
        moved = true
        if (k < 1) break
        c.jobs.shift()
      }
      if (c.jobs.length) busy = true
      // a card you're pointing at, or that's waiting for the other phone, comes up off the cloth
      const still = !c.jobs.length && c.now.up === 0
      const want = known?.lifting === i && still ? 0.42 : marks.over === i && still ? 0.13 : 0
      if (Math.abs(want - c.hover) > 0.002) {
        c.hover += (want - c.hover) * (calm ? 1 : 0.24)
        moved = busy = true
      } else if (c.hover !== want) {
        c.hover = want
        moved = true
      }
      if (moved) pose(c, lift)
    })
    return busy
  }

  /* ── fingers and keys ── */
  const ring = new THREE.Mesh(keep(new THREE.RingGeometry(0.72, 0.78, 4, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 4)), keep(new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false })))
  ring.visible = false
  scene.add(ring)
  const cloth = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const hit = new THREE.Vector3()

  return {
    set(t) {
      const was = known
      known = t
      if (!was || was.key !== t.key || was.size !== t.size || t.log.length < done) {
        lay(t)
        if (t.ready && !t.log.length) deal()
        if (!was) stage.enter([5, 13, 12], [0, 0, 0], 1700)
      } else {
        if (t.ready && !was.ready) deal()
        while (done < t.log.length) turn(t.log, done++)
      }
      // the winner's cards jump for joy, once the last pair is in
      if (t.winner !== null && t.winner !== -1 && was && was.winner === null) {
        const at = Math.max(performance.now(), free) + ADMIRE + CARRY + 200
        pairsOf(t.log, done)[t.winner].forEach((two, n) => two.forEach((f) => send(f.i, at + n * 55, 380, {}, 0.6)))
      }
      wake()
    },
    mark(m) {
      marks = m
      ring.visible = m.focus !== null
      if (m.focus !== null) {
        const p = home(m.focus)
        ring.position.set(p.x, 0.02, p.z)
        ring.scale.setScalar(cell * 0.92)
      }
      wake()
    },
    pick(x, y) {
      if (!stage.point(x, y).intersectPlane(cloth, hit)) return -1
      const col = Math.floor(hit.x / cell + size / 2)
      const row = Math.floor(hit.z / cell + size / 2)
      return col < 0 || col >= size || row < 0 || row >= size ? -1 : row * size + col
    },
    where(i) {
      const p = home(i)
      return stage.onPage(new THREE.Vector3(p.x, 0, p.z))
    },
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
