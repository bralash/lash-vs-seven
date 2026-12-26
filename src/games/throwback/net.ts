/*
 * Throwback online, 2–4 phones. Each phone owns its own player:
 * - it moves you at once and sends where you are ~15 times a second; everyone else is drawn a
 *   little behind (BEHIND), between the last two things they sent;
 * - a throw is one message (where, which way, when): every phone flies that boomerang itself,
 *   caught up for the time the message took;
 * - your phone judges hits on you (against boomerangs as your screen has them) and doors shutting
 *   on you, and says so;
 * - a plate press bumps your own swap count; the doors are swapped by everyone's counts added up;
 * - the host settles each round (last one standing) and the score.
 * Everything a phone says lives in one node of its own: state/progress/{uid}.
 */
import {
  ARENAS,
  BR,
  B_OUT,
  CATCH,
  COLS,
  DASH_CD,
  DASH_T,
  DASH_V,
  DOOR_T,
  DT,
  PR,
  ROWS,
  ROUND_MAX,
  SPEED,
  cellAt,
  doorShut,
  flyRang,
  freshRound,
  pushOut,
  type Input,
  type Player,
  type Rang,
  type Round,
} from './engine'

/** drawn this far behind the other phones (s) */
export const BEHIND = 0.12
/** how often your phone says where you are (ms) */
export const SEND_MS = 66
/** two out within this long of each other (s): both out, a draw if they were the last two */
export const TRADE = 0.3
/** how long a round plays on once it's decided, before the host settles it (s) */
export const AFTER = 1.1
/** most a late throw is caught up by (s) */
const CATCH_UP = 0.6

/** what a match keeps for 2–4 players (`wins` and `seats` by seat number) */
export interface NetLive {
  g: number
  wins: number[]
  /** the seats playing this match */
  seats: number[]
  arenas: number[]
  start?: number
  last?: { g: number; winner: number; how: string; by?: number }
  result?: { winner: number }
}

export interface Sample {
  g: number
  t: number
  x: number
  y: number
  vx: number
  vy: number
  f: number
  /** dashing */
  d?: 1
  /** holding the boomerang */
  a?: 1
}
export interface NetMsg {
  p?: Sample
  /** your latest throw */
  th?: { g: number; n: number; t: number; x: number; y: number; a: number }
  /** your boomerang came back to you, or fell (where) */
  rg?: { g: number; n: number; s: 'held' | 'down'; x: number; y: number; t: number }
  /** you're out */
  out?: { g: number; t: number; how: 'hit' | 'crush'; by?: number }
  /** how many times you've swapped the doors this round, and when last */
  sw?: { g: number; n: number; t: number }
  /** your boomerang met another in the air: both fall */
  cl?: { g: number; n: number; k: number; kn: number; x: number; y: number; t: number }
}

/* ── where everyone starts ── */

const OPEN = new Set(['.'])

/**
 * The four corners of an arena, going round: A (yours in a 1v1), the top-left, B, the bottom-right.
 * The extra two are the open cells nearest those corners that you can walk to from A, turned half
 * round onto each other the way the arena is.
 */
export function corners(arena: number) {
  const rows = ARENAS[arena].rows
  const find = (m: string) => {
    for (let r = 0; r < ROWS; r++) {
      const c = rows[r].indexOf(m)
      if (c >= 0) return { c, r }
    }
    return { c: 1, r: 1 }
  }
  const a = find('A')
  const b = find('B')
  // what you can walk to from A at the start (shut doors in the way)
  const reach = new Uint8Array(COLS * ROWS)
  const q = [a.r * COLS + a.c]
  reach[q[0]] = 1
  for (let h = 0; h < q.length; h++) {
    const c = q[h] % COLS
    const r = (q[h] - c) / COLS
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc
      const nr = r + dr
      const ch = cellAt(arena, nc, nr)
      if (ch === '#' || ch === 'D' || ch === 'o' || reach[nr * COLS + nc]) continue
      reach[nr * COLS + nc] = 1
      q.push(nr * COLS + nc)
    }
  }
  let best = { c: 1, r: 1 }
  let bd = Infinity
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const tc = COLS - 1 - c
      const tr = ROWS - 1 - r
      if (!OPEN.has(rows[r][c]) || !OPEN.has(rows[tr][tc]) || !reach[r * COLS + c] || !reach[tr * COLS + tc]) continue
      if ((c === a.c && r === a.r) || (c === b.c && r === b.r)) continue
      const d = Math.hypot(c - 1, r - 1)
      if (d < bd) {
        bd = d
        best = { c, r }
      }
    }
  const at = (p: { c: number; r: number }) => ({ x: p.c + 0.5, y: p.r + 0.5 })
  return [at(a), at(best), at(b), at({ c: COLS - 1 - best.c, r: ROWS - 1 - best.r })]
}

/**
 * Where each seat starts in round g. Two players: A and B, as against Ops. Three or four: the four
 * corners, everyone moving one corner round each round, since a new corner isn't quite as good as
 * an old one.
 */
export function startSpots(arena: number, seats: number[], g: number) {
  const ring = corners(arena)
  const out = new Map<number, { x: number; y: number }>()
  if (seats.length <= 2) seats.forEach((s, i) => out.set(s, ring[i * 2]))
  else seats.forEach((s, i) => out.set(s, ring[(i + g - 1) % 4]))
  return out
}

/* ── the match state ── */

export function initialNetState(need = 5, match = 1, seats: number[] = [0, 1]) {
  const arenas = ARENAS.map((_, i) => i)
  for (let i = arenas.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arenas[i], arenas[j]] = [arenas[j], arenas[i]]
  }
  const seatList = seats.length >= 2 ? [...seats].sort((a, b) => a - b) : [0, 1]
  const live: NetLive = { g: 1, wins: Array.from({ length: Math.max(...seatList) + 1 }, () => 0), seats: seatList, arenas }
  return { need, match, live }
}

export const netArena = (l: NetLive) => l.arenas[(l.g - 1) % l.arenas.length]

/** the host's settling of round g; undefined if it's already settled */
export function settleNet(cur: NetLive, g: number, winner: number, how: string, by: number | undefined, need: number, nextAt: number): NetLive | undefined {
  if (cur.g !== g || cur.result) return undefined
  const wins = [...cur.wins]
  if (winner >= 0) wins[winner] = (wins[winner] ?? 0) + 1
  const last = { g, winner, how, ...(by !== undefined ? { by } : {}) }
  if (winner >= 0 && wins[winner] >= need) return { ...cur, wins, last, result: { winner } }
  return { ...cur, wins, last, g: g + 1, start: nextAt }
}

/* ── one round on this phone ── */

const blank = (): Rang => ({ x: 0, y: 0, vx: 0, vy: 0, t: 0, state: 'held', onPlate: false, n: 0 })
const plateUnder = (round: Round, x: number, y: number) => cellAt(round.arena, Math.floor(x), Math.floor(y)) === 'S'

export class NetRound {
  /** the round as the engine and the drawing know it (players and boomerangs by seat number) */
  round: Round
  /** the seats playing (not left) */
  playing: Set<number>
  /** seat numbers 0..slots-1 */
  slots: number
  /** your seat, or -1 watching */
  mine: number
  private buf: Sample[][]
  private seen: { th: number[]; rg: string[]; out: boolean[]; sw: number[]; cl: string[] }
  private mySw = 0
  /** what to send next (cleared when sent) */
  outbox: NetMsg = {}
  /** sound and look events since last read */
  events: string[] = []
  /** when (round time) it came down to one player or none, if it has */
  decided: number | null = null
  /** the host says this round's done */
  settled = false
  /** the last one out: how, and whose boomerang */
  lastOut: { k: number; how: 'hit' | 'crush'; by?: number } | null = null

  constructor(arena: number, g: number, seats: number[], slots: number, mine: number) {
    const r = freshRound(arena)
    const spots = startSpots(arena, seats, g)
    const tmpl = r.players[0]
    const mid = { x: COLS / 2, y: ROWS / 2 }
    const players: Player[] = []
    for (let k = 0; k < slots; k++) {
      const s = spots.get(k)
      players.push(
        s
          ? { ...tmpl, x: s.x, y: s.y, face: Math.atan2(mid.y - s.y, mid.x - s.x), dashA: 0, alive: true, armed: true }
          : { ...tmpl, x: -9, y: -9, alive: false, armed: false, outAt: -99 },
      )
    }
    // (the engine's round holds two; online it holds one per seat, read the same way)
    const rr = r as unknown as { players: Player[]; rangs: Rang[]; seenAt: { x: number; y: number }[] }
    rr.players = players
    rr.rangs = players.map((p) => ({ ...blank(), x: p.x, y: p.y }))
    rr.seenAt = players.map((p) => ({ x: p.x, y: p.y }))
    this.round = r
    this.playing = new Set(seats)
    this.slots = slots
    this.mine = seats.includes(mine) ? mine : -1
    this.buf = players.map(() => [])
    this.seen = { th: players.map(() => 0), rg: players.map(() => ''), out: players.map(() => false), sw: players.map(() => 0), cl: players.map(() => '') }
  }

  get players() {
    return this.round.players as unknown as Player[]
  }
  get rangs() {
    return this.round.rangs as unknown as Rang[]
  }
  get me(): Player | undefined {
    return this.mine >= 0 ? this.players[this.mine] : undefined
  }

  /** the seats still standing */
  standing() {
    return [...this.playing].filter((k) => this.players[k].alive)
  }

  /** someone left the room: they're gone from the round */
  leave(k: number) {
    if (!this.playing.has(k)) return
    this.playing.delete(k)
    const p = this.players[k]
    p.alive = false
    p.outAt = -99
    p.x = p.y = -9
    this.rangs[k].state = 'held'
    this.checkDecided(this.round.t)
  }

  private checkDecided(t: number) {
    if (this.decided === null && this.standing().length <= 1) this.decided = t
  }

  /** a hit or a crush still counts on you (once it's decided, only a trade within TRADE does) */
  private canDie() {
    return !this.settled && (this.decided === null || this.round.t <= this.decided + TRADE)
  }

  private swap(at: number) {
    const r = this.round
    r.flipped = !r.flipped
    // a swap heard late still slides shut on this screen, so a door never appears on you from nowhere
    r.flipAt = Math.max(at, r.t - DOOR_T * 0.5)
    this.events.push('swap')
  }
  private pressed() {
    this.mySw++
    this.swap(this.round.t)
    this.outbox.sw = { g: 0, n: this.mySw, t: this.round.t }
  }

  private out(k: number, t: number, how: 'hit' | 'crush', by?: number) {
    const p = this.players[k]
    if (!p.alive) return
    this.lastOut = { k, how, by }
    p.alive = false
    p.outAt = t
    p.how = how
    this.events.push(`${how}${k}`)
    this.checkDecided(t)
  }

  /** where another player's drawn now: between what they sent, BEHIND their clock */
  private place(k: number) {
    const p = this.players[k]
    const b = this.buf[k]
    if (!b.length || !p.alive) return
    const want = this.round.t - BEHIND
    let s = b[b.length - 1]
    let x = s.x
    let y = s.y
    if (want >= s.t) {
      // past the last we heard: carry them on the way they were going, a little
      const ahead = Math.min(want - s.t, 0.2)
      x += s.vx * ahead
      y += s.vy * ahead
    } else {
      let i = b.length - 1
      while (i > 0 && b[i - 1].t > want) i--
      const s0 = b[Math.max(0, i - 1)]
      s = b[i]
      const f = s.t > s0.t ? Math.max(0, Math.min(1, (want - s0.t) / (s.t - s0.t))) : 1
      x = s0.x + (s.x - s0.x) * f
      y = s0.y + (s.y - s0.y) * f
    }
    const q = { x, y }
    pushOut(this.round, q, PR)
    p.x = q.x
    p.y = q.y
    p.face = s.f
    p.dash = s.d ? 0.05 : 0
    p.armed = !!s.a
  }

  /** one tick (DT) */
  step(inp: Input | null) {
    const r = this.round
    const dt = DT
    const wasT = r.t
    r.t += dt
    const live = !this.settled

    // you
    const me = this.me
    if (me && me.alive) {
      const k = this.mine
      const i = live && inp ? inp : { mx: 0, my: 0 }
      me.cd = Math.max(0, me.cd - dt)
      const m = Math.hypot(i.mx, i.my)
      const mx = m > 1 ? i.mx / m : i.mx
      const my = m > 1 ? i.my / m : i.my
      if (m > 0.15) me.face = Math.atan2(my, mx)
      if (i.dash && me.cd <= 0 && me.dash <= 0) {
        me.dash = DASH_T
        me.cd = DASH_CD
        me.dashA = m > 0.15 ? Math.atan2(my, mx) : me.face
        this.events.push(`dash${k}`)
      }
      let vx = mx * SPEED
      let vy = my * SPEED
      if (me.dash > 0) {
        me.dash -= dt
        vx = Math.cos(me.dashA) * DASH_V
        vy = Math.sin(me.dashA) * DASH_V
      }
      me.x += vx * dt
      me.y += vy * dt
      pushOut(r, me, PR)
      const g = this.rangs[k]
      if (i.throwA !== undefined && me.armed && g.state === 'held') {
        me.armed = false
        me.face = i.throwA
        this.launch(g, me.x, me.y, i.throwA)
        me.reveal = r.t + 0.6
        this.events.push(`throw${k}`)
        this.outbox.th = { g: 0, n: g.n, t: r.t, x: me.x, y: me.y, a: i.throwA }
      }
      const on = plateUnder(r, me.x, me.y)
      if (on && !me.onPlate) this.pressed()
      me.onPlate = on
    }

    // everyone else, a little behind
    for (let k = 0; k < this.slots; k++) if (k !== this.mine) this.place(k)

    // the boomerangs
    for (let k = 0; k < this.slots; k++) {
      if (!this.playing.has(k)) continue
      this.fly(k, dt, true)
    }

    // yours meets another in the air: both fall (you say so)
    const myG = this.mine >= 0 ? this.rangs[this.mine] : null
    const flying = (g: Rang) => g.state === 'out' || g.state === 'back'
    if (myG && flying(myG))
      for (let k = 0; k < this.slots; k++) {
        const o = this.rangs[k]
        if (k === this.mine || !this.playing.has(k) || !flying(o) || Math.hypot(o.x - myG.x, o.y - myG.y) >= BR * 2.2) continue
        myG.state = o.state = 'down'
        myG.vx = myG.vy = o.vx = o.vy = 0
        this.events.push('clash')
        this.outbox.cl = { g: 0, n: myG.n, k, kn: o.n, x: myG.x, y: myG.y, t: r.t }
        this.outbox.rg = { g: 0, n: myG.n, s: 'down', x: myG.x, y: myG.y, t: r.t }
        break
      }

    // a door finishing shutting: on you, you're crushed
    if (r.flipAt >= 0 && wasT - r.flipAt < DOOR_T && r.t - r.flipAt >= DOOR_T) {
      if (me && me.alive && this.canDie()) {
        for (let cy = Math.floor(me.y - PR * 0.7); cy <= Math.floor(me.y + PR * 0.7); cy++)
          for (let cx = Math.floor(me.x - PR * 0.7); cx <= Math.floor(me.x + PR * 0.7); cx++) {
            const ch = cellAt(r.arena, cx, cy)
            if (me.alive && (ch === 'D' || ch === 'd') && doorShut(r, ch)) {
              this.out(this.mine, r.t, 'crush')
              this.outbox.out = { g: 0, t: r.t, how: 'crush' }
            }
          }
      }
      if (me?.alive) pushOut(r, me, PR)
      for (const g of this.rangs) if (g.state !== 'held') pushOut(r, g, BR)
    }

    if (this.decided === null && r.t >= ROUND_MAX) this.decided = r.t
  }

  private launch(g: Rang, x: number, y: number, a: number) {
    g.state = 'out'
    g.t = 0
    g.n++
    g.x = x + Math.cos(a) * 0.3
    g.y = y + Math.sin(a) * 0.3
    g.vx = Math.cos(a) * B_OUT
    g.vy = Math.sin(a) * B_OUT
    g.onPlate = plateUnder(this.round, g.x, g.y)
    pushOut(this.round, g, BR)
  }

  /** one tick of seat k's boomerang. Only yours presses plates and is caught for real. */
  private fly(k: number, dt: number, sounds: boolean) {
    const r = this.round
    const g = this.rangs[k]
    const owner = this.players[k]
    const mineK = k === this.mine
    if (g.state === 'held') {
      g.x = owner.x
      g.y = owner.y
      return
    }
    if (g.state === 'out' || g.state === 'back') {
      const did = flyRang(r, g, owner.alive ? owner : null, dt)
      if (sounds && did === 'bounce') this.events.push('bounce')
      else if (did?.startsWith('bump:')) {
        r.bumped[did.slice(5)] = r.t
        if (sounds) this.events.push('bump')
      }
      if (mineK) {
        if (did === 'fell') this.outbox.rg = { g: 0, n: g.n, s: 'down', x: g.x, y: g.y, t: r.t }
        const on = plateUnder(r, g.x, g.y)
        if (on && !g.onPlate) this.pressed()
        g.onPlate = on
      }
      // it hits you
      const me = this.me
      if (!mineK && me && me.alive && this.canDie() && (g.state === 'out' || g.state === 'back') && Math.hypot(me.x - g.x, me.y - g.y) < PR + BR) {
        this.out(this.mine, r.t, 'hit', k)
        this.outbox.out = { g: 0, t: r.t, how: 'hit', by: k }
      }
    }
    // caught on the way back, or picked up off the floor (yours for real; theirs as it looks here,
    // until their phone says)
    if ((g.state === 'back' || g.state === 'down') && owner.alive && Math.hypot(owner.x - g.x, owner.y - g.y) < CATCH) {
      g.state = 'held'
      if (mineK) {
        owner.armed = true
        this.events.push(`catch${k}`)
        this.outbox.rg = { g: 0, n: g.n, s: 'held', x: g.x, y: g.y, t: r.t }
      }
    }
  }

  /** what the other phones have said (by seat), for round g */
  hear(g: number, bySeat: (NetMsg | undefined)[]) {
    const r = this.round
    for (let k = 0; k < this.slots; k++) {
      const m = bySeat[k]
      if (!m || k === this.mine || !this.playing.has(k)) continue
      // a throw: fly it from where it left the hand, caught up for the time it took to get here
      if (m.th && m.th.g === g && m.th.n > this.seen.th[k]) {
        this.seen.th[k] = m.th.n
        const gk = this.rangs[k]
        gk.n = m.th.n - 1
        this.launch(gk, m.th.x, m.th.y, m.th.a)
        this.players[k].armed = false
        this.events.push(`throw${k}`)
        const late = Math.max(0, Math.min(CATCH_UP, r.t - m.th.t))
        for (let i = 0; i < Math.round(late / DT); i++) this.fly(k, DT, false)
      }
      if (m.cl && m.cl.g === g) {
        const key = `${m.cl.n}:${m.cl.t}`
        if (key !== this.seen.cl[k]) {
          this.seen.cl[k] = key
          const gk = this.rangs[k]
          if (gk.n === m.cl.n && gk.state !== 'held') Object.assign(gk, { state: 'down', x: m.cl.x, y: m.cl.y, vx: 0, vy: 0 })
          const o = this.rangs[m.cl.k]
          if (o && o.n === m.cl.kn && (o.state === 'out' || o.state === 'back')) {
            o.state = 'down'
            o.vx = o.vy = 0
            if (m.cl.k === this.mine) this.outbox.rg = { g: 0, n: o.n, s: 'down', x: o.x, y: o.y, t: r.t }
            else Object.assign(o, { x: m.cl.x, y: m.cl.y })
          }
          this.events.push('clash')
        }
      }
      if (m.rg && m.rg.g === g) {
        const key = `${m.rg.n}:${m.rg.s}:${m.rg.t}`
        const gk = this.rangs[k]
        if (key !== this.seen.rg[k] && m.rg.n === gk.n) {
          this.seen.rg[k] = key
          if (m.rg.s === 'held') gk.state = 'held'
          else Object.assign(gk, { state: 'down', x: m.rg.x, y: m.rg.y, vx: 0, vy: 0 })
        }
      }
      if (m.sw && m.sw.g === g && m.sw.n > this.seen.sw[k]) {
        const by = m.sw.n - this.seen.sw[k]
        this.seen.sw[k] = m.sw.n
        if (by % 2) this.swap(m.sw.t)
      }
      if (m.out && m.out.g === g && !this.seen.out[k]) {
        this.seen.out[k] = true
        this.out(k, m.out.t, m.out.how, m.out.by)
      }
      if (m.p && m.p.g === g) {
        const b = this.buf[k]
        if (!b.length || m.p.t > b[b.length - 1].t) {
          b.push(m.p)
          while (b.length > 2 && b[1].t < r.t - 1) b.shift()
        }
      }
    }
  }

  /** where you are, for the other phones */
  sample(): Sample | null {
    const p = this.me
    if (!p) return null
    const r = this.round
    const sp = p.dash > 0 ? DASH_V : SPEED
    // (the way you're moving: from facing and whether you moved since last time)
    const last = this.lastSent
    const vt = last ? r.t - last.t : 0
    const vx = last && vt > 0 ? (p.x - last.x) / vt : 0
    const vy = last && vt > 0 ? (p.y - last.y) / vt : 0
    const cap = (v: number) => Math.max(-sp, Math.min(sp, v))
    const s: Sample = { g: 0, t: +r.t.toFixed(3), x: +p.x.toFixed(3), y: +p.y.toFixed(3), vx: +cap(vx).toFixed(2), vy: +cap(vy).toFixed(2), f: +p.face.toFixed(2) }
    if (p.dash > 0) s.d = 1
    if (p.armed) s.a = 1
    this.lastSent = { t: r.t, x: p.x, y: p.y }
    return s
  }
  private lastSent: { t: number; x: number; y: number } | null = null

  /** for the auto-aim: you and the nearest foe still standing, as a two-player round */
  aimView(): Round | null {
    const me = this.me
    if (!me) return null
    let best = -1
    let bd = Infinity
    for (const k of this.standing()) {
      if (k === this.mine) continue
      const p = this.players[k]
      const d = Math.hypot(p.x - me.x, p.y - me.y)
      if (d < bd) {
        bd = d
        best = k
      }
    }
    if (best < 0) return null
    const foe = this.players[best]
    return { ...this.round, players: [me, foe], rangs: [this.rangs[this.mine], this.rangs[best]], seenAt: [{ x: foe.x, y: foe.y }, { x: me.x, y: me.y }] } as Round
  }
}
