import * as THREE from 'three'
import { H, W, outline, paperCards } from '../../../match/board3d/paperCards'
import { createStage } from '../../../match/board3d/stage'
import { colourOf, faceOf, isWild, kindOf } from '../engine'
import { BACK, LINES, PAPER, SAIL, WILD, paperOf, wordOf } from '../faces'
import { buildBeach } from './beach'

/*
 * Uno on the lid of a cooler box at the beach: cards fly from your hand to the pile and from the deck to whoever
 * draws, what's owed piles up in front of whoever has to take it, and the lid turns the colour being played.
 * It only draws and animates; the page owns the rules and your hand (UnoTable.tsx, UnoMatch.tsx).
 */

export type Noise = 'slap' | 'slam' | 'deal'
export interface Table {
  /** which deal this is: a new one gathers the cards up and deals again */
  key: string
  phase: 'deal' | 'play' | 'done'
  /** who's playing: whoever's hand is on the page, then round the table in seat order; and their names */
  seats: number[]
  names: string[]
  turn: number | null
  /** cards in each hand, by seat */
  counts: number[]
  /** the last few cards on the pile, each with its number since the start of the deal (0: the one turned up) and who played it */
  pile: { i: number; c: number; s: number | null }[]
  /** the colour to match; null when anything goes */
  colour: number | null
  /** cards the player to move has to draw */
  owe: number
  /** left in the deck, what's written by it, and whether you may draw */
  stock: number
  deck: string
  go: boolean
  dir: number
  /** a word stamped on the table in front of someone: `id` says it's a new one */
  stamp: { id: string; s: number; says: string } | null
}
export interface UnoScene {
  set(t: Table): void
  /** where on the page the next card you play leaves from, and how wide it is there */
  from(x: number, y: number, w: number): void
  /** where on the page your hand is: cards you draw go there */
  hand(x: number, y: number): void
  /** is that spot on the page the deck? */
  deckAt(x: number, y: number): boolean
  stats(): { drawn: number; level: number; ms: number }
  dispose(): void
}

const DECK_X = -1.15
const PILE_X = 1.12
/** how many cards of the pile are drawn, and of one hand */
export const DEEP = 14
const HELD = { 2: 10, 3: 7, 4: 7 } as Record<number, number>
const SIZE: Record<number, number> = { 2: 1.28, 3: 1.04, 4: 1.04 }
/** round the table from this side: the hands (x, z, which way they're turned) */
const HANDS: Record<number, [number, number, number][]> = {
  2: [[0, 0, 0], [0, -4, 0]],
  3: [[0, 0, 0], [-3.4, -0.9, 1.1], [3.4, -0.9, -1.1]],
  4: [[0, 0, 0], [-3.4, -0.7, 1.1], [0, -4.1, 0], [3.4, -0.7, -1.1]],
}
/** …their name tags (none one-on-one: the score cards say it) */
const TAGS: Record<number, ([number, number] | null)[]> = {
  2: [null, null],
  3: [null, [-3, 1.25], [3, 1.25]],
  4: [null, [-3, 1.45], [2.3, -3.55], [3, 1.45]],
}
/** …and what they owe, or a word for them: x, z, and how much room there is across */
const LAPS: Record<number, [number, number, number][]> = {
  2: [[0, 3.1, 3.6], [0, -2.55, 3.4]],
  3: [[0, 2.65, 2.6], [-2.95, 2.75, 1.1], [2.95, 2.75, 1.1]],
  4: [[0, 2.65, 2.6], [-2.95, 2.95, 1.1], [0, -2.45, 2.6], [2.95, 2.95, 1.1]],
}
const DEAL_MS = 46
const FLY_MS = 400
const ease = (k: number) => k * k * (3 - 2 * k)
const clamp = (k: number) => Math.min(1, Math.max(0, k))
/** the same small untidiness for the same card every time */
const mess = (n: number) => ((Math.sin(n * 127.1 + 3.7) * 43758.5453) % 1 + 1) % 1 - 0.5

interface Pose3 {
  p: THREE.Vector3
  q: THREE.Quaternion
  size: number
}
interface Piece {
  g: THREE.Group
  to: Pose3
  move: (Pose3 & { at: number; dur: number; up: number; noise: Noise | null; gone: boolean; done?: () => void }) | null
  hop: number
}

export async function createUnoScene(host: HTMLElement, onFail: () => void, onNoise: (n: Noise) => void): Promise<UnoScene> {
  await document.fonts.load('800 60px "Bricolage Grotesque"').catch(() => {})
  /** what has to fit: the deck and pile, the hands round the edge, and what's owed on this side */
  const reach = (n: number) =>
    [-1, 1].flatMap((s) =>
      n === 2
        ? [new THREE.Vector3(s * 2.35, 0, 4), new THREE.Vector3(s * 2.35, 0, -1.4), new THREE.Vector3(s * 1.7, 1.45, -4.2)]
        : [new THREE.Vector3(s * 3.75, 0, 3.3), new THREE.Vector3(s * 3.95, 1.3, -0.7), new THREE.Vector3(s * 1.4, 1.3, n === 4 ? -4.2 : -2.3)],
    )
  const stage = await createStage(host, onFail, { background: '#9fd9de', fog: [40, 95], exposure: 0.98, environment: 0.16, from: [0, 0.98, 1], fromWide: [0, 0.76, 1], corners: reach(2) }, step)
  const { calm, scene, keep, sheet, wake } = stage
  const beach = buildBeach(stage)

  /* ── the cards ── */
  // one of each: 13 in each colour, the two Wilds, the back
  const FACES = [...Array.from({ length: 52 }, (_, i) => Math.floor(i / 13) * 25 + [0, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23][i % 13]), 100, 104]
  const faceIndex = (c: number) => FACES.findIndex((f) => faceOf(f) === faceOf(c) && colourOf(f) === colourOf(c))
  const CW = 256
  const CH = 358
  const mark = (g: CanvasRenderingContext2D, c: number, x: number, y: number, size: number, ink: string) => {
    g.save()
    g.translate(x, y)
    g.scale(size / 100, size / 100)
    const kind = kindOf(c)
    if (kind === 'wild') sails(g)
    else if (LINES[kind]) {
      g.strokeStyle = ink
      g.lineWidth = 14
      g.lineCap = g.lineJoin = 'round'
      g.stroke(new Path2D(LINES[kind]))
    } else {
      const word = wordOf(c)
      g.fillStyle = ink
      g.font = `800 ${word.length > 1 ? 92 : 124}px "Bricolage Grotesque"`
      g.letterSpacing = '-6px'
      g.textAlign = 'center'
      g.fillText(word, -3, word.length > 1 ? 31 : 42)
      if (word === '6' || word === '9') g.fillRect(-24, 54, 48, 9)
    }
    g.restore()
  }
  const sails = (g: CanvasRenderingContext2D) => {
    const sail = new Path2D(SAIL)
    for (const p of PAPER) {
      g.fillStyle = p.flat
      g.fill(sail)
      g.rotate(Math.PI / 2)
    }
  }
  const fold = (g: CanvasRenderingContext2D, color: string) => {
    g.fillStyle = color
    g.beginPath()
    g.moveTo(CW - 14, 14)
    g.lineTo(CW - 14, CH - 14)
    g.lineTo(14, CH - 14)
    g.fill()
  }
  const makeCard = paperCards(stage, FACES.length + 1, CW, CH, 1.25, (g, i) => {
    g.fillStyle = '#fffaf0'
    g.fillRect(0, 0, CW, CH)
    g.save()
    g.beginPath()
    g.roundRect(14, 14, CW - 28, CH - 28, 16)
    g.clip()
    if (i === FACES.length) {
      // the back: a sun going down into the sea
      g.fillStyle = BACK.flat
      g.fillRect(0, 0, CW, CH)
      fold(g, BACK.fold)
      g.fillStyle = '#ffb12e'
      g.beginPath()
      g.arc(CW / 2, CH / 2, 62, 0, 7)
      g.fill()
      g.fillStyle = BACK.flat
      for (let k = 0; k < 4; k++) {
        g.beginPath()
        g.roundRect(CW / 2 - 78 + k * 13, CH / 2 + 8 + k * 17, 156 - k * 26, 7, 4)
        g.fill()
      }
      g.restore()
      return
    }
    const c = FACES[i]
    const p = paperOf(c)
    g.fillStyle = p.flat
    g.fillRect(0, 0, CW, CH)
    fold(g, p.fold)
    if (kindOf(c) === 'wild4') {
      g.save()
      g.translate(CW / 2, CH / 2)
      g.scale(2.15, 2.15)
      sails(g)
      g.restore()
      g.strokeStyle = WILD.fold
      g.lineWidth = 22
      g.lineJoin = 'round'
      g.font = '800 128px "Bricolage Grotesque"'
      g.letterSpacing = '-8px'
      g.textAlign = 'center'
      g.strokeText('+4', CW / 2 - 4, CH / 2 + 43)
      g.fillStyle = '#fffaf0'
      g.fillText('+4', CW / 2 - 4, CH / 2 + 43)
    } else mark(g, c, CW / 2, CH / 2, isWild(c) ? 215 : 150, p.mark)
    if (kindOf(c) !== 'wild') {
      mark(g, c, 48, 54, 46, p.mark)
      g.translate(CW - 48, CH - 54)
      g.rotate(Math.PI)
      mark(g, c, 0, 0, 46, p.mark)
    }
    g.restore()
    // a line round the edge, so one card on another doesn't run into it
    g.strokeStyle = '#a98d68'
    g.lineWidth = 4
    g.beginPath()
    g.roundRect(2, 2, CW - 4, CH - 4, 22)
    g.stroke()
  })

  const Z = new THREE.Vector3(0, 0, 1)
  const flat = (turn: number) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2).multiply(new THREE.Quaternion().setFromAxisAngle(Z, turn))
  const HIDDEN = (() => {
    const o = new THREE.Object3D()
    o.rotation.set(Math.PI / 2, 0, 0)
    o.rotateZ(Math.PI)
    return o.quaternion
  })()
  const hidden = (turn: number) => HIDDEN.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z, turn))

  let cur: Table | null = null
  let size = SIZE[2]
  const pile = new Map<number, Piece>()
  let hands: Record<number, Piece[]> = {}
  let owed: Piece[] = []
  let going: Piece[] = []
  let origin: { x: number; y: number; w: number } | null = null
  let handSpot = { x: innerWidth / 2, y: innerHeight * 0.86 }
  /** nothing new starts before this: the deal, and the card before, come first */
  let free = 0
  let dealt = false
  let jobs: { at: number; run: () => void }[] = []
  const later = (at: number, run: () => void) => (calm || at <= performance.now() ? run() : void jobs.push({ at, run }))

  /* ── the deck ── */
  const DECK_CARDS = 16
  const deck = Array.from({ length: DECK_CARDS }, () => makeCard(null))
  const go = new THREE.Mesh(keep(new THREE.ShapeGeometry(outline(0.1), 6)), keep(new THREE.MeshBasicMaterial({ color: '#fffaf0' })))
  go.visible = false
  scene.add(go)
  let mixFrom = 0
  let settle = 0
  const deckTall = () => Math.min(DECK_CARDS, Math.ceil(((cur?.stock ?? 108) / 108) * DECK_CARDS))
  const moveDeck = (now: number) => {
    const mixing = !dealt && !calm && cur?.phase !== 'done'
    const slide = dealt ? (settle ? ease(clamp((now - settle) / 260)) : 1) : 0
    const tall = deckTall()
    const beat = go.visible && !calm ? Math.max(0, Math.sin(now / 260)) * 0.07 : 0
    deck.forEach((g, i) => {
      g.visible = i < tall
      const half = i % 2 ? 1 : -1
      const k = mixing ? Math.max(0, Math.sin((now - mixFrom) / 165)) : 0
      g.position.set(DECK_X * slide + half * k * 0.85, 0.02 + i * 0.032 + k * (i / DECK_CARDS) * 0.4 + beat, 0)
      g.quaternion.copy(hidden(half * k * 0.24 + mess(i) * 0.05))
      g.scale.setScalar(size)
    })
    go.position.set(DECK_X, 0.01, 0)
    go.quaternion.copy(flat(0))
    go.scale.setScalar(size * (1 + beat * 0.6))
    if (settle && slide === 1) settle = 0
    return mixing || !!settle
  }
  const deckTop = (): Pose3 => ({ p: new THREE.Vector3(DECK_X, 0.05 + deckTall() * 0.032, 0), q: hidden(0), size })

  /* ── words on the lid ── */
  const words = (w: number, h: number, wide: number) => {
    const s = sheet(w, h)
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(wide, (wide * h) / w)), keep(new THREE.MeshBasicMaterial({ map: s.t, transparent: true, depthWrite: false })))
    m.quaternion.copy(flat(0))
    m.visible = false
    scene.add(m)
    return { ...s, m, w, h, said: '' }
  }
  type Words = ReturnType<typeof words>
  const font = (g: CanvasRenderingContext2D, px: number) => {
    g.font = `800 ${px}px "Bricolage Grotesque"`
    g.letterSpacing = `${-px * 0.035}px`
    g.textAlign = 'center'
  }
  /** a rounded tag with words in it */
  const tag = (t: Words, says: string, paper: string, ink: string, px: number) => {
    t.m.visible = !!says
    if (t.said === says + paper || !says) return
    t.said = says + paper
    const { g } = t
    g.clearRect(0, 0, t.w, t.h)
    font(g, px)
    const wide = Math.min(t.w - 8, g.measureText(says).width + px * 0.95)
    g.fillStyle = paper
    g.beginPath()
    g.roundRect((t.w - wide) / 2, 4, wide, t.h - 8, t.h / 2)
    g.fill()
    g.fillStyle = ink
    g.fillText(says, t.w / 2, t.h / 2 + px * 0.33, t.w - px * 0.6)
    t.t.needsUpdate = true
  }
  const deckTag = words(320, 84, 1.9)
  const colourTag = words(320, 84, 1.9)
  const nameTags = Array.from({ length: 3 }, () => words(400, 88, 2.1))
  const oweTag = words(240, 130, 1.5)
  const stamps = [0, 1].map(() => ({ ...words(640, 190, 3.5), at: 0 }))
  let stamped = ''
  let nextStamp = 0

  /* ── which way play goes: two arrows round the middle (only with three or four) ── */
  const ring = (() => {
    const { g, t } = sheet(512)
    g.translate(256, 256)
    g.strokeStyle = g.fillStyle = '#fffaf0'
    g.lineWidth = 15
    g.lineCap = 'round'
    for (let k = 0; k < 2; k++) {
      g.beginPath()
      g.arc(0, 0, 226, 0.42, 1.18)
      g.stroke()
      g.save()
      g.rotate(1.24)
      g.beginPath()
      g.moveTo(226 - 30, -10)
      g.lineTo(226 + 28, -10)
      g.lineTo(224, 40)
      g.fill()
      g.restore()
      g.rotate(Math.PI)
    }
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(5.1, 5.1)), keep(new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide })))
    m.visible = false
    scene.add(m)
    return m
  })()
  let way = 1
  let wayTo = 1
  let spin = 0
  let spunAt = 0

  /* ── where things lie ── */
  const pileSpot = (i: number, rank: number): Pose3 => ({
    p: new THREE.Vector3(PILE_X + mess(i) * 0.24, 0.02 + rank * 0.027, mess(i + 50) * 0.2),
    q: flat(mess(i + 9) * 0.5),
    size,
  })
  const seatNo = (t: Table, s: number) => Math.max(0, t.seats.indexOf(s))
  /** card `i` of the `have` someone round the table is holding up, its back to the middle */
  const held = (t: Table, s: number, i: number, have: number): Pose3 => {
    const n = t.seats.length
    const [x, z, turn] = HANDS[n]?.[Math.max(1, seatNo(t, s))] ?? HANDS[2][1]
    const a = i - (have - 1) / 2
    const gap = Math.min(n === 2 ? 0.36 : 0.23, (n === 2 ? 2.5 : 1.35) / Math.max(1, have - 1))
    const fan = Math.min(0.15, (n === 2 ? 0.95 : 0.8) / have)
    // spread within the plane they're held in, each just in front of the last
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, Math.PI + turn, 0, 'YXZ'))
    const p = new THREE.Vector3(-a * gap, -a * a * fan * gap * 0.5, -i * 0.02).applyQuaternion(q).add(new THREE.Vector3(x, 0.88, z))
    return { p, q: q.multiply(new THREE.Quaternion().setFromAxisAngle(Z, a * fan)), size: n === 2 ? 0.76 : 0.62 }
  }
  const middle = (t: Table, s: number) => held(t, s, 1, 3)
  /** card `i` of `n` owed, laid out in front of whoever has to take them */
  const lap = (t: Table, s: number, i: number, n: number): Pose3 => {
    const [x, z, wide] = LAPS[t.seats.length]?.[seatNo(t, s)] ?? LAPS[2][0]
    const small = wide < 2
    const gap = Math.min(small ? 0.2 : 0.42, (wide - 0.9) / Math.max(1, n - 1))
    return { p: new THREE.Vector3(x + (i - (n - 1) / 2) * gap, 0.03 + i * 0.024, z + mess(i) * 0.12), q: hidden(mess(i + 21) * 0.3), size: small ? 0.6 : 0.72 }
  }

  /* ── moving a card ── */
  const place = (d: Piece, at: Pose3) => {
    d.g.position.copy(at.p)
    d.g.quaternion.copy(at.q)
    d.g.scale.setScalar(at.size)
  }
  const here = (d: Piece): Pose3 => ({ p: d.g.position.clone(), q: d.g.quaternion.clone(), size: d.g.scale.x })
  const piece = (c: number | null, to: Pose3): Piece => {
    const d: Piece = { g: makeCard(c === null ? null : faceIndex(c)), to, move: null, hop: 0 }
    // held up edge-on to the sun, the backs' shadows come out as dotted lines
    if (c === null) d.g.children.forEach((m) => (m.castShadow = false))
    place(d, to)
    return d
  }
  const send = (d: Piece, to: Pose3, at: number, dur: number, o: { up?: number; noise?: Noise; from?: Pose3; gone?: boolean; done?: () => void } = {}) => {
    d.to = to
    if (calm) {
      if (o.gone) scene.remove(d.g)
      place(d, to)
      return o.done?.()
    }
    const from = o.from ?? here(d)
    d.move = { ...from, at, dur, up: o.up ?? 0, noise: o.noise ?? null, gone: !!o.gone, done: o.done }
    place(d, from)
    if (o.gone) going.push(d)
  }
  /** a card held up to the page: that spot, that size, facing you */
  const onPage = (x: number, y: number, w: number, shown: boolean): Pose3 => {
    const cam = stage.seat()
    const look = new THREE.Object3D()
    look.position.copy(cam.a)
    look.lookAt(cam.p)
    const at = (px: number) => stage.point(px, y).at(7, new THREE.Vector3())
    const p = at(x)
    const q = look.quaternion.clone()
    if (!shown) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI))
    return { p, q, size: at(x + w / 2).distanceTo(at(x - w / 2)) / W }
  }

  function step(now: number) {
    let busy = false
    if (jobs.length) {
      busy = true
      const due = jobs.filter((j) => now >= j.at)
      jobs = jobs.filter((j) => now < j.at)
      due.forEach((j) => j.run())
    }
    for (const d of new Set([...pile.values(), ...Object.values(hands).flat(), ...owed, ...going])) {
      const m = d.move
      if (m) {
        busy = true
        const k = clamp((now - m.at) / m.dur)
        if (m.noise === 'slap' || m.noise === 'slam') {
          // up and over slowly, then down all at once
          const over = ease(Math.min(1, k / 0.8))
          const y = k < 0.58 ? THREE.MathUtils.lerp(m.p.y, m.up, Math.sin((k / 0.58) * (Math.PI / 2))) : THREE.MathUtils.lerp(m.up, d.to.p.y, ((k - 0.58) / 0.42) ** 2.4)
          d.g.position.set(THREE.MathUtils.lerp(m.p.x, d.to.p.x, over), y, THREE.MathUtils.lerp(m.p.z, d.to.p.z, over))
          d.g.quaternion.slerpQuaternions(m.q, d.to.q, ease(k))
          d.g.scale.setScalar(THREE.MathUtils.lerp(m.size, d.to.size, over))
        } else {
          const e = ease(k)
          d.g.position.lerpVectors(m.p, d.to.p, e)
          d.g.position.y += Math.sin(Math.PI * k) * m.up
          d.g.quaternion.slerpQuaternions(m.q, d.to.q, e)
          d.g.scale.setScalar(THREE.MathUtils.lerp(m.size, d.to.size, e))
          if (m.noise && k > 0) {
            onNoise(m.noise)
            m.noise = null
          }
        }
        if (k < 1) continue
        d.move = null
        if (m.gone) {
          scene.remove(d.g)
          going = going.filter((x) => x !== d)
        }
        if (m.noise) land(d, m.noise === 'slam', now)
        m.done?.()
      } else if (d.hop) {
        const k = (now - d.hop) / 210
        d.g.position.y = d.to.p.y + (k > 0 && k < 1 ? Math.sin(Math.PI * k) * 0.24 : 0)
        if (k >= 1) d.hop = 0
        busy = true
      }
    }
    if (moveDeck(now)) busy = true
    for (const s of stamps) {
      if (!s.at) continue
      const k = (now - s.at) / 1250
      s.m.visible = k > 0 && k < 1
      s.m.scale.setScalar(k < 0.12 ? 1.7 - (k / 0.12) * 0.7 : 1)
      s.m.material.opacity = k < 0.12 ? k / 0.12 : clamp((1 - k) / 0.2)
      if (k >= 1) s.at = 0
      busy = true
    }
    if (ring.visible) {
      const k = spunAt ? clamp((now - spunAt) / 620) : 1
      const turn = way + (wayTo - way) * ease(k)
      if (k === 1 && spunAt) {
        way = wayTo
        spunAt = 0
      }
      spin -= turn * 0.004
      ring.quaternion.copy(flat(spin - (k < 1 ? ease(k) * Math.PI * wayTo : 0)))
      ring.scale.set(1, (Math.abs(turn) < 0.05 ? 0.05 : turn) * -1, 1)
      if (spunAt) busy = true
    }
    if (now < free) busy = true
    if (beach.step(now)) busy = true
    return busy ? true : calm ? false : 'idle'
  }
  function land(d: Piece, hard: boolean, now: number) {
    onNoise(hard ? 'slam' : 'slap')
    stage.shake(hard ? 0.2 : 0.04)
    if (!hard) return
    beach.bump(now)
    // everything else on the lid jumps, except the pile that was hit
    for (const o of [...Object.values(hands).flat(), ...owed]) if (!o.move) o.hop = now + o.g.position.distanceTo(d.g.position) * 14
  }

  const clear = () => {
    for (const d of [...pile.values(), ...Object.values(hands).flat(), ...owed, ...going]) scene.remove(d.g)
    pile.clear()
    hands = {}
    owed = []
    going = []
    jobs = []
  }
  /** what's written on the lid */
  const label = (t: Table) => {
    const on = t.phase === 'play'
    const low = (H / 2) * size + 0.42
    deckTag.m.position.set(DECK_X, 0.012, low)
    colourTag.m.position.set(PILE_X, 0.012, low)
    tag(deckTag, dealt && t.phase !== 'deal' ? t.deck : '', t.go ? '#1c1512' : '#fffaf0', t.go ? '#fffaf0' : '#1c1512', 52)
    // seen from further off with more at the table
    for (const k of [deckTag, colourTag, ...nameTags]) k.m.scale.setScalar(t.seats.length > 2 ? 1.18 : 1)
    nameTags.forEach((k, i) => {
      const at = TAGS[t.seats.length]?.[i + 1]
      const s = t.seats[i + 1]
      if (!at || s === undefined) return void (k.m.visible = false)
      k.m.position.set(at[0], 0.014, at[1])
      if (at[1] < -3) k.m.scale.setScalar(1.6)
      const mine = on && t.turn === s
      const name = t.names[i + 1]
      tag(k, `${name.length > 9 ? `${name.slice(0, 8).trimEnd()}…` : name} ${t.phase === 'deal' ? '' : t.counts[s]}`.trim(), mine ? '#1c1512' : '#fffaf0', mine ? '#fffaf0' : '#1c1512', 54)
    })
    go.visible = on && t.go && dealt
  }
  const nameColour = (t: Table) => tag(colourTag, dealt && t.phase !== 'deal' ? (t.colour === null ? 'Any colour' : ['Red', 'Yellow', 'Green', 'Blue'][t.colour]) : '', '#fffaf0', '#1c1512', 52)
  const oweSays = (t: Table) => {
    tag(oweTag, t.owe ? `+${t.owe}` : '', '#1c1512', '#ffd23f', 88)
    if (!t.owe || t.turn === null) return
    const [x, z, wide] = LAPS[t.seats.length]?.[seatNo(t, t.turn)] ?? LAPS[2][0]
    // on top of the cards, at their corner
    oweTag.m.position.set(x + (wide < 2 ? 0 : Math.min(wide / 2 - 0.2, 0.3 + t.owe * 0.13)), 0.5, z + (wide < 2 ? 0.55 : 0.5))
    oweTag.m.renderOrder = 3
  }

  /** seven each, round the table, then one turned up */
  function deal(t: Table, start: number) {
    const n = t.seats.length
    settle = start
    let at = start + 260
    for (let i = 0; i < 7; i++)
      t.seats.forEach((s, k) => {
        const mine = k === 0
        const d = piece(null, deckTop())
        send(d, mine ? onPage(handSpot.x + (i - 3) * 22, handSpot.y, 60, false) : held(t, s, i, 7), at, 300, { up: 0.6, from: deckTop(), gone: mine, noise: i * n + k > 0 && k ? undefined : 'deal' })
        if (!mine) (hands[s] ??= []).push(d)
        at += DEAL_MS
      })
    free = at + 200
  }

  const spare = piece(0, deckTop())
  await stage.warm()
  scene.remove(spare.g)

  return {
    from(x, y, w) {
      origin = { x, y, w }
    },
    hand(x, y) {
      handSpot = { x, y }
    },
    deckAt(x, y) {
      if (!cur || !dealt) return false
      const at = stage.point(x, y).intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.25), new THREE.Vector3())
      return !!at && Math.abs(at.x - DECK_X) < (W / 2) * size + 0.15 && at.z > (-H / 2) * size - 0.25 && at.z < (H / 2) * size + 0.95
    },
    set(t) {
      const now = performance.now()
      const n = t.seats.length
      const fresh = cur?.key !== t.key
      const before = fresh ? null : cur
      if (cur?.seats.length !== n) {
        size = SIZE[n] ?? 1
        stage.frame(reach(n), 0, 0)
      }
      if (fresh) {
        clear()
        dealt = false
        free = 0
        mixFrom = now
        stamped = t.stamp?.id ?? ''
        beach.colour(4, now, !cur)
        way = wayTo = t.dir
      }
      cur = t
      let live = !calm && !!before
      if (!dealt && t.phase !== 'deal') {
        dealt = true
        live = false
        const opening = t.pile.length === 1 && t.pile[0].i === 0 && t.phase === 'play' && t.counts.reduce((a, s) => a + s, 0) === 7 * n
        if (!calm && opening) {
          deal(t, now)
          live = true
        }
      }
      const opened = !before || before.phase === 'deal'

      /* everyone else's hand */
      const cap = HELD[n] ?? 7
      const turned = !!before && before.seats.join() !== t.seats.join()
      const others = t.phase === 'deal' ? [] : t.seats.slice(1)
      const had = (s: number) => (opened ? t.counts[s] : (before!.counts[s] ?? 0)) ?? 0
      if (turned) {
        // the phone went to someone else: the table is seen from their side
        for (const d of Object.values(hands).flat()) scene.remove(d.g)
        hands = {}
      }
      for (const s of Object.keys(hands).map(Number)) {
        if (others.includes(s)) continue
        hands[s].forEach((d) => scene.remove(d.g))
        delete hands[s]
      }
      for (const s of others) {
        const own = (hands[s] ??= [])
        const start = Math.min(cap, had(s))
        while (own.length < start) own.push(piece(null, held(t, s, own.length, start)))
      }

      /* cards onto the pile */
      const first = t.pile[0]?.i ?? 0
      for (const [i, d] of pile)
        if (i < first || !t.pile.some((p) => p.i === i)) {
          scene.remove(d.g)
          pile.delete(i)
        }
      // the painted shades add up: only the top few cards keep theirs
      t.pile.forEach(({ i }, rank) => {
        const under = pile.get(i)?.g.children[2]
        if (under) under.visible = rank > t.pile.length - 4
      })
      t.pile.forEach(({ i, c, s }, rank) => {
        const to = pileSpot(i, rank)
        const had = pile.get(i)
        if (had) {
          had.to = to
          if (!had.move) place(had, to)
          return
        }
        const d = piece(c, to)
        pile.set(i, d)
        // back after losing the connection: only the latest few are played out, the rest are just there
        if (!live || rank < t.pile.length - 3) return
        const at = Math.max(now, free)
        if (i === 0) {
          // turned up from the deck
          send(d, to, at, 420, { up: 1.1, from: deckTop(), noise: 'deal' })
          free = at + 420
          return
        }
        const hard = kindOf(c) === 'wild4' || t.phase === 'done'
        const from = origin || s === null || s === t.seats[0] ? onPage(origin?.x ?? handSpot.x, origin?.y ?? handSpot.y, origin?.w ?? 70, true) : middle(t, s)
        const dur = hard ? 600 : kindOf(c) === 'draw2' ? 480 : FLY_MS
        send(d, to, at, dur, { up: Math.max(from.p.y, hard ? 3.4 : 2), from, noise: hard ? 'slam' : 'slap' })
        free = at + dur
        origin = null
      })
      later(live ? free - 10 : 0, () => {
        if (cur?.key !== t.key) return
        if (t.phase !== 'deal') beach.colour(t.colour ?? 4, performance.now(), !live)
        nameColour(t)
      })

      /* what's owed goes in front of whoever has to take it, or into their hand */
      const taker = before?.owe && !t.owe ? before.turn : null
      const bring: Piece[] = taker !== null ? owed : []
      if (t.owe && t.turn !== null) {
        const start = live ? free : now
        const at = t.turn
        owed.forEach((d, i) => send(d, lap(t, at, i, t.owe), start + i * 14, 300, { up: 0.5 }))
        for (let i = owed.length; i < t.owe; i++) {
          const d = piece(null, lap(t, at, i, t.owe))
          if (live) send(d, d.to, start + i * 34, 320, { up: 0.8, from: deckTop(), noise: i % 2 ? undefined : 'deal' })
          owed.push(d)
        }
        if (live) free = start + 340
      } else owed = []
      later(live ? free : 0, () => cur?.key === t.key && oweSays(cur))

      /* cards drawn, and hands closing up round the ones that left */
      for (const s of t.phase === 'deal' ? [] : t.seats) {
        const have = t.counts[s] ?? 0
        const more = opened || !live ? 0 : have - had(s)
        const mine = s === t.seats[0]
        const own = hands[s] ?? []
        const shown = Math.min(cap, have)
        const start = Math.max(now, free)
        for (let i = 0; i < more; i++) {
          const got = s === taker ? bring.shift() : undefined
          const at = start + i * 80
          const from = got ? here(got) : deckTop()
          const d = got ?? piece(null, from)
          const noise = 'deal' as const
          if (mine) send(d, onPage(handSpot.x, handSpot.y, 60, false), at, 340, { up: 0.5, from, gone: true, noise })
          else if (own.length < shown) {
            own.push(d)
            send(d, held(t, s, own.length - 1, shown), at, 360, { up: 0.7, from, noise })
          } else send(d, middle(t, s), at, 360, { up: 0.7, from, gone: true, noise })
        }
        if (more > 0) free = start + (more - 1) * 80 + 200
        if (mine) continue
        while (own.length > shown) scene.remove(own.splice(Math.floor(own.length / 2), 1)[0].g)
        while (own.length < shown) own.push(piece(null, held(t, s, own.length, shown)))
        own.forEach((d, i) => {
          const to = held(t, s, i, shown)
          if (d.move) d.to = to
          else if (d.to.p.distanceTo(to.p) > 0.01) send(d, to, now, 220)
        })
      }
      bring.forEach((d) => scene.remove(d.g))

      /* which way round, and a word for whoever it happened to */
      ring.visible = n > 2 && t.phase !== 'deal'
      ring.position.set((DECK_X + PILE_X) / 2, 0.008, 0)
      if (t.dir !== wayTo) {
        wayTo = t.dir
        way = -t.dir
        spunAt = calm ? 0 : Math.max(now, free - 120)
      }
      if (t.stamp && t.stamp.id !== stamped) {
        const { s, says } = t.stamp
        const at = Math.max(now, free) + 40
        const w = stamps[(nextStamp = 1 - nextStamp)]
        tag(w, says, '#1c1512', '#ffd23f', 124)
        w.m.visible = false
        const [x, z, wide] = LAPS[n]?.[seatNo(t, s)] ?? LAPS[2][0]
        w.m.position.set(wide < 2 ? Math.sign(x) * 2.1 : x, 0.9, z)
        w.m.quaternion.copy(new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.05, 0, -0.09)))
        w.m.renderOrder = 5
        w.at = calm ? 0 : at
      }
      stamped = t.stamp?.id ?? stamped
      later(live && opened ? free : 0, () => cur && label(cur))
      if (!(live && opened)) label(t)
      origin = null
      wake()
    },
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
