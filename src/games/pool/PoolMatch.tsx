import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { useSound } from '../../lib/sound'
import { useBeforeUnload } from '../../lib/useBeforeUnload'
import { useScrollLock } from '../../lib/useScrollLock'
import type { MatchExit, Me } from '../../lobby/Lobby'
import { playersBySeat, type Room, type Seat } from '../../lobby/rooms'
import { AwayNote } from '../../match/AwayNote'
import { EndScene } from '../../match/EndScene'
import { MatchEnded } from '../../match/MatchEnded'
import { ResultActions } from '../../match/ResultActions'
import { ScoreCard } from '../../match/ScoreCard'
import { useSession } from '../../match/session'
import { shareLink, shareMessage } from '../../match/share'
import type { CardInput } from '../../match/shareCard'
import type { Seated } from '../../match/types'
import { useHold } from '../../match/useHold'
import { useOpponentAway } from '../../match/useOpponentAway'
import { useRivalry } from '../../match/useRivalry'
import { poolMoments } from '../../match/moments'
import { BALLS, FRAME_DT, OFF, POCKETS, R, groupOf, guide, simulate, type Ev } from './physics'
import { PoolBoard, type BoardHandle } from './Board'
import { useLying } from '../../match/useLying'
import { Rack } from './Rack'
import { STICK_LEN, standOff, type Sink, type View } from './ways'
import { RESULT_MS, canPlace, freshLive, groupName, nextFrame, onEight, playShot, whyNotThere, type Live } from './rules'
import { poolFeats } from './feats'
import '../../styles/pool.css'

const GAME = 'pool'
/** "Single frame" / "Best of 3" from the number of frames needed */
export const seriesLabel = (target: number) => (target === 1 ? 'Single frame' : `Best of ${target * 2 - 1}`)

export interface PoolState {
  /** frames needed to win the match */
  target: number
  match: number
  live: Live
  ready?: Record<string, boolean>
}

export function initialPoolState(target = 2, match = 1): PoolState {
  return { target, match, live: freshLive((match % 2 === 1 ? 0 : 1) as Seat) }
}

/** a ball's trip down a pocket */
const SINK_MS = 340
/** the cue coming through before the balls go: your own is already drawn back; someone else's you see draw back first */
const STRIKE_MS = 90
const WIND_MS = 430

export function PoolMatch({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as PoolState
  const live = st.live
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const watching = !!session.watching
  const mine = (s: Seat) => !session.local && !watching && s === me.seat
  const seats = playersBySeat(room)
  const name = (s: Seat) => (mine(s) ? 'You' : (seats[s]?.name ?? (s === 0 ? 'Player 1' : 'Player 2')))

  /* ── the shot that just came in plays out on screen before anything else changes ── */
  const [settled, setSettled] = useState<number | undefined>(live.shot?.n)
  const rolling = !!live.shot && live.shot.n !== settled
  const seriesOver = live.scores.s0 >= st.target || live.scores.s1 >= st.target
  const showResults = useHold(seriesOver && !rolling, RESULT_MS)
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !seriesOver
  useBeforeUnload(inMatch)
  useScrollLock(inMatch)
  const opp = seats[me.seat === 0 ? 1 : 0]
  const awaySecs = useOpponentAway(GAME, room.code, opp, inMatch)

  const board = useRef<BoardHandle>(null)
  /** the game as it stood before the shot now rolling: the scores and racks change when the balls have stopped */
  const before = useRef(live)
  useEffect(() => {
    if (!rolling) before.current = live
  })
  const shown = rolling ? before.current : live
  /** balls that have dropped so far in this shot */
  const [down, setDown] = useState<number[]>([])

  useEffect(() => {
    const shot = live.shot
    if (!shot || shot.n === settled) return
    const out = simulate(shot.from, shot)
    const events = out.events.slice().sort((a, b) => a.t - b.t)
    let raf = 0
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const wind = calm || mine(shot.by) || session.local ? 0 : WIND_MS
    const lead = calm ? 0 : wind + STRIKE_MS
    const t0 = performance.now() + lead
    const pulled = standOff(shot.power)
    const touching = R + 0.004
    let struck = false
    let e = 0
    let lastSound = 0
    const sinking: (Sink & { at: number })[] = []
    const now_ = new Float32Array(out.frames[0].length)
    setDown([])
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const b = board.current
      if (!b) return
      b.rolling(true)
      if (now < t0) {
        // drawn back, then through the ball
        const back = t0 - now > STRIKE_MS ? standOff(0) + (pulled - standOff(0)) * Math.min(1, ((lead - (t0 - now)) / wind) * 1.25) ** 0.7 : touching + (pulled - touching) * ((t0 - now) / STRIKE_MS) ** 0.6
        b.balls(out.frames[0], [], { cue: { x: shot.from[0], y: shot.from[1] }, angle: shot.angle, back })
        return
      }
      if (!struck) {
        struck = true
        sound('cue')
      }
      const t = (now - t0) / 1000
      const at = t / FRAME_DT
      const k = Math.min(out.frames.length - 1, Math.floor(at))
      // between one worked-out position and the next, so it's smooth on any screen
      const a = out.frames[k]
      const next = out.frames[Math.min(out.frames.length - 1, k + 1)]
      for (let n = 0; n < a.length; n++) now_[n] = a[n] === OFF || next[n] === OFF ? a[n] : a[n] + (next[n] - a[n]) * Math.min(1, at - k)
      // the knocks, the cushions and the pockets, as they happen (not too many at once)
      while (e < events.length && events[e].t <= t) {
        const ev: Ev = events[e++]
        if (ev.k === 'ball' && ev.speed > 3) b.jolt(0.1)
        if (now - lastSound < 45 && ev.k !== 'pot') continue
        lastSound = now
        if (ev.k === 'pot') {
          sinking.push({ ball: ev.a, from: { x: ev.x, y: ev.y }, to: POCKETS[ev.pocket], u: 0, at: now })
          if (ev.a) setDown((d) => [...d, ev.a])
          if (ev.a === 8 && live.result) b.peer(POCKETS[ev.pocket])
          sound('pot')
        } else if (ev.k === 'ball' && ev.speed > 0.05) sound('clink')
        else if (ev.k === 'cushion' && ev.speed > 0.3) sound('tick')
      }
      for (const sk of sinking) sk.u = Math.min(1, (now - sk.at) / SINK_MS)
      b.balls(now_, sinking)
      if (k >= out.frames.length - 1 && sinking.every((sk) => sk.u >= 1)) {
        cancelAnimationFrame(raf)
        b.rolling(false)
        setSettled(shot.n)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.shot?.n])

  // a finished frame: a pause, then the next rack (the match ends on the results screen); a watcher waits for the players to rack
  useEffect(() => {
    if (watching || !live.result || seriesOver || abandoned || rolling) return
    const finished = live.frame
    const t = setTimeout(() => session.move<Live>((cur) => nextFrame(cur, finished)).catch(() => {}), RESULT_MS)
    return () => clearTimeout(t)
  }, [session, watching, live.result, live.frame, seriesOver, abandoned, rolling])
  useEffect(() => {
    if (live.result && !rolling) sound(session.local || watching || live.result.winner === me.seat ? 'findBig' : 'end')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!live.result && !rolling])

  /* ── aiming ── */
  const myTurn = inMatch && !watching && !rolling && !live.result && (session.local || live.turn === me.seat)
  const [angle, setAngle] = useState(-Math.PI / 2)
  const [power, setPower] = useState(0)
  /** where on the cue ball you hit it: x left (−) / right (+), y draw (−) / follow (+), inside a circle of 1 */
  const [spin, setSpin] = useState({ x: 0, y: 0 })
  const [spinOpen, setSpinOpen] = useState(false)
  /** you tried something that can't be done: why, in the hint's place for a moment */
  const [why, setWhy] = useState<{ text: string; n: number } | null>(null)
  useEffect(() => {
    if (!why) return
    const t = setTimeout(() => setWhy(null), 2800)
    return () => clearTimeout(t)
  }, [why])
  const refuse = (text: string) => setWhy({ text, n: Date.now() })
  /** ball in hand: where you've put the cue ball (until you shoot) */
  const [placed, setPlaced] = useState<{ x: number; y: number } | null>(null)
  /** on the 8: the pocket you've called (until you shoot) */
  const [called, setCalled] = useState<number | null>(null)
  // a new shot (or frame) starts both afresh
  const shotKey = `${live.frame}:${live.shot?.n ?? 0}`
  useEffect(() => {
    setPlaced(null)
    setCalled(null)
    setPower(0)
    setWhy(null)
  }, [shotKey])
  const inHand = myTurn && live.inHand ? live.inHand : null
  const eightUp = myTurn && live.broken && onEight(live, live.turn)
  /** the position as you're lining it up: the cue ball where you've put it */
  const pos = useMemo(() => {
    if (!placed) return live.pos
    const p = live.pos.slice()
    p[0] = placed.x
    p[1] = placed.y
    return p
  }, [live.pos, placed])
  const aimGuide = useMemo(() => (myTurn ? guide(pos, angle) : null), [myTurn, pos, angle])
  /** aiming at the 8 and you haven't called: the pocket the 8 is heading for */
  const autoCall = useMemo(() => {
    const h = aimGuide?.hit
    if (!eightUp || !h || h.ball !== 8) return null
    const bx = pos[16]
    const by = pos[17]
    const ax = h.object.x - bx
    const ay = h.object.y - by
    let best: number | null = null
    let bestCos = 0.94
    POCKETS.forEach((q, k) => {
      const qx = q.x - bx
      const qy = q.y - by
      const c = (ax * qx + ay * qy) / (Math.hypot(ax, ay) * Math.hypot(qx, qy) || 1)
      if (c > bestCos) (bestCos = c), (best = k)
    })
    return best
  }, [eightUp, aimGuide, pos])
  const call = eightUp ? (called ?? autoCall) : null
  const lying = useLying()
  // once you have your kind, which ones are yours
  const kind = myTurn ? live.groups?.[live.turn] : undefined
  const yours = useMemo(() => (!kind ? [] : eightUp ? [8] : Array.from({ length: BALLS }, (_, n) => n).filter((n) => n && n !== 8 && groupOf(n) === kind)), [kind, eightUp])
  const view = useMemo<View>(
    () => ({ aim: myTurn ? { cue: { x: pos[0], y: pos[1] }, angle, power, guide: aimGuide } : null, inHand, calling: eightUp, call, yours }),
    [yours, myTurn, pos, angle, power, aimGuide, inHand, eightUp, call],
  )
  const rollingNow = useRef(rolling)
  rollingNow.current = rolling

  /** a finger on the table, in table units */
  const toTable = (e: { clientX: number; clientY: number }) => board.current?.at(e.clientX, e.clientY) ?? null
  const cue = { x: pos[0], y: pos[1] }
  const angleRef = useRef(angle)
  angleRef.current = angle
  const aimAt = (t: { x: number; y: number }) => {
    const dx = t.x - cue.x
    const dy = t.y - cue.y
    // right on top of the cue ball the angle jumps about: leave it
    if (Math.hypot(dx, dy) > R * 1.5) setAngle(Math.atan2(dy, dx))
  }
  /** is this spot on the cue (behind the ball, along the stick)? */
  const onStick = (t: { x: number; y: number }) => {
    const dx = Math.cos(angleRef.current)
    const dy = Math.sin(angleRef.current)
    const rx = t.x - cue.x
    const ry = t.y - cue.y
    const behind = -(rx * dx + ry * dy)
    return behind > R && behind < R + 0.06 + STICK_LEN && Math.abs(rx * dy - ry * dx) < 0.08
  }
  /** A finger on the table either points where to send the cue ball, or holds the cue and turns it round the ball. */
  const grip = useRef<null | 'aim' | 'stick' | 'place'>(null)
  const onTableDown = (e: ReactPointerEvent) => {
    const t = toTable(e)
    // (online) the other player's shot
    if (inMatch && !watching && !rolling && !live.result && !myTurn) return refuse(`Wait for ${name(live.turn)} to shoot`)
    if (!myTurn || !t) return
    // on the 8: tap a pocket to call it
    if (eightUp) {
      const k = POCKETS.findIndex((q) => Math.hypot(t.x - q.x, t.y - q.y) < 0.1)
      if (k >= 0) {
        setCalled(k)
        sound('tap')
        return
      }
    }
    e.currentTarget.setPointerCapture?.(e.pointerId)
    grip.current = inHand && Math.hypot(t.x - cue.x, t.y - cue.y) < R * 3 ? 'place' : onStick(t) ? 'stick' : 'aim'
    if (grip.current === 'aim') {
      // people try to drag the white ball: it only moves when it's in hand
      if (Math.hypot(t.x - cue.x, t.y - cue.y) < R * 1.5) refuse('Touch where you want it to go')
      aimAt(t)
    }
  }
  const onTableMove = (e: ReactPointerEvent) => {
    const t = toTable(e)
    if (!grip.current || !t || !myTurn) return
    if (grip.current === 'aim') return aimAt(t)
    // ball in hand: the cue ball follows your finger wherever it's allowed to go
    if (grip.current === 'place') {
      if (canPlace(live, t.x, t.y)) {
        setPlaced({ x: t.x, y: t.y })
        if (why) setWhy(null)
      } else {
        const text = whyNotThere(live, t.x, t.y)
        if (text && text !== why?.text) refuse(text)
      }
      return
    }
    // the cue points from your finger through the ball
    if (Math.hypot(t.x - cue.x, t.y - cue.y) > R * 2) setAngle(Math.atan2(cue.y - t.y, cue.x - t.x))
  }
  const onTableUp = () => {
    grip.current = null
  }

  // the fine-aim wheel: a slow nudge either way
  const nudge = useRef<number | null>(null)
  const fineDown = (e: ReactPointerEvent) => {
    if (!myTurn) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    nudge.current = e.clientY
  }
  const fineMove = (e: ReactPointerEvent) => {
    if (nudge.current === null) return
    const dy = e.clientY - nudge.current
    nudge.current = e.clientY
    setAngle((a) => a + dy * 0.0015)
  }

  // the power cue beside the table: pull it down, let go to strike (push it back up to call it off)
  const pull = useRef<{ y0: number; h: number; power: number; most: number } | null>(null)
  const powerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!myTurn) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    pull.current = { y0: e.clientY, h: e.currentTarget.getBoundingClientRect().height, power: 0, most: 0 }
  }
  const powerMove = (e: ReactPointerEvent) => {
    const p = pull.current
    if (!p) return
    p.power = Math.max(0, Math.min(1, (e.clientY - p.y0) / (p.h * 0.72)))
    p.most = Math.max(p.most, p.power)
    setPower(p.power)
  }
  const powerUp = () => {
    const p = pull.current
    pull.current = null
    // (the cue stays drawn back until the shot comes in and it goes through)
    // a tap doesn't shoot (pulled and pushed back up is calling it off)
    if (p && p.most < 0.03) refuse('Pull the cue down, then let go')
    if (!p || p.power < 0.03 || !shoot(p.power)) setPower(0)
  }

  const shoot = (strike: number) => {
    if (!myTurn) return false
    if (eightUp && call === null) {
      sound('error')
      refuse('First tap the pocket you’ll sink the 8 in')
      return false
    }
    const play = { cueAt: inHand && placed ? placed : null, call }
    const by = live.turn
    const a = angleRef.current
    // the status line keeps names, never 'You': online it's read on both phones
    const said = (k: Seat) => seats[k]?.name ?? (k === 0 ? 'Player 1' : 'Player 2')
    session.move<Live>((cur) => playShot(cur, by, { angle: a, power: strike, spin: spin.y, side: spin.x }, said, play)).then((ok) => ok || setPower(0), () => setPower(0))
    return true
  }

  /* ── screens ── */
  const groups = shown.groups
  const gone = (n: number) => down.includes(n) || shown.pos[n * 2] === OFF
  const meta = (s: Seat) => {
    const says = !shown.broken ? (shown.breaker === s ? 'Breaks' : 'Table open') : groups ? groupName(groups[s]) : 'Table open'
    return <Rack group={groups?.[s] ?? null} gone={gone} says={says} />
  }
  const card = (s: Seat) => (
    <ScoreCard p={seats[s]} you={mine(s)} active={session.local && !shown.result && shown.turn === s} turn={!shown.result && shown.turn === s} value={shown.scores[`s${s}`]} meta={meta(s)} />
  )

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

  const shooter = live.turn
  const status = rolling
    ? ''
    : live.result
      ? seriesOver
        ? `${live.result.why} · ${mine(live.result.winner) ? 'you win the match' : `${name(live.result.winner)} wins the match`}`
        : `${live.result.why} · frame ${live.frame + 1} next`
      : !live.broken
        ? `${mine(shooter) ? 'Your' : `${name(shooter)}’s`} break`
        : `${live.says ? `${live.says} · ` : ''}${mine(shooter) ? 'your' : `${name(shooter)}’s`} shot`
  /** what to do now, while it matters: put the cue ball down, call the 8, or wait for the other player */
  const hint = rolling || live.result
    ? null
    : why
    ? why.text
    : inHand === 'kitchen'
      ? 'Drag the white ball, then break'
      : inHand
        ? 'Drag the white ball anywhere, then shoot'
        : eightUp
          ? call === null
            ? 'Tap the pocket you’ll sink the 8 in'
            : `Called ${POCKET_NAMES[lying ? 1 : 0][call]} · tap to change`
          : !myTurn && !session.local && !watching
            ? `${name(live.turn)} is lining up a shot`
            : null

  return (
    <main className="poolm">
      <div className="mt-hud">
        {card(0)}
        <div className="poolm-frame">
          <span className="label">Frame {live.frame}</span>
          <span className="poolm-to">{seriesLabel(st.target)}</span>
        </div>
        {card(1)}
      </div>

      <div className="poolm-stage">
        <PoolBoard ref={board} view={view} pos={pos} rolling={rolling} lying={lying} busy={() => !!grip.current || !!pull.current || rollingNow.current} onPointerDown={onTableDown} onPointerMove={onTableMove} onPointerUp={onTableUp} onPointerCancel={onTableUp}>
          {/* what just happened, on the far rail for a moment (the cards show whose shot it is) */}
          {status && (
            <p key={status} className={`poolm-status${myTurn && !session.local ? ' poolm-status--you' : ''}${live.foul && !live.result ? ' poolm-status--foul' : ''}${live.result ? ' poolm-status--stay' : ''}`} role="status">
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </p>
          )}
          {hint && (
            <p key={`${hint}:${why?.n ?? 0}`} className={`poolm-hint${why ? ' poolm-hint--nudge' : ''}`} role="status">
              {hint}
            </p>
          )}
        </PoolBoard>

        <div className={`poolm-side${myTurn ? '' : ' poolm-side--off'}`}>
          <div className="poolm-fine" onPointerDown={fineDown} onPointerMove={fineMove} onPointerUp={() => (nudge.current = null)} onPointerCancel={() => (nudge.current = null)} aria-label="Fine aim: slide up or down">
            <span className="poolm-fine__ridges" style={{ backgroundPositionY: `${(angle * 600) % 10}px` }} />
          </div>
          <div
            className="poolm-power"
            onPointerDown={powerDown}
            onPointerMove={powerMove}
            onPointerUp={powerUp}
            onPointerCancel={() => ((pull.current = null), setPower(0))}
            role="slider"
            aria-label="Power: pull the cue down and let go to shoot"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(power * 100)}
          >
            <span className="poolm-power__ticks" aria-hidden="true" />
            <span className="poolm-power__cue" style={{ translate: `0 ${power * 72}%` }} aria-hidden="true" />
            {power > 0 && <span className="poolm-power__value">{Math.round(power * 100)}</span>}
          </div>
          <button
            type="button"
            className="poolm-spin"
            onClick={() => {
              sound('tap')
              setSpinOpen(true)
            }}
            aria-label={`Spin: ${spinWords(spin)} · tap to set it`}
          >
            <svg viewBox="-20 -20 40 40" aria-hidden="true">
              <defs>
                <radialGradient id="pool-spin-gloss" cx="35%" cy="30%" r="75%">
                  <stop offset="0" stopColor="#fff" />
                  <stop offset=".6" stopColor="#e9e6df" />
                  <stop offset="1" stopColor="#9a978f" />
                </radialGradient>
              </defs>
              <circle r="17" fill="url(#pool-spin-gloss)" />
              <circle cx={spin.x * 13} cy={-spin.y * 13} r="3.6" fill="#d42a2a" />
            </svg>
          </button>
        </div>
      </div>
      {awaySecs !== null && opp && (
        <AwayNote game={GAME} code={room.code} who={opp} secs={awaySecs} />
      )}
      {spinOpen && <SpinPicker spin={spin} onChange={setSpin} onClose={() => setSpinOpen(false)} />}
    </main>
  )
}

/** the pockets as they are on the screen: the table standing up it, and lying across it */
const POCKET_NAMES = [
  ['top left', 'top right', 'left side', 'right side', 'bottom left', 'bottom right'],
  ['top right', 'bottom right', 'top middle', 'bottom middle', 'top left', 'bottom left'],
]

/** what a spin does, in a few words */
const spinWords = ({ x, y }: { x: number; y: number }) => {
  if (Math.hypot(x, y) < 0.12) return 'none'
  const v = y > 0.25 ? 'follow' : y < -0.25 ? 'draw' : ''
  const h = x > 0.25 ? 'right' : x < -0.25 ? 'left' : ''
  return [v, h && `${h} side`].filter(Boolean).join(' and ') || 'a touch off centre'
}

/**
 * The spin picker: a big cue ball over the screen. Drag the red dot to where the cue tip should hit:
 * high to follow through, low to draw back, left or right to bend it off the cushions.
 */
function SpinPicker({ spin, onChange, onClose }: { spin: { x: number; y: number }; onChange: (s: { x: number; y: number }) => void; onClose: () => void }) {
  const { play } = useSound()
  const ball = useRef<SVGSVGElement>(null)
  const held = useRef(false)
  const MAX = 0.8
  const set = (e: ReactPointerEvent) => {
    const box = ball.current?.getBoundingClientRect()
    if (!box) return
    let x = ((e.clientX - box.left) / box.width) * 2 - 1
    let y = -(((e.clientY - box.top) / box.height) * 2 - 1)
    const d = Math.hypot(x, y)
    // the tip can't go right to the edge: it would miscue
    if (d > MAX) (x = (x / d) * MAX), (y = (y / d) * MAX)
    // a hair off the middle counts as the middle
    if (d < 0.08) (x = 0), (y = 0)
    onChange({ x: x / MAX, y: y / MAX })
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  // on the page itself: the match screen's entrance animation would trap a fixed overlay inside it
  return createPortal(
    <div className="poolm-spinpick" role="dialog" aria-modal="true" aria-label="Spin" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="poolm-spinpick__card">
        <p className="poolm-spinpick__title">Spin · {spinWords(spin)}</p>
        <div className="poolm-spinpick__ball">
          <span className="poolm-spinpick__tag poolm-spinpick__tag--t">Follow</span>
          <span className="poolm-spinpick__tag poolm-spinpick__tag--b">Draw</span>
          <span className="poolm-spinpick__tag poolm-spinpick__tag--l">Left</span>
          <span className="poolm-spinpick__tag poolm-spinpick__tag--r">Right</span>
          <svg
            ref={ball}
            viewBox="-100 -100 200 200"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId)
              held.current = true
              set(e)
            }}
            onPointerMove={(e) => held.current && set(e)}
            onPointerUp={() => (held.current = false)}
            onPointerCancel={() => (held.current = false)}
            aria-label="Drag the red dot to where the cue hits the ball"
          >
            <defs>
              <radialGradient id="pool-pick-gloss" cx="36%" cy="30%" r="78%">
                <stop offset="0" stopColor="#fff" />
                <stop offset=".55" stopColor="#ebe8e1" />
                <stop offset="1" stopColor="#8f8c84" />
              </radialGradient>
            </defs>
            <circle r="96" fill="url(#pool-pick-gloss)" />
            <circle r={96 * MAX} fill="none" stroke="#000" strokeOpacity=".12" strokeDasharray="4 5" />
            <line x1="-96" x2="96" y1="0" y2="0" stroke="#000" strokeOpacity=".14" />
            <line y1="-96" y2="96" x1="0" x2="0" stroke="#000" strokeOpacity=".14" />
            <circle cx={spin.x * MAX * 96} cy={-spin.y * MAX * 96} r="13" fill="#d42a2a" stroke="#7a1414" strokeWidth="2" />
            <circle cx={spin.x * MAX * 96 - 4} cy={-spin.y * MAX * 96 - 4} r="3.5" fill="#fff" opacity=".5" />
          </svg>
        </div>
        <div className="poolm-spinpick__actions">
          <button
            type="button"
            className="btn"
            onClick={() => {
              play('tap')
              onChange({ x: 0, y: 0 })
            }}
          >
            Centre
          </button>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              play('tap')
              onClose()
            }}
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/* ── Match results ──────────────────────────────────────────────────── */

function Results({ room, me, st, seats, exit }: { room: Room; me: Me; st: PoolState; seats: [Seated | null, Seated | null]; exit: MatchExit }) {
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const s = [st.live.scores.s0, st.live.scores.s1]
  const winner = (s[0] >= st.target ? 0 : 1) as Seat
  const noYou = session.local || !!session.watching
  const iWon = noYou || winner === me.seat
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
  const oppGone = room.status === 'abandoned' || !opp?.online
  const dealt = useRef(false)
  useEffect(() => {
    if (!me.isHost || dealt.current || !imReady || !oppReady) return
    dealt.current = true
    session.start({ ...initialPoolState(st.target, st.match + 1) })
  }, [session, me.isHost, imReady, oppReady, st.target, st.match])

  const names: [string, string] = [seats[0]?.name ?? 'Player 1', seats[1]?.name ?? 'Player 2']
  const rivalry = useRivalry(GAME, room, me, seats, winner, st.match, poolFeats(st.live), poolMoments(st.live))
  const scoreLine = `${s[0]} — ${s[1]}`
  const history = st.live.history ?? []
  const card: CardInput = {
    game: 'Pool',
    winner,
    scoreLine,
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: [0, 1].map((k) => ({ name: names[k], seat: k as 0 | 1, score: String(s[k]), meta: 'frames won' })) as CardInput['players'],
    detail: { kind: 'rounds', rows: history.map((h, i) => ({ word: `Frame ${i + 1}`, seat: h.winner, note: h.why })) },
  }

  return (
    <EndScene
      game={GAME}
      winner={winner}
      party={iWon}
      note={<>Match {st.match} · {seriesLabel(st.target).toLowerCase()}</>}
      title={iWon && !noYou ? 'You win' : `${seats[winner]?.name ?? 'They'} wins`}
      cast={
          <>
            <ScoreCard p={seats[0]} you={!noYou && me.seat === 0} value={s[0]} meta="Frames" />
            <ScoreCard p={seats[1]} you={!noYou && me.seat === 1} value={s[1]} meta="Frames" />
          </>
        }
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={shareMessage('Pool', GAME, names, winner, scoreLine)}
          oppName={opp?.name}
          imReady={imReady}
          oppReady={oppReady}
          oppGone={oppGone}
          onReady={() => {
            sound('tap')
            session.ready(me.id)
          }}
          onLeave={exit.now}
          watching={session.watching}
        />
      }
    >
      {history.length > 0 && (
        <ol className="end-lines">
          {history.map((h, i) => (
            <li key={i}>
              Frame {i + 1}: {h.why}
            </li>
          ))}
        </ol>
      )}
    </EndScene>
  )
}
