import { ref as dbRef, set } from 'firebase/database'
import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react'
import { db } from '../../lib/firebase'
import { useServerOffset } from '../../lib/serverTime'
import { useSound } from '../../lib/sound'
import { useBeforeUnload } from '../../lib/useBeforeUnload'
import { load, save } from '../../lib/storage'
import { useScrollLock } from '../../lib/useScrollLock'
import type { MatchExit, Me } from '../../lobby/Lobby'
import { playersBySeat, roomPath, type Room } from '../../lobby/rooms'
import { EndScene } from '../../match/EndScene'
import { MatchEnded } from '../../match/MatchEnded'
import { pingMoments } from '../../match/moments'
import { ResultActions } from '../../match/ResultActions'
import { ScoreCard } from '../../match/ScoreCard'
import { useSession } from '../../match/session'
import { shareLink, shareMessage } from '../../match/share'
import type { CardInput } from '../../match/shareCard'
import type { Seated } from '../../match/types'
import { useHold } from '../../match/useHold'
import { useOpponentAway } from '../../match/useOpponentAway'
import { useRivalry } from '../../match/useRivalry'
import { POINTS, RESULT_MS, awardPoint, callOf, freshLive, nextGame, pointKey, serverOf, type Live, type Side, type Why } from '../pingpong/engine'
import { LATE, ON_TIME, mirror, opsPace, opsPlan, opsServeLane, plan, rebase, returnOf, timing, windowOf, type Flight, type Lane, type ShotMsg } from './engine'
import type { CourtView } from './board3d/scene'
import { Court as Court3D, type CourtProps } from './Court'
import { pongFeats } from './feats'
import { Scene, anyPlace, placeOf } from './scenes'
import orangeSheet from './sprites/player.webp'
import blueSheet from './sprites/player-blue.webp'
import '../../styles/pong.css'

const GAME = 'pong'
/** set once you've been through the practice (or skipped it) */
const PRACTICE_KEY = 'lvs_pong_practice'

/*
 * The practice, before your first match against Ops: she feeds you balls and nothing counts.
 * In the first three the ball waits on the ring until you do it; the last one is at real speed.
 */
interface Lesson {
  title: string
  say: string
  /** the side the ball comes to */
  to: Lane
  /** the ball waits for you, and a thumb shows how */
  waits: boolean
  /** slide this way */
  slide?: Lane
}
const LESSONS: Lesson[] = [
  { title: 'Tap', say: 'The letter that lights up is the side to tap. Wait for the ring to turn white, then tap there.', to: 1, waits: true },
  { title: 'Slide left', say: 'Now aim it. Tap, slide your thumb left, then lift.', to: 1, waits: true, slide: -1 },
  { title: 'Slide right', say: 'Same again, but slide right.', to: 1, waits: true, slide: 1 },
  { title: 'Real speed', say: 'This one won’t wait. Tap as the ring turns white, and slide if you like.', to: -1, waits: false },
]
/** goes at the last one before it lets you through anyway */
const TRIES = 3
const sideName = (l: Lane) => (l < 0 ? 'left' : 'right')
export const seriesLabel = (target: number) => (target === 1 ? 'Single game' : `Best of ${target * 2 - 1}`)

export interface PongState {
  /** games needed to win the match */
  target: number
  match: number
  live: Live & { shot?: ShotMsg }
  ready?: Record<string, boolean>
  /** the place the first game is played (see scenes.tsx); each game after moves on one */
  place?: number
}

export function initialPongState(target = 2, match = 1, place = anyPlace()): PongState {
  return { target, match, place, live: freshLive((match % 2 === 1 ? 0 : 1) as Side) }
}

/*
 * The scene, in units: 100 wide, H tall (a phone held upright). You (side 0) stand below the table,
 * Ops (side 1) above it, each on a left or right spot. The table sits in the middle, seen from above
 * and a little in front, with its net across the middle.
 */
const H = 178
const TABLE = { x0: 27, x1: 73, y0: 70, y1: 111 }
const NET_Y = (TABLE.y0 + TABLE.y1) / 2
/** where each end's player stands (feet), left and right */
const FEET_Y: Record<Side, number> = { 0: 132, 1: 60 }
const LANE_X = 21
const feetX = (lane: Lane) => 50 + lane * (50 - LANE_X)
/** where the ball meets each end's bat, and where it lands on each half */
const contactAt = (s: Side, lane: Lane) => ({ x: 50 + lane * 19, y: s === 0 ? 116 : 45 })
const bounceAt = (s: Side, lane: Lane) => ({ x: 50 + lane * 12, y: s === 0 ? 101 : 80 })

/** the poses on the sprite sheet: [row, column] */
type Pose = readonly [number, number]
const P = {
  ready: [0, 0],
  bounce: [0, 1],
  shuffleL: [0, 2],
  shuffleL2: [0, 3],
  shuffleR: [0, 4],
  shuffleR2: [0, 5],
  // on the right of the sheet's figure: wind-up, swing, contact, follow-through, stretch, recover
  right: [[1, 1], [1, 2], [1, 3], [1, 5]],
  rightStretch: [1, 4],
  left: [[2, 1], [2, 2], [2, 3], [2, 5]],
  leftStretch: [2, 4],
  toss: [3, 0],
  tossUp: [3, 1],
  smash: [3, 2],
  overhead: [3, 3],
  miss: [3, 4],
  sweat: [3, 5],
  dance: [4, 0],
  flex: [4, 1],
  jump: [4, 2],
  slump: [4, 3],
  kneel: [4, 4],
  curled: [4, 5],
} as const
const COLS = 6
const ROWS = 5
/** a cell on the sheet is 256×224 with the shadow's middle at (128, 210); the figure in it is drawn this tall in scene units */
const CELL_W = 43
const CELL_H = (CELL_W * 224) / 256
const FOOT = { x: 128 / 256, y: 210 / 224 }
/** the far player is drawn this much smaller (and mirrored): see .pong-fig--far */
const FAR = 0.9

/** a player on a spot swings on the table's side of them; for the far one the sheet is mirrored */
const sheetSide = (s: Side, lane: Lane) => (s === 0 ? -lane : lane) as Lane
/** where the bat is from their feet as they hit it, measured off the sheet */
function batFrom(s: Side, lane: Lane, smash: boolean) {
  const [x, y] = smash ? [-0.5, -28] : sheetSide(s, lane) > 0 ? [10.1, -22.5] : [-10.6, -11.9]
  return s === 0 ? { x, y } : { x: -x * FAR, y: y * FAR }
}
/** how far a player steps to meet the ball */
const STEP = { x: 10, y: 11 }
const clamp = (v: number, by: number) => Math.max(-by, Math.min(by, v))
/** a smash stops everything this long */
const PUNCH_MS = 80
/** as you smash, the ball waits on your bat this long at most for a flick to aim it (lifting your thumb lets it go) */
const AIM_MS = 170
/** how far a flick has to go (px) */
const FLICK = 14
/**
 * The moment the other player hits it, the view slides this far (scene units) towards the side it's coming to, and how gently (ms).
 * Kept small: you tap a half of the screen, so the ball has to stay well clear of the middle */
const LEAN = 5
const LEAN_EASE = 120
/** what's far off behind the table moves only this much of it */
const LEAN_FAR = 0.45
/** the rally counter shows from this many shots; the crowd wakes up, then goes wild */
const COUNT_FROM = 4
const LIVELY = 6
const WILD = 12

export type Act =
  | { kind: 'idle' }
  | { kind: 'serve' }
  | { kind: 'swing'; side: Lane; at: number; smash: boolean }
  | { kind: 'stretch'; side: Lane; at: number }
  | { kind: 'sweat' }
  | { kind: 'point'; won: boolean; game: boolean; final: boolean }

/** the pose for what a player is doing, `side` being the side of the screen it's on */
function poseOf(act: Act, t: number, s: Side): Pose {
  const swing = (lane: Lane) => (sheetSide(s, lane) > 0 ? P.right : P.left)
  switch (act.kind) {
    case 'idle':
      return Math.floor(t / 420) % 2 ? P.bounce : P.ready
    case 'serve':
      return Math.floor(t / 520) % 2 ? P.tossUp : P.toss
    case 'swing': {
      const e = t - act.at
      if (act.smash) return e < 240 ? P.smash : e < 380 ? P.overhead : e < 520 ? swing(act.side)[3] : P.ready
      // the bat's on the ball the moment it's hit, then it swings through
      const f = swing(act.side)
      return e < 170 ? f[2] : e < 380 ? f[3] : P.ready
    }
    case 'stretch': {
      const e = t - act.at
      return e < 520 ? (sheetSide(s, act.side) > 0 ? P.rightStretch : P.leftStretch) : P.miss
    }
    case 'sweat':
      return P.sweat
    case 'point':
      if (act.final) return act.won ? (Math.floor(t / 380) % 2 ? P.flex : P.jump) : P.curled
      if (act.game) return act.won ? (Math.floor(t / 380) % 2 ? P.flex : P.dance) : P.kneel
      return act.won ? P.dance : P.slump
  }
}

/** where a shot left the bat: across the floor and how high */
interface Spot {
  x: number
  y: number
  z: number
}

/** where the ball is: across the floor (x, y) and how high it is (z), in scene units */
function ballAt(f: Flight, t: number, from: Spot | null): Spot {
  const recv = (1 - f.by) as Side
  const a = from ?? { ...contactAt(f.by, f.from), z: 0 }
  const end = contactAt(recv, f.to)
  let b = bounceAt(recv, f.to)
  if (f.fault === 'net') b = { x: (a.x + b.x) / 2, y: NET_Y }
  // long: it flies right over the other half and lands off the end
  if (f.fault === 'long') b = { x: b.x + f.to * 6, y: recv === 0 ? TABLE.y1 + 14 : TABLE.y0 - 14 }
  const lift = f.smash ? 5 : f.serve ? 9 : 13
  if (t <= f.tb) {
    const u = Math.max(0, (t - f.t0) / (f.tb - f.t0))
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z * (1 - u) + 4 * lift * u * (1 - u) + (f.fault === 'net' ? 3 * u : 0) }
  }
  if (f.fault === 'net') {
    // it drops off the net
    const u = Math.min(1, (t - f.tb) / 260)
    return { x: b.x, y: b.y + (f.by === 0 ? 1.5 : -1.5) * u, z: 3 * (1 - u * u) }
  }
  if (f.fault === 'long') {
    const u = Math.min(1, (t - f.tb) / 240)
    return { x: b.x, y: b.y, z: 3 * Math.sin(Math.PI * u) }
  }
  // after the bounce, on to the bat (and on past it, if nobody gets there)
  const u = (t - f.tb) / (f.t1 - f.tb)
  return { x: b.x + (end.x - b.x) * u, y: b.y + (end.y - b.y) * u, z: Math.max(0, 4 * 5 * u * (1 - u)) }
}

const WHY_SAID: Record<Why, string> = { miss: 'Missed it', net: 'Into the net', long: 'Long', wide: 'Wide', winner: 'Winner' }
const poss = (n: string) => (n.endsWith('s') ? `${n}’` : `${n}’s`)

export type Phase = 'idle' | 'serve-me' | 'serve-them' | 'rally' | 'point'

/** `court`: what draws the table (the test page plays it by itself, or leaves it out to see the flat one) */
export function PongMatch({ room, me, exit, court: Court = Court3D }: { room: Room; me: Me; exit: MatchExit; court?: ComponentType<CourtProps> | null }) {
  const st = room.state as unknown as PongState
  const live = st.live
  const session = useSession(GAME, room.code)
  const vsOps = !!session.bot
  const online = !session.local && !vsOps
  const level = session.level ?? 'medium'
  /** the ring and the lit side are for learning: easy Ops only */
  const assists = vsOps && level === 'easy'
  const { play: sound } = useSound()
  /** whether the 3D table's up, still coming, or can't be drawn here (the flat one shows) */
  const [table, setTable] = useState<'coming' | '3d' | 'flat'>(Court ? 'coming' : 'flat')
  const tableRef = useRef(table)
  tableRef.current = table
  const seats = playersBySeat(room)
  // you're always at the near end (side 0); seat 1 online sees the table turned round
  const flip = me.seat === 1
  const seatOf = useCallback((s: Side): Side => (flip ? ((1 - s) as Side) : s), [flip])
  const opp = seats[seatOf(1)]
  const oppName = opp?.name ?? 'Ops'

  const seriesOver = live.games[0] >= st.target || live.games[1] >= st.target
  const showResults = useHold(seriesOver, RESULT_MS)
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !seriesOver
  useBeforeUnload(inMatch)
  useScrollLock(inMatch)
  const awaySecs = useOpponentAway(GAME, room.code, online ? opp : null, inMatch)
  const offset = useServerOffset()
  const offsetRef = useRef(offset)
  offsetRef.current = offset

  const liveRef = useRef(live)
  liveRef.current = live
  // the rally lives here, outside React, on a clock that only runs while the page is showing
  const rally = useRef({
    phase: 'idle' as Phase,
    clock: 0,
    flight: null as Flight | null,
    serveAt: 0,
    /** each end's spot, where its player is drawn (sliding there), and what they're doing */
    lane: [-1, 1] as [Lane, Lane],
    x: [feetX(-1), feetX(1)] as [number, number],
    act: [{ kind: 'idle' }, { kind: 'idle' }] as [Act, Act],
    /** how far each has stepped off their spot to meet the ball (it fades away after) */
    step: [{ x: 0, y: 0 }, { x: 0, y: 0 }],
    /** where the ball in the air left the bat */
    from: null as Spot | null,
    /** a smash just landed on the bat: everything holds until this (real time) */
    hold: 0,
    /** your smash, waiting on the bat for a flick: which finger, where it came down, until when (real time) */
    aim: null as { flight: Flight; side: Lane; pointer: number; x: number; until: number } | null,
    /** which way your smashes have gone (true: straight), for Ops to read */
    habit: [] as boolean[],
    /** shots in the rally that just ended */
    long: 0,
    /** a tap that hit nothing: no swinging again until this */
    cool: 0,
    /** a ball you let past: you never tapped, or tapped the wrong side (for the banner) */
    missed: null as 'late' | 'wrong' | null,
    wrongAt: null as Flight | null,
    /** Ops' answer to the ball heading her way */
    ops: null as ReturnType<typeof opsPlan> | null,
    bounced: null as Flight | null,
    /** online: the other phone's latest shot, waiting to be played here */
    inbox: null as ShotMsg | null,
    /** which practice ball you're on; null in a match */
    lesson: null as number | null,
    /** practice: when the next ball comes, and goes you've had at this one */
    feedAt: 0,
    tries: 0,
    /** how far the view has slid (scene units) */
    lean: 0,
    /** where the ball has just been, for the line behind it */
    trail: [] as { x: number; y: number }[],
  })
  const ballEl = useRef<HTMLDivElement>(null)
  const shadowEl = useRef<HTMLDivElement>(null)
  const trailEl = useRef<SVGPolylineElement>(null)
  const ringEl = useRef<SVGCircleElement>(null)
  const sideEls = useRef<(HTMLSpanElement | null)[]>([null, null])
  const figEls = useRef<(HTMLDivElement | null)[]>([null, null])
  const stageEl = useRef<HTMLDivElement>(null)
  const worldEl = useRef<HTMLDivElement>(null)
  const countEl = useRef<HTMLDivElement>(null)
  /** how your last hit was timed */
  const [call, setCall] = useState<{ n: number; text: string; lane: Lane; bad: boolean } | null>(null)
  const [prompt, setPrompt] = useState('')
  const [banner, setBanner] = useState<{ text: string; mine: boolean; n: number } | null>(null)
  const [pow, setPow] = useState<{ n: number; mine: boolean; aimed: boolean } | null>(null)
  const [hint, setHint] = useState(true)
  /** the practice ball you're on; LESSONS.length once it's done; null in a match */
  const [lesson, setLesson] = useState<number | null>(() => (vsOps && load(PRACTICE_KEY) !== 'seen' ? 0 : null))
  /** what to put right, after a practice ball that didn't work */
  const [note, setNote] = useState('')
  const thumbEl = useRef<HTMLDivElement>(null)
  rally.current.lesson = lesson
  /** the ring and the lit side are on */
  const guided = assists || lesson !== null

  const nextServe = useCallback(() => {
    const l = liveRef.current
    const r = rally.current
    if (r.lesson !== null) return
    r.flight = null
    r.ops = null
    r.trail = []
    r.from = null
    r.aim = null
    r.long = 0
    if (countEl.current) countEl.current.style.opacity = '0'
    if (stageEl.current) stageEl.current.dataset.mood = 'calm'
    if (l.result) {
      r.phase = 'idle'
      return
    }
    r.act = [{ kind: 'idle' }, { kind: 'idle' }]
    if (seatOf(serverOf(l)) === 0) {
      r.phase = 'serve-me'
      r.act[0] = { kind: 'serve' }
      setPrompt('Your serve · tap a side')
    } else {
      r.phase = 'serve-them'
      r.act[1] = { kind: 'serve' }
      // Ops serves after a moment; a friend's serve arrives as a message
      r.serveAt = r.clock + 900
      setPrompt(`${oppName} to serve`)
    }
  }, [oppName, seatOf])

  const point = useCallback(
    (winner: Side, why: Why, hits: number) => {
      const r = rally.current
      if (r.phase === 'point') return
      r.phase = 'point'
      setPrompt('')
      const key = pointKey(liveRef.current)
      session.move<Live>((cur) => (pointKey(cur) === key ? awardPoint(cur, seatOf(winner), why, st.target, hits) : undefined)).catch(() => {})
    },
    [session, st.target, seatOf],
  )

  // a point went in: the banner, both players react, then the next serve
  const pointSeen = useRef(`${live.game}:${live.last?.n ?? 0}`)
  useEffect(() => {
    const key = `${live.game}:${live.last?.n ?? 0}`
    if (key === pointSeen.current || !live.last) return
    pointSeen.current = key
    const r = rally.current
    r.phase = 'point'
    r.inbox = r.inbox && r.inbox.pt === pointKey(live) ? r.inbox : null
    const { why } = live.last
    const mine = seatOf(live.last.winner) === 0
    const game = !!live.result
    const final = !!live.result?.final
    r.act = [
      { kind: 'point', won: mine, game, final },
      { kind: 'point', won: !mine, game, final },
    ]
    sound(mine ? 'find' : 'error')
    // a good long rally gets a cheer, whoever won it
    if (r.long >= LIVELY) sound('roar')
    if (stageEl.current) stageEl.current.dataset.mood = r.long >= LIVELY ? 'wild' : 'lively'
    const n = Date.now()
    const yours = why === 'miss' && r.missed ? (r.missed === 'wrong' ? 'Wrong side' : assists ? 'Too late · tap as it reaches the ring' : 'Too late') : WHY_SAID[why]
    r.missed = null
    const text = mine ? `Your point · ${why === 'miss' || why === 'winner' ? `${oppName} missed it` : `${oppName}: ${WHY_SAID[why].toLowerCase()}`}` : `${poss(oppName)} point · ${yours}`
    setBanner({ text, mine, n })
    setPrompt('')
    setTimeout(() => {
      setBanner((b) => (b?.n === n ? null : b))
      // (after the last point nextServe just stands the rally down, ready for a rematch)
      if (rally.current.phase === 'point') nextServe()
    }, 1100)
  }, [live, oppName, sound, nextServe, seatOf, assists])

  // a new game (or a fresh match): get the first serve ready
  useEffect(() => {
    if (!live.result && rally.current.phase === 'idle') nextServe()
  }, [live.game, live.result, st.match, nextServe])

  // a finished game: pause, then the next one (the match ends on the results screen)
  useEffect(() => {
    if (!live.result || live.result.final) return
    const finished = live.game
    const t = setTimeout(() => session.move<Live>((cur) => nextGame(cur, finished)).catch(() => {}), RESULT_MS)
    return () => clearTimeout(t)
  }, [session, live.result, live.game])
  useEffect(() => {
    if (!live.result) return
    const w = live.result.winner
    const [hi, lo] = [live.points[w], live.points[1 - w]]
    setPrompt(live.result.final ? '' : `Game · ${seatOf(w) === 0 ? 'you' : oppName} ${hi}–${lo}${lo === 0 ? ' raw' : ''}`)
  }, [live.result, live.points, oppName, seatOf])

  // online: the other phone's shot comes in, to be played on the next frame
  const shotSeen = useRef(live.shot?.id)
  useEffect(() => {
    const s = live.shot
    if (!online || !s || s.id === shotSeen.current) return
    shotSeen.current = s.id
    if (s.by !== me.seat) rally.current.inbox = s
  }, [online, live.shot, me.seat])

  /** online: your shot goes to the other phone (in seat 0's view, its times counted from the hit) */
  const send = useCallback(
    (f: Flight) => {
      const w = flip ? mirror(f) : f
      const rel: Flight = { ...w, t0: 0, tb: w.tb - w.t0, t1: w.t1 - w.t0 }
      const msg: ShotMsg = { id: Math.random().toString(36).slice(2, 10), by: me.seat as Side, at: Date.now() + offsetRef.current, pt: pointKey(liveRef.current), f: rel }
      shotSeen.current = msg.id
      set(dbRef(db, `${roomPath(GAME, room.code)}/state/live/shot`), msg).catch(() => {})
    },
    [flip, me.seat, room.code],
  )

  /**
   * A player hits it: they step to where the ball is so the bat's on it, and the shot leaves from the bat.
   * (Only how it looks: the flight and its times are the engine's.)
   */
  const strike = useCallback((s: Side, side: Lane, smash: boolean) => {
    const r = rally.current
    const t = r.clock
    const ball = r.flight && r.flight.by !== s ? ballAt(r.flight, t, r.from) : null
    const off = batFrom(s, side, smash)
    const bat = { x: feetX(side) + off.x, y: FEET_Y[s] + off.y }
    const step = ball ? { x: clamp(ball.x - bat.x, STEP.x), y: clamp(ball.y - ball.z - bat.y, STEP.y) } : { x: 0, y: 0 }
    const y = bat.y + step.y
    const floor = Math.max(y, ball?.y ?? contactAt(s, side).y)
    r.lane[s] = side
    r.step[s] = step
    r.from = { x: bat.x + step.x, y: floor, z: floor - y }
    r.act[s] = { kind: 'swing', side, at: t, smash }
  }, [])

  /** a shot goes off: its flight, Ops' answer if it's heading her way, the sound */
  const launch = useCallback(
    (f: Flight, aimed = false) => {
      const r = rally.current
      r.flight = f
      r.bounced = null
      r.phase = 'rally'
      r.long = f.hits
      if (stageEl.current) stageEl.current.dataset.mood = f.hits >= WILD ? 'wild' : f.hits >= LIVELY ? 'lively' : 'calm'
      const count = countEl.current
      if (count) {
        const on = f.hits >= COUNT_FROM && !f.fault
        if (on) {
          count.textContent = String(f.hits)
          count.style.setProperty('--k', String(Math.min(1, f.hits / 24)))
          count.classList.toggle('pong-count--hot', f.hits >= WILD)
          count.animate([{ scale: 1.35 }, { scale: 1 }], { duration: 180, easing: 'ease-out' })
        }
        count.style.opacity = on ? '1' : '0'
      }
      r.ops = vsOps && f.by === 0 && !f.fault ? opsPlan(level, f, r.habit) : null
      if (f.by === 0 && f.smash) r.habit = [...r.habit.slice(-3), f.from === f.to]
      if (f.by === 0) {
        if (online) send(f)
        // the other player heads for the ball's side as soon as it's hit (and sweats at a smash)
        if (!f.fault) r.lane[1] = f.to
        if (f.smash) r.act[1] = { kind: 'sweat' }
      }
      sound(f.smash ? 'smash' : 'pong')
      if (f.smash) {
        r.hold = performance.now() + PUNCH_MS
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
          const d = f.by === 0 ? -1 : 1
          worldEl.current?.animate([{ translate: '0 0' }, { translate: `3px ${7 * d}px` }, { translate: `-4px ${-4 * d}px` }, { translate: `2px ${2 * d}px` }, { translate: '0 0' }], { duration: 260 })
        }
        const n = Date.now()
        setPow({ n, mine: f.by === 0, aimed })
        setTimeout(() => setPow((p) => (p?.n === n ? null : p)), 700)
      }
    },
    [level, sound, vsOps, online, send],
  )

  /** your smash goes: the way you flicked, or across */
  const release = useCallback(
    (to?: Lane) => {
      const r = rally.current
      const a = r.aim
      if (!a) return
      r.aim = null
      const want = r.lesson === null ? undefined : LESSONS[r.lesson]?.slide
      const went = to ?? (a.pointer < 0 ? ((-a.side) as Lane) : undefined)
      if (want && went !== want) {
        // practice: the ball's still there, so have another go
        setNote(went ? `Other way: slide ${sideName(want)}.` : `That was a tap. Keep your thumb down, slide ${sideName(want)}, then lift.`)
        r.act[0] = { kind: 'idle' }
        return
      }
      launch(plan(0, a.side, to ?? ((-a.side) as Lane), r.clock, a.flight.hits + 1, { smash: true }), !!to)
    },
    [launch],
  )

  /** a tap on a side of the screen: serve to it, or swing at a ball coming to it */
  const tap = useCallback(
    (side: Lane, finger?: { id: number; x: number }, keyAim?: Lane) => {
      const r = rally.current
      const t = r.clock
      if (r.aim) return
      const drill = r.lesson === null ? null : LESSONS[r.lesson]
      if (r.phase === 'serve-me') {
        r.flight = null
        strike(0, r.lane[0], false)
        setPrompt('')
        launch(plan(0, r.lane[0], side, t, 1, { serve: true }))
        return
      }
      if (r.phase !== 'rally' || t < r.cool) return
      const f = r.flight
      r.lane[0] = side
      const coming = f && f.by === 1 && !f.fault ? f : null
      const d = coming ? timing(coming, t) : null
      if (drill?.waits && coming) {
        if (d === null || d < -ON_TIME) return setNote('Not yet: wait for the ring to turn white.')
        if (side !== coming.to) return setNote(`Other side: tap the ${sideName(coming.to)} half, where the letter is lit.`)
      }
      if (coming && d !== null && side === coming.to) {
        const ret = returnOf(d, side)
        strike(0, side, ret.smash)
        setHint(false)
        // how it was timed (a smash says so itself)
        const n = Date.now()
        const when = d < 0 ? 'early' : 'late'
        setCall(ret.smash ? null : { n, lane: side, bad: !!ret.fault, text: ret.fault ? `Too ${when}!` : `${d < 0 ? 'Early' : 'Late'} · ${d < 0 ? 'across' : 'straight'}` })
        setTimeout(() => setCall((c) => (c?.n === n ? null : c)), 750)
        if (ret.smash) {
          // it's on the bat: a flick picks the side (keys have already said)
          r.aim = { flight: coming, side, pointer: finger?.id ?? -1, x: finger?.x ?? 0, until: performance.now() + (drill?.slide ? 4000 : AIM_MS) }
          if (!finger) release(keyAim)
          return
        }
        launch(plan(0, side, ret.to, t, coming.hits + 1, { fault: ret.fault }))
        return
      }
      // before the bounce (or with nothing coming) a tap just steps you over to that side, free
      if (!coming || t < coming.tb) return
      // the wrong side while it's there to hit: a swing at nothing, and it costs a moment
      r.act[0] = { kind: 'swing', side, at: t, smash: false }
      r.wrongAt = coming
      r.cool = t + 150
    },
    [launch, strike, release],
  )

  // keys on a computer: left and right arrows (or A and D); holding down (or S) sends a smash straight
  useEffect(() => {
    let down = false
    const isDown = (e: KeyboardEvent) => e.key === 'ArrowDown' || e.key === 's'
    const onKey = (e: KeyboardEvent) => {
      if (isDown(e)) down = true
      if (e.repeat) return
      const side = e.key === 'ArrowLeft' || e.key === 'a' ? -1 : e.key === 'ArrowRight' || e.key === 'd' ? 1 : null
      if (side) tap(side, undefined, down ? side : undefined)
    }
    const onUp = (e: KeyboardEvent) => {
      if (isDown(e)) down = false
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onUp)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onUp)
    }
  }, [tap])

  // the frame loop: Ops plays, the ball flies, points are judged, everyone is drawn
  useEffect(() => {
    if (showResults) return
    let raf = 0
    let last = performance.now()
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (rally.current.aim && now >= rally.current.aim.until) release()
      // (against Ops nothing starts until there's a table to see it on)
      const dt = rally.current.aim || now < rally.current.hold || (vsOps && tableRef.current === 'coming') ? 0 : Math.min(50, now - last)
      last = now
      const r = rally.current
      r.clock += dt
      const drill = r.lesson === null ? null : LESSONS[r.lesson]
      // a practice ball waits on the ring for you
      const waiting = !!drill?.waits && r.phase === 'rally' && r.flight?.by === 1 && r.clock >= r.flight.t1
      if (waiting) r.clock = r.flight!.t1
      if (thumbEl.current) thumbEl.current.style.visibility = waiting && !r.aim ? 'visible' : 'hidden'
      const t = r.clock

      if (drill && r.phase === 'idle' && t >= r.feedAt) {
        strike(1, r.lane[1], false)
        launch(plan(1, r.lane[1], drill.to, t, 1))
      }

      if (vsOps && r.phase === 'serve-them' && t >= r.serveAt) {
        r.flight = null
        strike(1, r.lane[1], false)
        launch(plan(1, r.lane[1], opsServeLane(), t, 1, { serve: true, pace: opsPace(level) }))
        setPrompt('')
      }

      // online: the other phone's shot (or serve) for this point starts flying here
      const msg = r.inbox
      if (msg && msg.pt === pointKey(liveRef.current) && (r.phase === 'serve-them' || (r.phase === 'rally' && r.flight?.by === 0))) {
        r.inbox = null
        const mine = flip ? mirror(msg.f) : msg.f
        const late = Math.max(0, Math.min(1500, Date.now() + offsetRef.current - msg.at))
        const g = rebase(mine, t, late)
        strike(1, g.from, g.smash)
        launch(g)
        setPrompt('')
      }

      const f = r.flight
      if (drill && r.phase === 'rally' && f) {
        // practice: nothing's scored. Your ball lands and the next one comes, or you go again
        const missed = f.by === 1 && t >= f.t1 + windowOf(f) * LATE
        if (missed || (f.by === 0 && t >= f.t1 + (f.fault ? 0 : 250))) {
          r.phase = 'idle'
          r.flight = null
          r.feedAt = t + 700
          r.act = [{ kind: 'idle' }, { kind: 'idle' }]
          r.tries++
          if (f.smash || r.tries >= TRIES) {
            r.tries = 0
            setNote('')
            setLesson((l) => (l === null ? null : l + 1))
          } else setNote(missed ? 'Missed it. Tap the lit side as the ring turns white.' : `A bit ${f.from === f.to ? 'late: tap sooner' : 'early: wait for white'}. Try again.`)
        } else if (t >= f.tb && r.bounced !== f && !f.fault) {
          r.bounced = f
          sound('ping')
        }
      } else if (r.phase === 'rally' && f) {
        if (t >= f.tb && r.bounced !== f && !f.fault) {
          r.bounced = f
          sound('ping')
        }
        const recv = (1 - f.by) as Side
        // only the phone the ball is heading to judges it (vs Ops, this phone judges both ends)
        if (f.fault && t >= f.tb + 260) {
          if (vsOps || recv === 0) point(recv, f.fault, f.hits)
        } else if (vsOps && !f.fault && recv === 1) {
          const ops = r.ops
          const w = windowOf(f)
          if (ops && ops !== 'miss' && 'd' in ops && t >= f.t1 + ops.d * w) {
            const ret = returnOf(ops.d, f.to, () => 1)
            if (ret.smash && ops.straight) ret.to = f.to
            strike(1, f.to, ret.smash)
            launch(plan(1, f.to, ret.to, t, f.hits + 1, { smash: ret.smash, pace: opsPace(level) }))
          } else if (ops && ops !== 'miss' && 'swingFault' in ops && t >= f.t1) {
            strike(1, f.to, false)
            launch(plan(1, f.to, (-f.to) as Lane, t, f.hits + 1, { fault: ops.swingFault }))
          } else if (ops === 'miss' && t >= f.t1 - w * 0.3 && r.act[1].kind !== 'stretch') {
            r.act[1] = { kind: 'stretch', side: f.to, at: t }
          } else if (ops === 'miss' && t >= f.t1 + w * LATE) point(0, 'miss', f.hits)
        } else if (!f.fault && recv === 0 && t >= f.t1 + windowOf(f) * LATE) {
          r.act[0] = { kind: 'stretch', side: f.to, at: t }
          r.missed = r.wrongAt === f ? 'wrong' : 'late'
          point(1, 'miss', f.hits)
        }
      }

      // the players slide to their spots
      for (const s of [0, 1] as Side[]) {
        const target = feetX(r.lane[s])
        const gap = target - r.x[s]
        const act = r.act[s]
        const swinging = act.kind === 'swing'
        // (mid-swing they get there at once: the ball's already on the bat)
        r.x[s] += gap * Math.min(1, dt / (swinging ? 16 : s === 0 ? 55 : level === 'easy' ? 110 : 80))
        const step = r.step[s]
        if (act.kind !== 'swing' || t - act.at > 170) {
          const k = Math.exp(-dt / 90)
          step.x *= k
          step.y *= k
        }
        // a ball on its way to them has bounced (or is about to): the bat goes back
        const back = act.kind === 'idle' && r.phase === 'rally' && !!f && f.by !== s && !f.fault && f.to === r.lane[s] && t > f.tb - 160
        const el = figEls.current[s]
        if (!el) continue
        const sliding = Math.abs(gap) > 4 && (r.act[s].kind === 'idle' || r.act[s].kind === 'serve')
        const pose: Pose = sliding
          ? gap < 0
            ? Math.floor(t / 110) % 2 ? P.shuffleL : P.shuffleL2
            : Math.floor(t / 110) % 2 ? P.shuffleR : P.shuffleR2
          : back
            ? (sheetSide(s, r.lane[s]) > 0 ? P.right : P.left)[0]
            : poseOf(r.act[s], t, s)
        // a swing that's done settles back to ready
        if (r.act[s].kind === 'swing' && t - (r.act[s] as { at: number }).at > 520) r.act[s] = { kind: 'idle' }
        el.style.backgroundPosition = `${(pose[1] / (COLS - 1)) * 100}% ${(pose[0] / (ROWS - 1)) * 100}%`
        el.style.left = `${r.x[s] + step.x - CELL_W * FOOT.x}%`
        el.style.top = `${((FEET_Y[s] + step.y - CELL_H * FOOT.y) / H) * 100}%`
      }

      // the ring where a ball coming at you will reach your bat: it closes in as the ball comes,
      // opens (solid) once you can hit it and lights up when it's right on time; that side's letter lights too
      const coming = guided && r.phase === 'rally' && f && f.by === 1 && !f.fault && t <= f.t1 + windowOf(f) * LATE ? f : null
      const ring = ringEl.current
      if (ring) {
        if (!coming) ring.style.opacity = '0'
        else {
          const c = contactAt(0, coming.to)
          const u = Math.max(0, Math.min(1, (coming.t1 - t) / (coming.t1 - coming.t0)))
          ring.setAttribute('cx', String(c.x))
          ring.setAttribute('cy', String(c.y))
          ring.setAttribute('r', (2.6 + 11 * u).toFixed(2))
          ring.style.opacity = '1'
          const d = timing(coming, t)
          ring.classList.toggle('pong-ring--open', d !== null)
          ring.classList.toggle('pong-ring--now', d !== null && Math.abs(d) <= ON_TIME)
        }
      }
      sideEls.current.forEach((el, i) => el?.classList.toggle('pong-side--on', !!coming && coming.to === (i === 0 ? -1 : 1)))

      // the view leans to the side the ball's coming to, from the moment it's hit, then settles back
      const lean = r.phase === 'rally' && f?.by === 1 && !still.matches ? -f.to * LEAN : 0
      if (r.lean !== lean) {
        r.lean += (lean - r.lean) * (1 - Math.exp(-dt / LEAN_EASE))
        if (Math.abs(lean - r.lean) < 0.02) r.lean = lean
        const world = worldEl.current
        if (world) {
          world.style.transform = `translateX(${r.lean}%)`
          for (const el of world.querySelectorAll<SVGElement>('.pong-place--back, .pong-place--moving')) el.style.translate = `${-r.lean * (1 - LEAN_FAR)}% 0`
        }
      }

      // the ball, its shadow and the line it leaves
      const ball = ballEl.current
      const shadow = shadowEl.current
      const show = r.phase === 'rally' || r.phase === 'point' ? f : null
      if (ball && shadow) {
        if (!show || t > show.t1 + 600) {
          ball.style.opacity = '0'
          shadow.style.opacity = '0'
          r.trail = []
        } else {
          const p = ballAt(show, Math.min(t, show.t1 + 600), r.from)
          ball.style.opacity = '1'
          ball.style.left = `${p.x}%`
          ball.style.top = `${((p.y - p.z) / H) * 100}%`
          // nearer is bigger
          ball.style.scale = String(0.8 + 0.3 * Math.max(0, Math.min(1, (p.y - 45) / 71)))
          ball.classList.toggle('pong-ball--hot', show.smash)
          shadow.style.opacity = '1'
          shadow.style.left = `${p.x}%`
          shadow.style.top = `${(p.y / H) * 100}%`
          r.trail.push({ x: p.x, y: p.y - p.z })
          if (r.trail.length > 9) r.trail.shift()
        }
        trailEl.current?.setAttribute('points', r.trail.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' '))
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [showResults, launch, strike, release, point, sound, level, vsOps, flip, guided])

  /** the practice is over (or skipped): on to the match */
  const endPractice = () => {
    save(PRACTICE_KEY, 'seen')
    const r = rally.current
    r.lesson = null
    r.habit = []
    r.aim = null
    r.phase = 'idle'
    setLesson(null)
    setNote('')
    nextServe()
  }
  const startPractice = () => {
    const r = rally.current
    r.phase = 'idle'
    r.flight = null
    r.tries = 0
    r.feedAt = r.clock + 500
    r.act = [{ kind: 'idle' }, { kind: 'idle' }]
    setPrompt('')
    setLesson(0)
  }

  /* ── screens ── */

  const server = live.result ? null : serverOf(live)
  const card = (s: Side) => <ScoreCard p={seats[s]} you={s === me.seat} turn={server === s} value={live.points[s]} meta={`Games ${live.games[s]} · first to ${st.target}`} />

  if (abandoned && !seriesOver) {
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

  const figure = (s: Side) => (
    <div
      ref={(el) => void (figEls.current[s] = el)}
      className={`pong-fig pong-fig--${s === 0 ? 'near' : 'far'}`}
      style={{
        backgroundImage: `url(${seatOf(s) === 0 ? orangeSheet : blueSheet})`,
        top: `${((FEET_Y[s] - CELL_H * FOOT.y) / H) * 100}%`,
        width: `${CELL_W}%`,
      }}
      aria-hidden="true"
    />
  )

  const place = placeOf(st.place, live.game)
  /** everything the 3D table draws from */
  const readCourt = (): CourtView => {
    const r = rally.current
    const f = r.flight
    const t = r.clock
    const coming = guided && r.phase === 'rally' && f && f.by === 1 && !f.fault && t <= f.t1 + windowOf(f) * LATE ? f : null
    const d = coming && timing(coming, t)
    return {
      t,
      phase: r.phase,
      flight: f,
      lane: r.lane,
      act: r.act,
      ring: coming && { to: coming.to, left: Math.max(0, Math.min(1, (coming.t1 - t) / (coming.t1 - coming.t0))), open: d !== null, now: d !== null && Math.abs(d) <= ON_TIME },
      hits: r.long,
      mood: (stageEl.current?.dataset.mood ?? 'calm') as CourtView['mood'],
    }
  }
  /** before your first serve against Ops, the practice is there to do again (the hint waits its turn) */
  const canPractise = vsOps && lesson === null && live.game === 1 && !live.last && prompt.startsWith('Your serve')

  // (in practice the instructions say it themselves)
  const said = call && lesson === null && (
    <div key={call.n} className={`pong-call${call.bad ? ' pong-call--bad' : ''}`} style={{ left: `${50 + call.lane * 25}%` }} aria-hidden="true">
      {call.text}
    </div>
  )

  /** the table drawn flat, for a phone that can't draw it in 3D */
  const world = (
    <div ref={worldEl} className="pong-world" style={{ aspectRatio: `100 / ${H}` }} data-ult-board>
      <Scene place={place} />
      <div ref={countEl} className="pong-count" style={{ opacity: 0 }} aria-hidden="true" />
      <span ref={(el) => void (sideEls.current[0] = el)} className="pong-side pong-side--l" aria-hidden="true">L</span>
      <span ref={(el) => void (sideEls.current[1] = el)} className="pong-side pong-side--r" aria-hidden="true">R</span>
      {figure(1)}
      <svg className="pong-scene" viewBox={`0 0 100 ${H}`} aria-label="The table">
        <Table />
        <polyline ref={trailEl} className="pong-trail" points="" />
        <circle ref={ringEl} className="pong-ring" r="3" style={{ opacity: 0 }} />
      </svg>
      <div ref={shadowEl} className="pong-shadow" style={{ opacity: 0 }} />
      {figure(0)}
      <div ref={ballEl} className="pong-ball" style={{ opacity: 0 }} />
      {table === 'flat' && said}
    </div>
  )

  return (
    <main className="pong">
      {/* nothing is scored in practice, so its instructions take the scores' place, clear of the court */}
      {lesson !== null && lesson < LESSONS.length ? (
        <div className="pong-lesson">
          <div className="pong-lesson__top">
            <b>
              Practice {lesson + 1} of {LESSONS.length} · {LESSONS[lesson].title}
            </b>
            <button type="button" onClick={endPractice}>
              Skip
            </button>
          </div>
          <p role="status" className={note ? 'pong-lesson__note' : undefined}>
            {note || LESSONS[lesson].say}
          </p>
          {LESSONS[lesson].slide && <p className="pong-lesson__keys">On a keyboard: {LESSONS[lesson].slide === LESSONS[lesson].to ? 'hold ↓ and press →' : 'just press →'}</p>}
        </div>
      ) : (
        <div className="mt-hud">
          {card(0)}
          <div className="pong-game">
            <span className="label">Game {live.game}</span>
            <span className="pong-to">{live.result ? 'Game' : (callOf(live.points) ?? `to ${POINTS}`)}</span>
          </div>
          {card(1)}
        </div>
      )}
      <p className={`pong-status${prompt.startsWith('Your') ? ' pong-status--you' : ''}${prompt ? '' : ' pong-status--quiet'}`} role="status">
        {prompt || ' '}
      </p>

      <div
        ref={stageEl}
        className="pong-stage"
        data-dark={(table === 'flat' && place.dark) || undefined}
        data-3d={table !== 'flat' || undefined}
        style={{ background: table === 'flat' ? place.sky : '#1d1540' }}
        onPointerDown={(e) => {
          e.preventDefault()
          tap(e.clientX < window.innerWidth / 2 ? -1 : 1, { id: e.pointerId, x: e.clientX })
        }}
        onPointerMove={(e) => {
          const a = rally.current.aim
          if (a?.pointer === e.pointerId && Math.abs(e.clientX - a.x) >= FLICK) release(e.clientX < a.x ? -1 : 1)
        }}
        onPointerUp={(e) => rally.current.aim?.pointer === e.pointerId && release()}
        onPointerCancel={(e) => rally.current.aim?.pointer === e.pointerId && release()}
      >
        {Court ? <><Court read={readCourt} players={[seats[seatOf(0)], opp]} flat={world} onTable={setTable} />{table !== 'flat' && said}</> : world}

        {lesson !== null && LESSONS[lesson]?.waits && (
          <div ref={thumbEl} className={`pong-thumb${LESSONS[lesson].slide ? ` pong-thumb--${sideName(LESSONS[lesson].slide!)}` : ''}`} style={{ left: LESSONS[lesson].to < 0 ? '25%' : '75%', visibility: 'hidden' }} aria-hidden="true">
            <i />
          </div>
        )}
        {banner && (
          <div key={banner.n} className={`pong-banner${banner.mine ? ' pong-banner--mine' : ''}`} aria-hidden="true">
            {banner.text}
          </div>
        )}
        {pow && lesson === null && (
          <div key={pow.n} className={`pong-pow${pow.mine ? ' pong-pow--mine' : ''}`} aria-hidden="true">
            {!pow.mine ? 'Smash!' : pow.aimed ? 'Aimed smash!' : 'Perfect smash!'}
          </div>
        )}
        {hint && lesson === null && !canPractise && (
          <p className="pong-hint" aria-hidden="true">
            {assists
              ? 'Tap the lit side as the ball reaches the ring · right on time is a smash, slide to aim it'
              : 'Tap the side the ball comes to · early goes across, late goes straight, on time is a smash: slide to aim it'}
          </p>
        )}
      </div>
      {lesson !== null && lesson >= LESSONS.length && (
        <div className="pong-howto" role="dialog" aria-label="Practice done">
          <div className="pong-howto__card">
            <p className="label">Practice done</p>
            <p className="pong-howto__end">
              White ring: <b>tap for a smash</b>.<br />
              Tap and slide: <b>it goes that way</b>.
            </p>
            <p className="pong-howto__end pong-howto__small">{level === 'easy' ? 'On easy the ring and the lit letter stay on to help you.' : 'In this match there’s no ring and no lit letter. Pick easy to keep them on.'}</p>
            <button type="button" className="btn btn--primary btn--block" onClick={endPractice}>
              Start the match
            </button>
            <button type="button" className="btn btn--block" onClick={startPractice}>
              Practise again
            </button>
          </div>
        </div>
      )}
      {canPractise && (
        <button type="button" className="pong-practice" onClick={startPractice}>
          Practise first
        </button>
      )}
      {awaySecs !== null && opp && (
        <p className="mt-banner" role="status">
          {opp.name} disconnected · ending the match in {awaySecs}s unless they’re back
        </p>
      )}
    </main>
  )
}

/** the table from above and a little in front: its top with the lines, the net, the front edge and legs */
function Table() {
  const { x0, x1, y0, y1 } = TABLE
  return (
    <g className="pong-table">
      <rect x={x0 - 1} y={y0 + 2} width={x1 - x0 + 2} height={y1 - y0 + 12} className="pong-table__under" />
      <line x1={x0 + 2} y1={y1 + 3} x2={x0 + 2} y2={y1 + 12} />
      <line x1={x1 - 2} y1={y1 + 3} x2={x1 - 2} y2={y1 + 12} />
      <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} className="pong-table__top" />
      <rect x={x0} y={y1} width={x1 - x0} height={2.4} className="pong-table__top" />
      <rect x={x0 + 1.2} y={y0 + 1.2} width={x1 - x0 - 2.4} height={y1 - y0 - 2.4} className="pong-table__edge" />
      <line x1={50} y1={y0 + 1} x2={50} y2={y1 - 1} className="pong-table__line" />
      <rect x={x0 - 3} y={NET_Y - 2.4} width={x1 - x0 + 6} height={4.2} className="pong-table__net" />
      <line x1={x0 - 3} y1={NET_Y - 0.2} x2={x1 + 3} y2={NET_Y - 0.2} />
    </g>
  )
}

/*
 * How to play, acted out: a ball comes over to the right, that side lights up, the ring closes in
 * on the bat and a thumb taps the right half just as the ball meets it.
 */
/** the scene on a loop at the top of How to play */
export function PongDemo() {
  return (
    <div className="pong-howto__demo" aria-hidden="true">
      <svg viewBox="0 0 100 56">
        <rect x="36" y="6" width="28" height="30" className="pong-howto__table" />
        <line x1="33" y1="21" x2="67" y2="21" className="pong-howto__net" />
        <line x1="50" y1="6" x2="50" y2="36" className="pong-howto__line" />
        <circle cx="72" cy="44" r="2.6" className="pong-howto__ring" />
        <circle cx="42" cy="2" r="2" className="pong-howto__ball" />
      </svg>
      <span className="pong-howto__l">L</span>
      <span className="pong-howto__r">R</span>
      <span className="pong-howto__half" />
      <span className="pong-howto__thumb" />
    </div>
  )
}

/* ── Match results ──────────────────────────────────────────────────── */

function Results({ room, me, st, seats, exit }: { room: Room; me: Me; st: PongState; seats: [Seated | null, Seated | null]; exit: MatchExit }) {
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const g = st.live.games
  const winner = (g[0] >= st.target ? 0 : 1) as Side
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
    session.start({ ...initialPongState(st.target, st.match + 1, ((st.place ?? 0) + (st.live.history?.length ?? 1)) % 4) })
  }, [session, me.isHost, imReady, oppReady, st.target, st.match])

  const names: [string, string] = [seats[0]?.name ?? 'You', seats[1]?.name ?? 'Ops']
  const rivalry = useRivalry(GAME, room, me, seats, winner, st.match, pongFeats(st.live), pingMoments(st.live))
  const scoreLine = `${g[0]} — ${g[1]}`
  const history = st.live.history ?? []
  const card: CardInput = {
    game: 'Ping Pong',
    winner,
    scoreLine,
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: [0, 1].map((k) => ({ name: names[k], seat: k as 0 | 1, score: String(g[k]), meta: 'games won' })) as CardInput['players'],
    detail: { kind: 'rounds', rows: history.map((h, i) => ({ word: `Game ${i + 1}`, seat: h[0] > h[1] ? 0 : 1, note: `${h[0]}–${h[1]}` })) },
  }

  return (
    <EndScene
      game={GAME}
      winner={winner}
      party={iWon}
      note={<>Match {st.match} · {seriesLabel(st.target).toLowerCase()}</>}
      title={iWon ? 'You win' : `${seats[winner]?.name ?? 'Ops'} wins`}
      line={history.length > 0 && history.map((h) => `${h[0]}–${h[1]}`).join(' · ')}
      cast={
          <>
            <ScoreCard p={seats[0]} you={me.seat === 0} value={g[0]} meta="Games" />
            <ScoreCard p={seats[1]} you={me.seat === 1} value={g[1]} meta="Games" />
          </>
        }
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={shareMessage('Ping Pong', GAME, names, winner, scoreLine)}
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
