import { useEffect, useMemo, useRef, useState } from 'react'
import { useSound } from '../../lib/sound'
import { useDeck } from './deck'
import { useBeforeUnload } from '../../lib/useBeforeUnload'
import { useScrollLock } from '../../lib/useScrollLock'
import type { MatchExit, Me } from '../../lobby/Lobby'
import { playersBySeat, type Room } from '../../lobby/rooms'
import { EndScene } from '../../match/EndScene'
import { MatchEnded } from '../../match/MatchEnded'
import { ResultActions } from '../../match/ResultActions'
import { ScoreCard } from '../../match/ScoreCard'
import { useSession } from '../../match/session'
import { shareLink, shareMessage } from '../../match/share'
import type { CardInput } from '../../match/shareCard'
import type { Seated } from '../../match/types'
import { useHold } from '../../match/useHold'
import { useRivalry } from '../../match/useRivalry'
import { autoAim, freshMind, opsThink, type ThrowLive } from './bot'
import { ARENAS, BR, BUMP_R, COLS, DOOR_T, DT, PR, ROWS, cellAt, freshRound, seen, step, throwPath, type Input, type Round, type Seat } from './engine'
import '../../styles/throwback.css'

const GAME = 'throwback'
/** the countdown before the first round, and the gap between rounds (ms) */
const FIRST_MS = 3200
const NEXT_MS = 2600
/** how long a round plays on after someone's out, before it's settled (s) */
const AFTER = 1.1

export interface ThrowState {
  /** rounds to win the match */
  need: number
  match: number
  live: ThrowLive
  ready?: Record<string, boolean>
}

export function initialThrowState(need = 5, match = 1): ThrowState {
  // the arenas in a shuffled order, so each match starts somewhere different
  const arenas = ARENAS.map((_, i) => i)
  for (let i = arenas.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arenas[i], arenas[j]] = [arenas[j], arenas[i]]
  }
  return { need, match, live: { g: 1, wins: [0, 0], arenas } }
}

const arenaOf = (l: ThrowLive) => l.arenas[(l.g - 1) % l.arenas.length]

function settle(cur: ThrowLive, g: number, winner: Seat | -1, how: string, need: number, at: number): ThrowLive | undefined {
  if (cur.g !== g || cur.result) return undefined
  const wins = [...cur.wins] as [number, number]
  if (winner !== -1) wins[winner]++
  const last = { g, winner, how }
  if (winner !== -1 && wins[winner] >= need) return { ...cur, wins, last, result: { winner } }
  return { ...cur, wins, last, g: g + 1, start: at + NEXT_MS }
}

/* ── drawing ── */

/** seat colours: orange, blue, then green and purple for seats 3–4 online */
export const SEAT_C = ['#ff5a1f', '#2d5bff', '#1f9d55', '#9b3fd6']
const INK = '#121016'
const HIT = '#ffd23f'
/** how far walls stand up off the floor (cells) */
const LIFT = 0.24

/** a steady pseudo-random number for particle i */
const rnd = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453
  return v - Math.floor(v)
}

/** what the board remembers between frames for the look (the round never depends on it) */
export interface Fx {
  trail: { x: number; y: number }[][]
  ghost: { x: number; y: number; t: number }[][]
  /** where each player was last frame (a bush rustles when someone moves in it) */
  last?: Record<number, { x: number; y: number }>
}

/** a bush: a clump of leaves filling its cell, standing a little proud of the floor */
function drawBush(ctx: CanvasRenderingContext2D, c: number, r: number, t: number, alpha: number, shake: number) {
  const wob = shake ? Math.sin(t * 40 + c * 3) * 0.05 : 0
  const blobs = [
    [0.3, 0.62, 0.3],
    [0.7, 0.62, 0.3],
    [0.5, 0.42, 0.33],
    [0.25, 0.3, 0.22],
    [0.76, 0.3, 0.22],
  ]
  ctx.globalAlpha = alpha
  ctx.fillStyle = 'rgba(18,16,22,.2)'
  ctx.beginPath()
  ctx.ellipse(c + 0.56, r + 0.82, 0.48, 0.2, 0, 0, Math.PI * 2)
  ctx.fill()
  for (const [pass, fill] of [
    [0, '#2c5520'],
    [1, '#5c9a40'],
  ] as const) {
    ctx.fillStyle = fill
    ctx.beginPath()
    for (const [x, y, rr] of blobs) {
      const k = pass ? 0 : 0.06
      ctx.moveTo(c + x + wob + rr + k, r + y - 0.12)
      ctx.arc(c + x + wob, r + y - 0.12, rr + k, 0, Math.PI * 2)
    }
    ctx.fill()
  }
  // a few light leaves on top
  ctx.fillStyle = '#86c060'
  for (const [x, y] of [
    [0.38, 0.22],
    [0.62, 0.36],
    [0.3, 0.5],
    [0.68, 0.58],
  ])
    ctx.fillRect(c + x + wob - 0.05, r + y - 0.17, 0.1, 0.06)
  ctx.globalAlpha = 1
}

function drawRang(ctx: CanvasRenderingContext2D, x: number, y: number, a: number, s: number) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(a)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const arm = () => {
    ctx.beginPath()
    ctx.moveTo(-0.24 * s, 0.13 * s)
    ctx.lineTo(0, -0.1 * s)
    ctx.lineTo(0.24 * s, 0.13 * s)
    ctx.stroke()
  }
  ctx.strokeStyle = INK
  ctx.lineWidth = 0.16 * s
  arm()
  ctx.strokeStyle = HIT
  ctx.lineWidth = 0.08 * s
  arm()
  ctx.restore()
}

export function draw(ctx: CanvasRenderingContext2D, px: number, round: Round, mine: Seat, aim: number | null, fx: Fx) {
  const u = px / COLS
  const th = ARENAS[round.arena].theme
  const t = round.t
  ctx.setTransform(u, 0, 0, u, 0, 0)
  // the floor: paper, a faint check, a little grain
  ctx.fillStyle = th.floor
  ctx.fillRect(0, 0, COLS, ROWS)
  ctx.fillStyle = th.alt
  for (let r = 0; r < ROWS; r++) for (let c = (r % 2); c < COLS; c += 2) ctx.fillRect(c, r, 1, 1)
  ctx.fillStyle = th.line
  ctx.globalAlpha = 0.3
  for (let i = 0; i < 160; i++) ctx.fillRect(rnd(i) * COLS, rnd(i + 999) * ROWS, 0.05, 0.05)
  ctx.globalAlpha = 1

  // open door slots and the plates sit on the floor
  const swapAge = round.flipAt >= 0 ? t - round.flipAt : 99
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const ch = cellAt(round.arena, c, r)
      if (ch === 'S') {
        const press = swapAge < 0.35 ? 1 - swapAge / 0.35 : 0
        ctx.fillStyle = 'rgba(18,16,22,.18)'
        ctx.beginPath()
        ctx.arc(c + 0.53, r + 0.56, 0.36, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = HIT
        ctx.strokeStyle = INK
        ctx.lineWidth = 0.06
        ctx.beginPath()
        ctx.arc(c + 0.5, r + 0.5 + press * 0.05, 0.34 - press * 0.03, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.beginPath()
        ctx.arc(c + 0.5, r + 0.5 + press * 0.05, 0.16, 0, Math.PI * 2)
        ctx.stroke()
        if (press > 0) {
          ctx.globalAlpha = press
          ctx.strokeStyle = HIT
          ctx.lineWidth = 0.08
          ctx.beginPath()
          ctx.arc(c + 0.5, r + 0.5, 0.4 + (1 - press) * 0.9, 0, Math.PI * 2)
          ctx.stroke()
          ctx.globalAlpha = 1
        }
      } else if (ch === 'D' || ch === 'd') {
        ctx.strokeStyle = th.line
        ctx.lineWidth = 0.04
        ctx.setLineDash([0.12, 0.1])
        ctx.strokeRect(c + 0.08, r + 0.08, 0.84, 0.84)
        ctx.setLineDash([])
      }
    }

  // dropped boomerangs lie on the floor
  round.rangs.forEach((g, k) => {
    if (g.state !== 'down') return
    const pulse = 0.5 + 0.5 * Math.sin(t * 6)
    ctx.strokeStyle = SEAT_C[k]
    ctx.globalAlpha = 0.35 + pulse * 0.4
    ctx.lineWidth = 0.06
    ctx.beginPath()
    ctx.arc(g.x, g.y, 0.36 + pulse * 0.08, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 1
    drawRang(ctx, g.x, g.y, k * 2 + 0.6, 1)
  })

  // the aim line: where your throw would go
  const me = round.players[mine]
  if (aim !== null && me.alive && me.armed && round.winner === null) {
    const pts = throwPath(round, me.x, me.y, aim)
    ctx.fillStyle = SEAT_C[mine]
    pts.forEach((p, i) => {
      if (i % 2) return
      ctx.globalAlpha = 0.85 - (i / pts.length) * 0.6
      ctx.beginPath()
      ctx.arc(p.x, p.y, 0.07, 0, Math.PI * 2)
      ctx.fill()
    })
    ctx.globalAlpha = 1
  }

  // walls, doors and players a row at a time, so a wall in front stands over whoever's behind it
  const doorP = (ch: string) => {
    // 0 open … 1 shut, sliding over DOOR_T after a swap
    const shutNow = (ch === 'D') !== round.flipped
    const k = Math.min(1, swapAge / DOOR_T)
    return shutNow ? (round.flipAt < 0 ? 1 : k) : round.flipAt < 0 ? 0 : 1 - k
  }
  const block = (x: number, y: number, w: number, top: string, face: string) => {
    ctx.fillStyle = 'rgba(18,16,22,.22)'
    ctx.fillRect(x + 0.12, y + 0.12, w, 1)
    ctx.fillStyle = face
    ctx.fillRect(x, y + 1 - LIFT, w, LIFT)
    ctx.fillStyle = top
    ctx.fillRect(x, y - LIFT, w, 1)
  }
  for (let r = -1; r <= ROWS; r++) {
    for (let c = -1; c <= COLS; c++) {
      const ch = cellAt(round.arena, c, r)
      const edge = c < 0 || r < 0 || c >= COLS || r >= ROWS
      if (edge) continue
      if (ch === '#') {
        block(c, r, 1, th.top, th.face)
        // a light lip along a top edge that faces open floor
        if (cellAt(round.arena, c, r - 1) !== '#') {
          ctx.fillStyle = 'rgba(255,255,255,.14)'
          ctx.fillRect(c, r - LIFT, 1, 0.07)
        }
      } else if (ch === 'D' || ch === 'd') {
        const p = doorP(ch)
        if (p <= 0.01) continue
        // slides in from the wall beside it
        const fromLeft = cellAt(round.arena, c - 1, r) === '#'
        const w = p
        const x = fromLeft ? c : c + 1 - w
        block(x, r, w, HIT, '#c99a00')
        ctx.save()
        ctx.beginPath()
        ctx.rect(x, r - LIFT, w, 1)
        ctx.clip()
        ctx.strokeStyle = INK
        ctx.lineWidth = 0.07
        for (let k = -1; k < 3; k++) {
          ctx.beginPath()
          ctx.moveTo(c + k * 0.4, r - LIFT + 1)
          ctx.lineTo(c + k * 0.4 + 0.6, r - LIFT)
          ctx.stroke()
        }
        ctx.restore()
        ctx.strokeStyle = INK
        ctx.lineWidth = 0.05
        ctx.strokeRect(x, r - LIFT, w, 1 + LIFT)
      } else if (ch === 'o') {
        // a bumper: a round post, white top with a yellow ring; it lights up as it flings
        const age = t - (round.bumped[`${c},${r}`] ?? -9)
        const pop = age >= 0 && age < 0.25 ? 1 - age / 0.25 : 0
        const cx = c + 0.5
        const cy = r + 0.5
        ctx.fillStyle = 'rgba(18,16,22,.22)'
        ctx.beginPath()
        ctx.ellipse(cx + 0.08, cy + 0.12, BUMP_R + 0.04, BUMP_R * 0.8, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = INK
        ctx.fillRect(cx - BUMP_R, cy - LIFT * 0.6, BUMP_R * 2, LIFT * 0.6)
        ctx.beginPath()
        ctx.ellipse(cx, cy, BUMP_R, BUMP_R * 0.75, 0, 0, Math.PI * 2)
        ctx.fill()
        const top = cy - LIFT * 0.6
        ctx.fillStyle = pop > 0 ? HIT : '#fbf7ee'
        ctx.strokeStyle = INK
        ctx.lineWidth = 0.05
        ctx.beginPath()
        ctx.ellipse(cx, top, BUMP_R * (1 + pop * 0.15), BUMP_R * 0.75 * (1 + pop * 0.15), 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.strokeStyle = pop > 0 ? '#fbf7ee' : HIT
        ctx.lineWidth = 0.07
        ctx.beginPath()
        ctx.ellipse(cx, top, BUMP_R * 0.55, BUMP_R * 0.41, 0, 0, Math.PI * 2)
        ctx.stroke()
        if (pop > 0) {
          ctx.globalAlpha = pop
          ctx.strokeStyle = HIT
          ctx.lineWidth = 0.06
          ctx.beginPath()
          ctx.arc(cx, top, BUMP_R + (1 - pop) * 0.5, 0, Math.PI * 2)
          ctx.stroke()
          ctx.globalAlpha = 1
        }
      }
    }
    // the players standing in this row (one hiding in a bush you can't see isn't drawn at all)
    round.players.forEach((p, k) => {
      if (Math.floor(p.y) !== r || !seen(round, mine, k as Seat)) return
      drawPlayer(ctx, round, p, k as Seat, fx)
    })
  }

  // bushes over the players in them; yours goes see-through so you can find yourself, and one with
  // someone hidden moving in it rustles
  const last = (fx.last ??= {})
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      if (cellAt(round.arena, c, r) !== 'b') continue
      let alpha = 1
      let shake = 0
      round.players.forEach((p, k) => {
        if (!p.alive || Math.floor(p.x) !== c || Math.floor(p.y) !== r) return
        if (k === mine) alpha = 0.45
        const was = last[k]
        if (was && Math.hypot(p.x - was.x, p.y - was.y) > 0.004) shake = 1
      })
      drawBush(ctx, c, r, t, alpha, shake)
    }
  round.players.forEach((p, k) => (last[k] = { x: p.x, y: p.y }))

  // boomerangs in the air, over everything
  round.rangs.forEach((g, k) => {
    const tr = fx.trail[k]
    if (g.state === 'out' || g.state === 'back') {
      tr.push({ x: g.x, y: g.y })
      if (tr.length > 9) tr.shift()
      for (let i = 1; i < tr.length; i++) {
        ctx.strokeStyle = SEAT_C[k]
        ctx.globalAlpha = (i / tr.length) * 0.5
        ctx.lineWidth = BR * 1.4 * (i / tr.length)
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(tr[i - 1].x, tr[i - 1].y)
        ctx.lineTo(tr[i].x, tr[i].y)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      ctx.fillStyle = 'rgba(18,16,22,.18)'
      ctx.beginPath()
      ctx.ellipse(g.x + 0.12, g.y + 0.3, 0.2, 0.09, 0, 0, Math.PI * 2)
      ctx.fill()
      drawRang(ctx, g.x, g.y - 0.1, g.t * 22, 1.15)
    } else tr.length = 0
  })
}

function drawPlayer(ctx: CanvasRenderingContext2D, round: Round, p: Round['players'][0], k: Seat, fx: Fx) {
  const t = round.t
  const c = SEAT_C[k]
  if (!p.alive) {
    const age = t - (p.outAt ?? t)
    if (p.how === 'crush') {
      // flat as a pancake
      ctx.fillStyle = c
      ctx.strokeStyle = INK
      ctx.lineWidth = 0.05
      ctx.beginPath()
      ctx.ellipse(p.x, p.y + 0.1, PR * 1.5, PR * 0.35, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    } else {
      // bits fly off
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + rnd(i + k * 10) * 0.6
        const v = 2 + rnd(i + 20) * 2.5
        const s = Math.min(age, 0.6)
        ctx.fillStyle = i % 2 ? c : INK
        ctx.globalAlpha = Math.max(0, 1 - age / 1.2)
        ctx.beginPath()
        ctx.arc(p.x + Math.cos(a) * v * s, p.y + Math.sin(a) * v * s, 0.07, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }
    // and a little ghost floats up with a halo
    const up = Math.min(1, age / 1)
    const gy = p.y - 0.2 - up * 0.9
    ctx.globalAlpha = 0.9 - up * 0.5
    ctx.fillStyle = '#fbf7ee'
    ctx.strokeStyle = INK
    ctx.lineWidth = 0.05
    ctx.beginPath()
    ctx.arc(p.x, gy, PR * 0.8, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    for (const ex of [-0.1, 0.1]) {
      ctx.beginPath()
      ctx.moveTo(p.x + ex - 0.05, gy - 0.05)
      ctx.lineTo(p.x + ex + 0.05, gy + 0.05)
      ctx.moveTo(p.x + ex + 0.05, gy - 0.05)
      ctx.lineTo(p.x + ex - 0.05, gy + 0.05)
      ctx.stroke()
    }
    ctx.strokeStyle = HIT
    ctx.lineWidth = 0.06
    ctx.beginPath()
    ctx.ellipse(p.x, gy - PR * 0.8 - 0.1, 0.17, 0.06, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.globalAlpha = 1
    return
  }
  // a dash leaves a few faded copies behind
  const gh = fx.ghost[k]
  if (p.dash > 0) gh.push({ x: p.x, y: p.y, t })
  while (gh.length && t - gh[0].t > 0.18) gh.shift()
  for (const q of gh) {
    ctx.globalAlpha = 0.25 * (1 - (t - q.t) / 0.18)
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.arc(q.x, q.y - 0.12, PR, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
  // shadow, body (a little bob as it waddles), eyes looking the way it faces
  ctx.fillStyle = 'rgba(18,16,22,.22)'
  ctx.beginPath()
  ctx.ellipse(p.x + 0.06, p.y + 0.18, PR * 0.95, PR * 0.45, 0, 0, Math.PI * 2)
  ctx.fill()
  const bob = Math.abs(Math.sin(t * 14 + k)) * 0.05
  const by = p.y - 0.12 - bob
  ctx.fillStyle = c
  ctx.strokeStyle = INK
  ctx.lineWidth = 0.06
  ctx.beginPath()
  ctx.arc(p.x, by, PR, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  const fxv = Math.cos(p.face)
  const fyv = Math.sin(p.face)
  const blink = (t + k * 1.7) % 3.3 < 0.1
  for (const side of [-1, 1]) {
    const ex = p.x + fxv * 0.12 - fyv * side * 0.12
    const ey = by + fyv * 0.1 + fxv * side * 0.12 - 0.04
    if (blink) {
      ctx.strokeStyle = INK
      ctx.lineWidth = 0.04
      ctx.beginPath()
      ctx.moveTo(ex - 0.06, ey)
      ctx.lineTo(ex + 0.06, ey)
      ctx.stroke()
      continue
    }
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.arc(ex, ey, 0.085, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = INK
    ctx.beginPath()
    ctx.arc(ex + fxv * 0.035, ey + fyv * 0.035, 0.045, 0, Math.PI * 2)
    ctx.fill()
  }
  // the boomerang in hand, at its side
  if (p.armed) {
    const ha = p.face + Math.PI / 2
    drawRang(ctx, p.x + Math.cos(ha) * 0.36, by + Math.sin(ha) * 0.36, p.face + 0.4, 0.75)
  }
}

/* ── the match ── */

export function ThrowbackMatch({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as ThrowState
  const live = st.live
  const session = useSession(GAME, room.code)
  const level = session.level ?? 'medium'
  const { play: sound } = useSound()
  const seats = playersBySeat(room)
  const mine = me.seat as Seat
  const theirs = (1 - mine) as Seat
  const oppName = seats[theirs]?.name ?? 'Ops'
  const arena = arenaOf(live)

  const over = !!live.result
  const showResults = useHold(over, 2400)
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !over
  useBeforeUnload(inMatch)
  useScrollLock(inMatch)

  const liveRef = useRef(live)
  liveRef.current = live
  /** this round, played tick by tick on this phone */
  const round = useMemo(() => freshRound(arena), [arena, live.g])
  const mind = useMemo(() => freshMind(), [live.g])
  const fx = useMemo<Fx>(() => ({ trail: [[], []], ghost: [[], []] }), [live.g])

  // the first round: start the countdown
  useEffect(() => {
    if (live.start || over) return
    session.move<ThrowLive>((cur) => (cur.start || cur.result ? undefined : { ...cur, start: Date.now() + FIRST_MS })).catch(() => {})
  }, [live.start, over, session])

  /* your hands: the control deck under the arena (deck.tsx) */
  const deck = useDeck(() => round.players[mine], over, `${showResults}${abandoned}`)
  const { canvas, board, take, drop, show, aim } = deck

  // every frame: play the round up to now, sounds, settle it once it's decided, draw
  const sent = useRef(0)
  /** the words over the board, worked out in the loop; React only hears when they change */
  const [hud, setHud] = useState({ count: null as number | null, go: false, status: '', empty: false })
  useEffect(() => {
    const c = canvas.current
    if (!c || showResults) return
    const ctx = c.getContext('2d')!
    let raf = 0
    let prev = round.players.map((p) => ({ x: p.x, y: p.y }))
    const vel = [
      { vx: 0, vy: 0 },
      { vx: 0, vy: 0 },
    ]
    let lastBounce = 0
    // a clock finer than Date.now(), on the same footing
    const base = Date.now() - performance.now()
    const clock = () => base + performance.now()
    /** where everything stood a tick ago, so a frame between two ticks draws them part way */
    const ents = () => [...round.players, ...round.rangs]
    let before = ents().map((e) => [e.x, e.y])
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const l = liveRef.current
      const now = clock()
      const want = l.start && now >= l.start && !l.result ? (now - l.start) / 1000 : round.t
      // (a tap during the countdown doesn't wait to go off at Go)
      if (!(l.start && now >= l.start)) drop()
      // (never more than a quarter second at once: a phone waking up doesn't fast-forward the round)
      let budget = 30
      while (round.t < want && budget-- > 0) {
        if (round.winner !== null && round.t > round.overAt + AFTER + 0.5) break
        before = ents().map((e) => [e.x, e.y])
        const inputs: [Input, Input] = [{ mx: 0, my: 0 }, { mx: 0, my: 0 }]
        inputs[mine] = take(() => autoAim(round, mine))
        inputs[theirs] = opsThink(round, theirs, level, mind, vel[mine])
        step(round, inputs)
        round.players.forEach((p, k) => {
          vel[k] = { vx: (p.x - prev[k].x) * 120, vy: (p.y - prev[k].y) * 120 }
        })
        prev = round.players.map((p) => ({ x: p.x, y: p.y }))
        for (const ev of round.events) {
          if (ev === `throw${mine}` || ev === `throw${theirs}`) sound('whoosh')
          else if (ev === 'bounce' && round.t - lastBounce > 0.08) {
            lastBounce = round.t
            sound('clack')
          } else if (ev === `catch${mine}`) sound('snap')
          else if (ev.startsWith('hit')) sound('splat')
          else if (ev.startsWith('crush')) sound('boom')
          else if (ev === 'swap') sound('clink')
          else if (ev === 'clash') sound('clack')
          else if (ev === 'bump') sound('post')
          else if (ev === `dash${mine}`) sound('thwip')
          if (ev === `hit${mine}` || ev === `crush${mine}`) navigator.vibrate?.(80)
        }
        round.events.length = 0
      }
      if (l.start && round.t < want - 1) round.t = want // (the tab was asleep: don't play catch-up)
      // the round's decided and played out: settle it
      if (round.winner !== null && round.t >= round.overAt + AFTER && sent.current !== l.g) {
        sent.current = l.g
        const g = l.g
        const w = round.winner
        const how = w === -1 ? (round.t >= 45 ? 'time' : 'both') : round.players[1 - w].how ?? 'hit'
        session.move<ThrowLive>((cur) => settle(cur, g, w, how, st.need, Date.now())).catch(() => {})
      }
      // size the canvas to the board, sharp on any screen
      const w = c.clientWidth
      const dpr = Math.min(3, window.devicePixelRatio || 1)
      const px = Math.round(w * dpr)
      const py = Math.round((px * ROWS) / COLS)
      if (c.width !== px || c.height !== py) {
        c.width = px
        c.height = py
      }
      // draw part way between the last two ticks (how far into the next one we are), then put them back
      const a = Math.max(0, Math.min(1, 1 - (round.t - want) / DT))
      const es = ents()
      const after = es.map((e) => [e.x, e.y])
      es.forEach((e, i) => {
        const [bx, by] = before[i]
        // (a jump, like a throw leaving the hand, isn't blended)
        if (Math.hypot(e.x - bx, e.y - by) < 0.5) {
          e.x = bx + (e.x - bx) * a
          e.y = by + (e.y - by) * a
        }
      })
      draw(ctx, px, round, mine, aim.current, fx)
      es.forEach((e, i) => {
        e.x = after[i][0]
        e.y = after[i][1]
      })

      // the throw stick greys out while your boomerang's away
      show(round.players[mine])

      // the words over the board
      const t = l.start ? now - l.start : -FIRST_MS
      const p = round.players[mine]
      const g = round.rangs[mine]
      const count = t < 0 && !l.result ? Math.ceil(-t / 1000) : null
      const name = `Round ${l.g} · ${ARENAS[round.arena].name}`
      let status: string
      if (l.result) status = ''
      else if (count !== null || round.winner !== null) status = round.winner !== null && count === null ? '…' : name
      else if (!p.armed && g.state === 'down') status = 'Go and pick it up!'
      else if (!p.armed) status = 'Coming back · catch it'
      else if (!round.players[theirs].armed) status = `${oppName}’s empty-handed · get her`
      else status = name
      const next = { count, go: count === null && t >= 0 && t < 700 && !l.result, status, empty: !p.armed && count === null && round.winner === null && !l.result }
      setHud((h) => (h.count === next.count && h.go === next.go && h.status === next.status && h.empty === next.empty ? h : next))
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [round, mind, fx, mine, theirs, oppName, level, take, drop, show, aim, session, st.need, sound, showResults])

  // a round settled: the banner
  const [banner, setBanner] = useState<{ text: string; mine: boolean; n: number } | null>(null)
  const seen = useRef(live.last?.g ?? 0)
  useEffect(() => {
    const last = live.last
    if (!last || last.g === seen.current) return
    seen.current = last.g
    const iWon = last.winner === mine
    if (!live.result) sound(last.winner === -1 ? 'tick' : iWon ? 'findBig' : 'error')
    const text =
      last.winner === -1
        ? last.how === 'time'
          ? 'Time · nobody scores'
          : 'Both out · nobody scores'
        : iWon
          ? last.how === 'crush'
            ? `${oppName} got crushed`
            : `You got ${oppName}`
          : last.how === 'crush'
            ? 'Crushed!'
            : `${oppName} got you`
    const n = Date.now()
    setBanner({ text, mine: iWon, n })
    setTimeout(() => setBanner((x) => (x?.n === n ? null : x)), 2300)
  }, [live.last, live.result, mine, oppName, sound])

  /* ── screens ── */

  const card = (s: Seat) => <ScoreCard p={seats[s]} you={s === mine} value={live.wins[s]} meta={`First to ${st.need}`} />
  if (abandoned && !over) {
    return (
      <MatchEnded
        room={room}
        me={me}
        seats={seats}
        exit={exit}
        scoreboard={
          <>
            {card(0)}
            <span className="mt-ended__vs" aria-hidden="true">vs</span>
            {card(1)}
          </>
        }
      />
    )
  }
  if (showResults) return <Results room={room} me={me} st={st} seats={seats} exit={exit} />

  const { count, go, status, empty } = hud

  return (
    <main className="tb">
      <div className="mt-hud">
        {card(0)}
        <div className="tb-to">
          <span className="label">Round {live.g}</span>
          <span className="tb-to__arena">{ARENAS[arena].name}</span>
        </div>
        {card(1)}
      </div>
      <p className={`tb-status${empty ? ' tb-status--empty' : ''}`} role="status">
        {status || ' '}
      </p>
      {/* the whole screen takes your thumbs: the left half moves you, the right half throws */}
      <div className="tb-stage" {...deck.handlers} onContextMenu={(e) => e.preventDefault()}>
        <div ref={deck.pad} className="tb-pad" aria-hidden="true">
          <span>Move</span>
          <span>Dash</span>
          <span>Throw</span>
        </div>
      </div>
      {/* the sticks sit over everything, the board too, so you always see them under your thumbs */}
      {deck.sticks}
      <div ref={board} className="tb-board" data-ult-board>
        <canvas ref={canvas} className="tb-canvas" />
        {count !== null && !banner && (
          <div key={count} className="tb-count" aria-hidden="true">
            {count}
          </div>
        )}
        {go && (
          <div className="tb-count tb-count--go" aria-hidden="true">
            Go!
          </div>
        )}
        {banner && (
          <div key={banner.n} className={`tb-banner${banner.mine ? ' tb-banner--mine' : ''}`} aria-hidden="true">
            {banner.text}
          </div>
        )}
      </div>
    </main>
  )
}

/* ── Match results ──────────────────────────────────────────────────── */

function Results({ room, me, st, seats, exit }: { room: Room; me: Me; st: ThrowState; seats: [Seated | null, Seated | null]; exit: MatchExit }) {
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const l = st.live
  const winner = (l.result?.winner ?? (l.wins[0] >= l.wins[1] ? 0 : 1)) as Seat
  const iWon = winner === me.seat
  const opp = seats[me.seat === 0 ? 1 : 0]

  const cheered = useRef(false)
  useEffect(() => {
    if (iWon && !cheered.current) {
      cheered.current = true
      sound('findBig')
    }
  }, [iWon, sound])

  const ready = st.ready ?? {}
  const imReady = !!ready[me.id]
  const oppReady = !!(opp && ready[opp.id])
  const dealt = useRef(false)
  useEffect(() => {
    if (!me.isHost || dealt.current || !imReady || !oppReady) return
    dealt.current = true
    session.start({ ...initialThrowState(st.need, st.match + 1) })
  }, [session, me.isHost, imReady, oppReady, st.need, st.match])

  const names: [string, string] = [seats[0]?.name ?? 'You', seats[1]?.name ?? 'Ops']
  const rivalry = useRivalry(GAME, room, me, seats, winner, st.match, [[], []])
  const scoreLine = `${l.wins[0]} — ${l.wins[1]}`
  const card: CardInput = {
    game: 'Throwback',
    winner,
    scoreLine,
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: [0, 1].map((k) => ({ name: names[k], seat: k as 0 | 1, score: String(l.wins[k]), meta: 'rounds' })) as CardInput['players'],
    detail: { kind: 'rounds', rows: [] },
  }

  return (
    <EndScene
      game={GAME}
      winner={winner}
      party={iWon}
      title={iWon ? 'You win' : `${seats[winner]?.name ?? 'Ops'} wins`}
      cast={
          <>
            <ScoreCard p={seats[0]} you={me.seat === 0} value={l.wins[0]} meta="Rounds" />
            <ScoreCard p={seats[1]} you={me.seat === 1} value={l.wins[1]} meta="Rounds" />
          </>
        }
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={shareMessage('Throwback', GAME, names, winner, scoreLine)}
          oppName={opp?.name}
          imReady={imReady}
          oppReady={oppReady}
          oppGone={!session.bot && (room.status === 'abandoned' || !opp?.online)}
          onReady={() => {
            sound('tap')
            session.ready(me.id)
          }}
          onLeave={exit.now}
        />
      }
    />
  )
}
