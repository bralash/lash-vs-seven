import * as THREE from 'three'
import { createStage } from '../../../match/board3d/stage'
import { CARDS } from '../deal'
import { isRed, rankLabel, suitOf } from '../engine'
import { buildNight } from './night'

/*
 * Spar on a real table: a card leaves your hand, goes up, and is slapped down on your own slanted pile. It only
 * draws and animates; the page owns the rules and your hand of cards (SparTable.tsx, SparMatch.tsx).
 */

export type Noise = 'slap' | 'slam' | 'deal'
export interface Table {
  /** which deal this is: a new one gathers the cards up and deals again */
  key: string
  phase: 'deal' | 'play' | 'done'
  /** who's playing, starting with whoever sits on this side and going round, and what's chalked by their pile */
  seats: number[]
  names: string[]
  /** every card laid down this round, in order */
  plays: { s: number; c: number }[]
  /** cards still held up across the table, by seat (none for whoever's hand is on the page) */
  left: number[]
  /** the card winning the trick on the table */
  best: number | null
  /** only the card that decides the round is still to come */
  tense: boolean
  /** Gba: the card that caught someone's drop, slapped on top of it */
  caught: { by: number; s: number; c: number } | null
  /** No 10: the five low cards someone is showing, before they're swapped for new ones */
  low: { s: number; cards: number[] } | null
  /** the match is over: the power comes back */
  power: boolean
  /** how many cards the pack had before this deal: fewer than all of them, and it carries on without a shuffle */
  pack: number
}
export interface SparScene {
  set(t: Table): void
  /** where on the page the next cards leave from, and how wide they are there */
  from(x: number, y: number, w: number): void
  /** whose pile is at this spot on the page */
  pileAt(x: number, y: number): number | null
  stats(): { drawn: number; level: number; ms: number }
  dispose(): void
}

const W = 1.5
const H = 2.1
const SHAPES = [
  'M0-9C1.600-5.800 8.200-3 8.200 1.500C8.200 4.200 6.200 5.700 4.200 5.700C2.800 5.700 1.600 5 1 3.900C1.200 6.300 2 8 3.500 9H-3.500C-2 8-1.200 6.300-1 3.900C-1.600 5-2.800 5.700-4.200 5.700C-6.200 5.700-8.200 4.200-8.200 1.500C-8.200-3-1.600-5.800 0-9Z',
  'M0 8.600C-1.600 5.300-8.300 2.200-8.300-3C-8.300-5.900-6.200-7.700-4-7.700C-2.200-7.700-.8-6.700 0-4.900C.8-6.700 2.200-7.700 4-7.700C6.200-7.700 8.300-5.900 8.300-3C8.300 2.200 1.600 5.300 0 8.600Z',
  'M0-9.200Q2.700-3.700 6.900 0Q2.700 3.700 0 9.200Q-2.700 3.700-6.900 0Q-2.700-3.700 0-9.200Z',
  'M-3.9 -4.9A3.9 3.9 0 1 1 3.9 -4.9A3.9 3.9 0 1 1 -3.9 -4.9ZM-8.4 1.6A3.9 3.9 0 1 1 -0.6000000000000001 1.6A3.9 3.9 0 1 1 -8.4 1.6ZM0.6000000000000001 1.6A3.9 3.9 0 1 1 8.4 1.6A3.9 3.9 0 1 1 0.6000000000000001 1.6ZM0-4L3.500 2.200L1 3.200C1.200 6 2 8 3.500 9H-3.500C-2 8-1.200 6-1 3.200L-3.500 2.200Z',
]
/**
 * Where each pile starts, by how many play: x, z, and how far apart its cards lie, across and down the table.
 * With three or four, people sit round it: this side, the left, (the far side,) the right. A pile at the side
 * runs down the table, so every card's corner still shows, the right way up.
 */
const SPOTS: Record<number, [number, number, number, number][]> = {
  2: [[-0.98, 1.36, 0.52, 0], [-0.98, -1.42, 0.52, 0]],
  3: [[-0.68, 2.2, 0.34, 0], [-2.1, -1.35, 0, 0.47], [2.1, -1.35, 0, 0.47]],
  4: [[-0.68, 2.2, 0.34, 0], [-2.1, -1.05, 0, 0.47], [-0.68, -1.95, 0.34, 0], [2.1, -1.05, 0, 0.47]],
}
const SIZE: Record<number, number> = { 2: 1, 3: 0.86, 4: 0.82 }
/** the others' hands: x, z and which way they're turned */
const HANDS: Record<number, [number, number, number][]> = {
  2: [[0, 0, 0], [0, -4.1, 0]],
  3: [[0, 0, 0], [-3.15, -0.6, 1.15], [3.15, -0.6, -1.15]],
  4: [[0, 0, 0], [-3.15, -0.4, 1.15], [0, -4, 0], [3.15, -0.4, -1.15]],
}
/** the pack in the middle, and where it waits once everyone has their five */
const PACK = new THREE.Vector3(0, 0, -0.1)
const ASIDE = new THREE.Vector3(-5.3, 0, 1.6)
/** where used cards go while the pack lasts */
const USED = new THREE.Vector3(5.8, 0, 1.2)
const TABLETOP = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.06)
/** one card dealt to the next, ms */
const DEAL_MS = 58
const ease = (k: number) => k * k * (3 - 2 * k)
const clamp = (k: number) => Math.min(1, Math.max(0, k))

interface Pose3 {
  p: THREE.Vector3
  q: THREE.Quaternion
  size: number
}
interface Piece {
  g: THREE.Group
  c: number | null
  s: number
  to: Pose3
  move: (Pose3 & { at: number; dur: number; up: number; slap: Noise | null; gone?: boolean }) | null
  /** knocked by a card landing near it */
  hop: number
}

export async function createSparScene(host: HTMLElement, onFail: () => void, onNoise: (n: Noise) => void, onSettled: () => void): Promise<SparScene> {
  await document.fonts.load('800 60px "Bricolage Grotesque"').catch(() => {})
  /** what has to fit: the piles, and the other side's hand at the far edge */
  const reach = (n: number) =>
    [-1, 1].flatMap((s) =>
      n === 2
        ? [new THREE.Vector3(s * 2.2, 0, 2.6), new THREE.Vector3(s * 2.2, 0.2, -1.5), new THREE.Vector3(s * 1.2, 1.4, -4.2)]
        : [new THREE.Vector3(s * 1.4, 0, 3.5), new THREE.Vector3(s * 2.75, 0, 1.9), new THREE.Vector3(s * 3.7, 1.3, -0.4), new THREE.Vector3(s, 1.3, n === 4 ? -4 : -2.4)],
    )
  const stage = await createStage(host, onFail, { background: '#1c2752', fog: [26, 60], exposure: 0.98, environment: 0.22, from: [0, 0.98, 1], fromWide: [0, 0.74, 1], corners: reach(2) }, step)
  const { calm, scene, keep, sheet, wake } = stage
  const night = buildNight(stage)

  /* ── the pack: every face on one sheet ── */
  const COLS = 8
  const ROWS = Math.ceil((CARDS.length + 1) / COLS)
  const cw = 256
  const ch = 358
  /** drawn larger than that, so a card near you stays sharp on a phone's fine screen */
  const FINE = 1.5
  const faces = sheet(COLS * cw * FINE, ROWS * ch * FINE)
  faces.g.scale(FINE, FINE)
  const draw = (g: CanvasRenderingContext2D, shape: string, x: number, y: number, size: number) => {
    g.save()
    g.translate(x, y)
    g.scale(size, size)
    g.fill(new Path2D(shape))
    g.restore()
  }
  CARDS.forEach((c, i) => {
    const g = faces.g
    const x = (i % COLS) * cw
    const y = Math.floor(i / COLS) * ch
    g.fillStyle = '#fffaf0'
    g.fillRect(x, y, cw, ch)
    // folded down the middle, like the rest of our paper
    g.fillStyle = '#f3e9d6'
    g.beginPath()
    g.moveTo(x + cw, y)
    g.lineTo(x + cw, y + ch)
    g.lineTo(x, y + ch)
    g.fill()
    g.fillStyle = isRed(c) ? '#cf1f1a' : '#17110f'
    g.font = '800 96px "Bricolage Grotesque"'
    g.textAlign = 'center'
    g.letterSpacing = '-7px'
    g.fillText(rankLabel(c), x + 62, y + 96)
    draw(g, SHAPES[suitOf(c)], x + 60, y + 146, 3.9)
    draw(g, SHAPES[suitOf(c)], x + 164, y + 250, 9)
    // a line round the edge, so one card on another doesn't run into it
    g.strokeStyle = '#a98d68'
    g.lineWidth = 5
    g.beginPath()
    g.roundRect(x + 2.5, y + 2.5, cw - 5, ch - 5, 20)
    g.stroke()
  })
  {
    // the back: kente blocks
    const i = CARDS.length
    const x = (i % COLS) * cw
    const y = Math.floor(i / COLS) * ch
    const g = faces.g
    g.fillStyle = '#fffaf0'
    g.fillRect(x, y, cw, ch)
    g.save()
    g.beginPath()
    g.rect(x + 18, y + 18, cw - 36, ch - 36)
    g.clip()
    g.fillStyle = '#c8371f'
    g.fillRect(x, y, cw, ch)
    for (let r = 0; r < 8; r++)
      for (let k = 0; k < 5; k++) {
        const bx = x + 18 + k * 44
        const by = y + 18 + r * 40.3
        if ((r + k) % 2) {
          g.fillStyle = '#ffc531'
          g.fillRect(bx, by, 44, 13)
          g.fillStyle = '#1c1512'
          g.fillRect(bx, by + 13, 44, 13)
          g.fillStyle = '#1f7a4c'
          g.fillRect(bx, by + 26, 44, 14.3)
        }
      }
    g.restore()
  }
  const outline = (grow = 0) => {
    const w = W / 2 + grow
    const h = H / 2 + grow
    const r = 0.13 + grow
    const s = new THREE.Shape()
    s.moveTo(-w + r, -h)
    s.lineTo(w - r, -h)
    s.absarc(w - r, -h + r, r, -Math.PI / 2, 0)
    s.lineTo(w, h - r)
    s.absarc(w - r, h - r, r, 0, Math.PI / 2)
    s.lineTo(-w + r, h)
    s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI)
    s.lineTo(-w, -h + r)
    s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5)
    return s
  }
  const face = (i: number) => {
    const geo = keep(new THREE.ShapeGeometry(outline(), 6))
    const p = geo.attributes.position
    const uv = geo.attributes.uv
    for (let k = 0; k < p.count; k++) uv.setXY(k, ((i % COLS) + p.getX(k) / W + 0.5) / COLS, 1 - (Math.floor(i / COLS) + 0.5 - p.getY(k) / H) / ROWS)
    return geo
  }
  const paper = keep(new THREE.MeshStandardMaterial({ map: faces.t, roughness: 0.62, side: THREE.FrontSide }))
  const backGeo = face(CARDS.length).rotateY(Math.PI)
  /**
   * The shade a card throws on the one under it. Cards in a pile lie too close together for the lantern's own
   * shadows to show, and slow phones go without those, so it's painted: dark at the card's edge, gone a little way out.
   */
  const SHADE = 0.24
  const shadeGeo = keep(new THREE.PlaneGeometry(W + SHADE * 2, H + SHADE * 2))
  const shade = (() => {
    const px = 128
    const { g, t } = sheet((W + SHADE * 2) * px, (H + SHADE * 2) * px)
    const at = SHADE * px
    g.fillStyle = '#1d0f08'
    const steps = 14
    for (let i = 0; i < steps; i++) {
      const out = at * (1 - i / steps) * 0.94
      g.globalAlpha = 0.012 + 0.09 * (i / steps) ** 1.6
      g.beginPath()
      g.roundRect(at - out, at - out, W * px + out * 2, H * px + out * 2, 0.13 * px + out)
      g.fill()
    }
    return keep(new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }))
  })()
  /** a card lying in its own flat plane, face towards +z */
  const makeCard = (c: number | null) => {
    const g = new THREE.Group()
    const f = new THREE.Mesh(c === null ? backGeo : face(CARDS.indexOf(c)), paper)
    const b = new THREE.Mesh(backGeo, paper)
    f.position.z = 0.008
    b.position.z = -0.008
    f.castShadow = b.castShadow = true
    f.receiveShadow = true
    if (c !== null) {
      const under = new THREE.Mesh(shadeGeo, shade)
      under.position.z = -0.012
      g.add(f, under)
    }
    g.add(b)
    scene.add(g)
    return g
  }
  const gold = new THREE.Mesh(keep(new THREE.ShapeGeometry(outline(0.075), 6)), keep(new THREE.MeshBasicMaterial({ color: '#ffc531' })))
  gold.visible = false
  gold.position.z = -0.004

  const LIE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)
  const Z = new THREE.Vector3(0, 0, 1)
  const turned = (x: number, y: number, z: number, tilt = 0) => {
    const o = new THREE.Object3D()
    o.rotation.set(x, y, 0)
    o.rotateZ(z)
    o.rotateX(tilt)
    return o.quaternion.clone()
  }
  /** lying face down */
  const HIDDEN = turned(Math.PI / 2, 0, Math.PI)

  let down: Piece[] = []
  let backs: Piece[] = []
  /** on their way off the table */
  let going: Piece[] = []
  let caught: Piece | null = null
  /** a No 10 hand laid out to be seen */
  let low: Piece[] = []
  let cur: Table | null = null
  let origin: { x: number; y: number; w: number } | null = null
  /** nothing new starts before this: the deal, and the card before, come first */
  let free = 0
  let dealt = false
  let owed = false

  /* ── the pack ── */
  const pack = Array.from({ length: 12 }, () => makeCard(null))
  pack.forEach((g) => (g.visible = false))
  let packFrom = 0
  let packAway = 0
  /** still the pack from the round before: it comes back in from the side, unshuffled */
  let same = false
  const movePack = (now: number) => {
    if (!packFrom) return false
    const away = packAway ? ease(clamp((now - packAway) / 420)) : same ? 1 - ease(clamp((now - packFrom) / 420)) : 0
    // it gets thinner as the cards go out
    const n = (cur?.seats.length ?? 2) * 5
    const out = !dealt ? 0 : packAway ? n * clamp((now - (packAway - n * DEAL_MS)) / (n * DEAL_MS)) : n
    const thick = Math.max(1, Math.ceil((((cur?.pack ?? CARDS.length) - out) / CARDS.length) * pack.length))
    const mixing = !same && (!dealt || now < packAway - 5 * DEAL_MS)
    pack.forEach((g, i) => {
      g.visible = i < thick && (same || now >= packFrom)
      const half = i % 2 ? 1 : -1
      const k = mixing && !dealt ? Math.max(0, Math.sin((now - packFrom) / 170)) : 0
      g.position.lerpVectors(PACK, ASIDE, away)
      g.position.x += half * k * 0.72
      g.position.y += 0.03 + i * 0.03 + k * (i / 12) * 0.35
      g.quaternion.copy(HIDDEN)
      g.rotateZ(half * k * 0.22 + ((i * 37) % 7) * 0.006 + away * 0.4)
      g.scale.setScalar(0.92)
    })
    return !dealt || away < 1
  }

  /* ── names, chalked on the table by each pile ── */
  const chalk = Array.from({ length: 4 }, () => {
    const { g, t } = sheet(640, 96)
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(3.6, 0.54).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })))
    m.visible = false
    scene.add(m)
    return { g, t, m, said: '' }
  })
  const write = (t: Table) =>
    chalk.forEach((k, i) => {
      const said = t.names[i] ?? ''
      k.m.visible = !!said && i < t.seats.length
      if (!k.m.visible) return
      const n = t.seats.length
      const [x, z, , down] = SPOTS[n][i]
      // round the table, a name goes between someone's hand and their pile; on this side it's below it
      const above = n > 2 && i > 0
      k.m.position.set(down ? x : above ? 0 : x + 1.8 - 0.72 * SIZE[n], 0.012, above ? z - (H / 2) * SIZE[n] - 0.3 : z + (H / 2) * SIZE[n] + 0.3)
      if (said + n === k.said) return
      k.said = said + n
      k.g.clearRect(0, 0, 640, 96)
      k.g.font = '700 62px "Bricolage Grotesque"'
      k.g.letterSpacing = '-2px'
      k.g.fillStyle = '#fff0d6'
      // at the side there's only the width of a card, so a long name is written smaller there first
      const room = down ? 262 : 560
      if (down) k.g.font = `700 ${Math.round(Math.max(44, Math.min(62, (62 * room) / k.g.measureText(said).width)))}px "Bricolage Grotesque"`
      let short = said
      while (k.g.measureText(short).width > room && short.length > 3) short = short.slice(0, -2).trimEnd() + '…'
      k.g.textAlign = above ? 'center' : 'left'
      k.g.fillText(short, above ? 320 : 6, 68)
      k.t.needsUpdate = true
    })

  const spot = (t: Table, s: number, i: number): Pose3 => {
    const n = t.seats.length
    const [x, z, gap, down] = SPOTS[n][Math.max(0, t.seats.indexOf(s))]
    const lean = down ? (0.1 - i * 0.05) * -Math.sign(x) : 0.24 - i * 0.1
    return {
      p: new THREE.Vector3(x + i * gap, 0.02 + i * 0.026, z + i * down + (down ? 0 : Math.abs(i - 2.6) * 0.035)),
      q: LIE.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z, lean)),
      size: SIZE[n],
    }
  }
  /** card `i` of the `have` someone else round the table is holding up, its back to the middle */
  const held = (t: Table, s: number, i: number, have: number): Pose3 => {
    const n = t.seats.length
    const [x, z, turn] = HANDS[n][Math.max(1, t.seats.indexOf(s))]
    const a = i - (have - 1) / 2
    const step = n === 2 ? 0.36 : 0.21
    const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, Math.PI + turn, a * 0.17, 'YXZ'))
    return { p: new THREE.Vector3(x + a * step * cos + i * 0.014 * sin, 0.86 - Math.abs(a) * 0.05, z - a * step * sin + i * 0.014 * cos), q, size: n === 2 ? 0.72 : 0.62 }
  }
  const place = (d: Piece, at: Pose3) => {
    d.g.position.copy(at.p)
    d.g.quaternion.copy(at.q)
    d.g.scale.setScalar(at.size)
  }
  const here = (d: Piece): Pose3 => ({ p: d.g.position.clone(), q: d.g.quaternion.clone(), size: d.g.scale.x })
  const send = (d: Piece, to: Pose3, at: number, dur: number, up = 0, slap: Noise | null = null, from: Pose3 = here(d), gone = false) => {
    d.to = to
    d.move = { ...from, at, dur, up, slap, gone }
    place(d, from)
  }
  /** a card held up to the page: that spot, that size, facing you */
  const inHand = (o: { x: number; y: number; w: number } | null): Pose3 => {
    const cam = stage.seat()
    const look = new THREE.Object3D()
    look.position.copy(cam.a)
    look.lookAt(cam.p)
    const x = o?.x ?? innerWidth / 2
    const y = o?.y ?? innerHeight * 0.86
    const w = o?.w ?? 80
    const D = 7
    const at = (px: number) => stage.point(px, y).at(D, new THREE.Vector3())
    return { p: at(x), q: look.quaternion.clone(), size: at(x + w / 2).distanceTo(at(x - w / 2)) / W }
  }

  function step(now: number) {
    let busy = false
    for (const d of [...down, ...backs, ...going, ...low, ...(caught ? [caught] : [])]) {
      const m = d.move
      if (m) {
        busy = true
        const k = clamp((now - m.at) / m.dur)
        if (m.slap && m.slap !== 'deal') {
          // up and over slowly, then down all at once
          const lift = 0.58
          const over = ease(Math.min(1, k / 0.8))
          const y = k < lift ? THREE.MathUtils.lerp(m.p.y, m.up, Math.sin((k / lift) * (Math.PI / 2))) : THREE.MathUtils.lerp(m.up, d.to.p.y, ((k - lift) / (1 - lift)) ** 2.4)
          d.g.position.set(THREE.MathUtils.lerp(m.p.x, d.to.p.x, over), y, THREE.MathUtils.lerp(m.p.z, d.to.p.z, over))
          d.g.quaternion.slerpQuaternions(m.q, d.to.q, ease(k))
          d.g.scale.setScalar(THREE.MathUtils.lerp(m.size, d.to.size, over))
        } else {
          const e = ease(k)
          d.g.position.lerpVectors(m.p, d.to.p, e)
          d.g.position.y += Math.sin(Math.PI * k) * m.up
          d.g.quaternion.slerpQuaternions(m.q, d.to.q, e)
          d.g.scale.setScalar(THREE.MathUtils.lerp(m.size, d.to.size, e))
          if (m.slap && k > 0) {
            onNoise(m.slap)
            m.slap = null
          }
        }
        if (k < 1) continue
        d.move = null
        if (m.gone) scene.remove(d.g)
        if (m.slap) land(d, m.slap === 'slam', now)
      } else if (d.hop) {
        const k = (now - d.hop) / 190
        d.g.position.y = d.to.p.y + (k > 0 && k < 1 ? Math.sin(Math.PI * k) * 0.13 : 0)
        if (k >= 1) d.hop = 0
        busy = true
      }
    }
    going = going.filter((d) => d.move)
    if (movePack(now)) busy = true
    else if (now < free) busy = true
    if (owed && !down.some((d) => d.move) && !caught?.move && now >= free) {
      owed = false
      onSettled()
    }
    night.step(now)
    return busy ? true : calm ? false : 'idle'
  }
  function land(d: Piece, hard: boolean, now: number) {
    stage.shake(hard ? 0.2 : 0.055)
    night.bump(hard ? 1 : 0.4)
    // the other piles jump, each as one: a card jumping under another comes up through it, so the pile
    // just hit stays put, and so does one with a card on its way down to it
    const pileOf = (o: Piece) => (o === caught ? cur?.caught?.s : o.s)
    const still = new Set([d, ...down.filter((o) => o.move), ...(caught?.move ? [caught] : [])].map(pileOf))
    const starts = new Map<number, number>()
    for (const o of down) {
      if (still.has(o.s)) continue
      if (!starts.has(o.s)) starts.set(o.s, now + o.g.position.distanceTo(d.g.position) * 16)
      o.hop = starts.get(o.s)!
    }
    onNoise(hard ? 'slam' : 'slap')
    glow()
  }
  /** a gold edge on whichever card is taking the trick, once it's down */
  function glow() {
    const d = caught ?? (cur?.best == null ? null : down.find((x) => x.c === cur!.best))
    gold.visible = !!d && !d.move
    if (d) d.g.add(gold)
  }

  /** everyone's five go out one at a time, round the table */
  function deal(t: Table, start: number) {
    const n = t.seats.length
    for (let i = 0; i < 5; i++)
      t.seats.forEach((s, k) => {
        const at = start + (i * n + k) * DEAL_MS
        const top: Pose3 = { p: PACK.clone().setY(0.42), q: HIDDEN.clone(), size: 0.92 }
        const mine = !t.left[s]
        const g = makeCard(null)
        const d: Piece = { g, c: null, s, to: top, move: null, hop: 0 }
        // yours come to this side of the table, and into your hand on the page
        const to = mine ? { p: new THREE.Vector3((i - 2) * 0.5, 0.7, 5.2), q: HIDDEN.clone(), size: 0.92 } : held(t, s, i, 5)
        send(d, to, at, 300, 0.7, k ? null : 'deal', top, mine)
        ;(mine ? going : backs).push(d)
      })
    packAway = start + 5 * n * DEAL_MS + 120
    free = packAway + 160
  }

  scene.add(gold)
  backs.push({ g: makeCard(CARDS[0]), c: null, s: 0, to: { p: new THREE.Vector3(), q: LIE, size: 1 }, move: null, hop: 0 })
  await stage.warm()
  scene.remove(gold, backs.pop()!.g)

  return {
    from(x, y, w) {
      origin = { x, y, w }
    },
    set(t) {
      const now = performance.now()
      const before = cur
      cur = t
      if (before?.seats.length !== t.seats.length) stage.frame(reach(t.seats.length), 0, 0)
      if (before?.key !== t.key) {
        // the last round's cards go back in the pack, or off the table while the pack lasts
        same = !calm && !!before && t.pack < CARDS.length
        gold.removeFromParent()
        gold.visible = false
        const old = [...down, ...backs, ...low, ...(caught ? [caught] : [])]
        old.forEach((d, i) => (calm ? scene.remove(d.g) : send(d, { p: (same ? USED : PACK).clone().setY(0.05 + i * 0.01), q: HIDDEN.clone(), size: 0.92 }, now + i * 12, 300, 0.5, null, here(d), true)))
        if (!calm) going.push(...old)
        down = []
        backs = []
        low = []
        caught = null
        dealt = false
        packAway = 0
        packFrom = calm ? 0 : now + (old.length ? 380 : 0)
        free = 0
      }
      if (!dealt && t.phase !== 'deal') {
        dealt = true
        if (!calm && !t.plays.length) deal(t, Math.max(now, packFrom + (same ? 480 : before ? 380 : 120)))
        else if (!calm) packAway = now - 1000
      }

      // a No 10 hand has been seen: off the table it goes, and five new ones come from the pack
      const fromPack: Pose3 = { p: ASIDE.clone().setY(0.42), q: HIDDEN.clone(), size: 0.92 }
      const DRAW = 420
      let drew: number | null = null
      if (low.length && (!t.low || t.low.s !== low[0].s)) {
        const s = low[0].s
        low.forEach((d, i) => (calm ? scene.remove(d.g) : send(d, { p: USED.clone().setY(0.05 + i * 0.01), q: HIDDEN.clone(), size: 0.92 }, now + i * 30, 340, 0.6, null, here(d), true)))
        if (!calm) {
          going.push(...low)
          drew = s
          free = Math.max(free, now + DRAW + 5 * 90 + 300)
          if (!t.left[s])
            for (let i = 0; i < 5; i++) {
              const d: Piece = { g: makeCard(null), c: null, s, to: fromPack, move: null, hop: 0 }
              send(d, { p: new THREE.Vector3((i - 2) * 0.5, 0.7, 5.2), q: HIDDEN.clone(), size: 0.92 }, now + DRAW + i * 90, 340, 0.7, 'deal', fromPack, true)
              going.push(d)
            }
        }
        low = []
      }

      // what the others still hold
      for (const s of t.seats) {
        const own = backs.filter((b) => b.s === s)
        const have = t.phase === 'deal' ? 0 : (t.left[s] ?? 0)
        while (own.length > have) scene.remove(own.splice(Math.floor(own.length / 2), 1)[0].g)
        while (own.length < have) own.push({ g: makeCard(null), c: null, s, to: held(t, s, 0, 1), move: null, hop: 0 })
        own.forEach((b, i) => {
          const to = held(t, s, i, have)
          if (s === drew) return send(b, to, now + DRAW + i * 90, 340, 0.7, 'deal', fromPack)
          if (b.move && b.to.p.distanceTo(to.p) < 0.01) return
          if (calm || !b.g.position.lengthSq()) {
            b.to = to
            b.move = null
            place(b, to)
          } else if (b.move) b.to = to
          else send(b, to, now, 200)
        })
        backs = [...backs.filter((b) => b.s !== s), ...own]
      }

      const fresh: Piece[] = []
      const count: Record<number, number> = {}
      for (const { s, c } of t.plays) {
        const i = (count[s] = (count[s] ?? -1) + 1)
        const to = spot(t, s, i)
        const d = down.find((x) => x.c === c)
        if (d) {
          // the table was turned round, or someone left it
          if (!d.move && d.to.p.distanceTo(to.p) > 0.01) send(d, to, now, 300, 0.3)
          continue
        }
        const n: Piece = { g: makeCard(c), c, s, to, move: null, hop: 0 }
        down.push(n)
        fresh.push(n)
        place(n, to)
      }
      // a page opened in the middle of a round finds the cards already down
      const live = !calm && before?.key === t.key
      const leaves = (s: number) => (origin || !t.left.length || s === t.seats[0] ? inHand(origin) : { ...held(t, s, 1, 3) })
      if (t.low && !low.length) {
        const { s, cards } = t.low
        low = cards.map((c, i) => {
          const d: Piece = { g: makeCard(c), c, s, to: spot(t, s, i), move: null, hop: 0 }
          place(d, d.to)
          if (live) {
            const from = leaves(s)
            send(d, d.to, Math.max(now, free) + i * 110, 380, Math.max(from.p.y, 1.8), 'slap', from)
          }
          return d
        })
        if (live) free = Math.max(now, free) + 4 * 110 + 380
      }
      if (live)
        fresh.forEach((d, i) => {
          const hard = t.phase === 'done' && !t.caught && i === fresh.length - 1
          const at = Math.max(now, free)
          const from = leaves(d.s)
          send(d, d.to, at, hard ? 640 : 430, Math.max(from.p.y, hard ? 3.4 : 2.1), hard ? 'slam' : 'slap', from)
          free = at + (i < fresh.length - 1 ? 120 : 260)
        })
      origin = null

      if (t.caught && caught?.c !== t.caught.c) {
        const { by, s, c } = t.caught
        const top = spot(t, s, count[s] ?? 0)
        top.p.x -= 0.35 * top.size
        top.p.y += 0.05
        top.q.multiply(new THREE.Quaternion().setFromAxisAngle(Z, -0.42))
        caught = { g: makeCard(c), c, s: by, to: top, move: null, hop: 0 }
        place(caught, top)
        // everyone gets a moment to look at the drop first
        const at = Math.max(now, free) + 620
        const from = by === t.seats[0] ? inHand(null) : held(t, by, 1, 3)
        if (live) send(caught, top, at, 640, Math.max(from.p.y, 3.4), 'slam', from)
        if (live) free = at + 640
      } else if (!t.caught && caught) {
        gold.removeFromParent()
        if (calm) scene.remove(caught.g)
        else {
          send(caught, caught.s === t.seats[0] ? inHand(null) : held(t, caught.s, 1, 3), now, 360, 0.8, null, here(caught), true)
          going.push(caught)
        }
        caught = null
      }
      write(t)
      glow()
      night.power(t.power)
      night.tense(t.tense)
      owed = true
      wake()
    },
    pileAt(x, y) {
      const at = stage.point(x, y).intersectPlane(TABLETOP, new THREE.Vector3())
      if (!at) return null
      // a little room round each card, for thumbs
      let best: { s: number; d: number } | null = null
      for (const { s, to } of down) {
        const [dx, dz] = [Math.abs(at.x - to.p.x), Math.abs(at.z - to.p.z)]
        if (dx > (W / 2) * to.size + 0.25 || dz > (H / 2) * to.size + 0.25) continue
        const d = Math.hypot(dx, dz)
        if (!best || d < best.d) best = { s, d }
      }
      return best && best.s
    },
    stats: stage.stats,
    dispose: stage.dispose,
  }
}
