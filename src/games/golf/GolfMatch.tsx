import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useMatchColour } from '../../lib/pageColour'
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
import { GolfBoard, type BoardHandle, type Pull, type View } from './Board'
import { OPS_THINK, opsPonder } from './bot'
import { golfFeats } from './feats'
import { holeById } from './holes'
import { FRAME_DT, simulate } from './physics'
import { placeById } from './places'
import { HOLES_PER_MATCH, HOLE_MS, PICKED_UP, cardOf, freshLive, parOf, playShot, totalOf, type Live } from './rules'
import '../../styles/golf.css'

const GAME = 'golf'

export interface GolfState {
  match: number
  live: Live
  ready?: Record<string, boolean>
}

export function initialGolfState(match = 1): GolfState {
  return { match, live: freshLive((match % 2 === 1 ? 0 : 1) as Seat) }
}

/** how far a full-strength pull goes: this much of the screen's shorter side, and at most so many px */
const PULL = 0.4
const PULL_MAX = 150
/** let go this close (px) to where you started and nothing happens: the shot is called off */
const CANCEL = 12
/** a ball that's in, before the other player's turn */
const SINK_MS = 480
const COLOUR = ['Orange', 'Blue']
const rnd = (v: number) => Math.round(v * 1e4) / 1e4

export function GolfMatch({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as GolfState
  const live = st.live
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const watching = !!session.watching
  const vsOps = !!session.bot
  const mine = (s: Seat) => !session.local && !watching && s === me.seat
  const seats = playersBySeat(room)
  const name = (s: Seat) => (mine(s) ? 'You' : (seats[s]?.name ?? (s === 0 ? 'Player 1' : 'Player 2')))

  /* ── the shot that just came in plays out on screen before anything else changes ── */
  const [settled, setSettled] = useState<number | undefined>(live.shot?.n)
  const [flash, setFlash] = useState<{ n: number; text: string } | null>(null)
  const rolling = !!live.shot && live.shot.n !== settled
  const rollingNow = useRef(rolling)
  rollingNow.current = rolling
  const shot = live.shot
  // while a shot plays out, the hole it was played on (the state may already be on the next one)
  const at = rolling && shot ? shot.at : live.at
  const hole = holeById(live.holes[at])
  const seriesOver = !!live.result
  const showResults = useHold(seriesOver && !rolling, 900)
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !seriesOver
  if (import.meta.env.DEV) (window as { golf?: unknown }).golf = { live, rolling, at, phase: () => clock.current.phase + (performance.now() - clock.current.at) / 1000 } // for the browser tests
  useMatchColour(showResults || abandoned ? null : placeById(hole.place).sky)
  useBeforeUnload(inMatch)
  useScrollLock(inMatch)
  const opp = seats[me.seat === 0 ? 1 : 0]
  const awaySecs = useOpponentAway(GAME, room.code, opp, inMatch && !vsOps)

  /* ── the clock everything that moves runs on: every screen restarts it from the shot's phase, so they agree ── */
  const clock = useRef({ phase: 0, at: performance.now() })
  const phaseNow = useCallback(() => clock.current.phase + (performance.now() - clock.current.at) / 1000, [])

  /* ── replaying a shot ── */
  const board = useRef<BoardHandle>(null)
  // once a shot has played out, every ball goes where the match says it is
  const spots = live.balls.map((b) => `${b.x},${b.y},${b.done ? 1 : 0}`).join()
  useEffect(() => {
    if (rolling) return
    for (const s of [0, 1] as Seat[]) board.current?.put(s, live.balls[s].x, live.balls[s].y, !live.balls[s].done)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rolling, spots, hole])
  useEffect(() => {
    if (!shot || shot.n === settled) return
    const h = holeById(live.holes[shot.at])
    const out = simulate(h, shot.from, shot)
    clock.current = { phase: shot.phase, at: performance.now() }
    let raf = 0
    let hold = 0
    let e = 0
    let lastSound = 0
    const t0 = performance.now()
    board.current?.roll(shot.by, ...shot.from)
    sound('cue')
    const tick = (now: number) => {
      const t = Math.max(0, (now - t0) / 1000)
      const f = Math.min(out.frames.length - 1, t / FRAME_DT)
      const k = Math.floor(f)
      const [a, b] = [out.frames[k], out.frames[Math.min(k + 1, out.frames.length - 1)]]
      board.current?.roll(shot.by, a[0] + (b[0] - a[0]) * (f - k), a[1] + (b[1] - a[1]) * (f - k))
      while (e < out.events.length && out.events[e].t <= t) {
        const ev = out.events[e++]
        board.current?.event(shot.by, ev)
        if (ev.k === 'in') {
          sound('pot')
          continue
        }
        if (ev.k === 'splash') {
          sound('splat')
          continue
        }
        if (ev.k === 'pipe') {
          sound('clack')
          continue
        }
        if (now - lastSound < 45) continue
        lastSound = now
        if (ev.k === 'bump') sound('clink')
        else if (ev.k === 'lip') sound('tick')
        else if (ev.k === 'wall' && ev.speed > 0.15) sound('clack')
      }
      if (k >= out.frames.length - 1) {
        const shots = shot.at === live.at ? live.balls[shot.by].n : cardOf(live, shot.by)[shot.at]
        const who = name(shot.by)
        const text = shot.holed ? (shots === 1 ? `Ace! ${who}` : `In! ${who} · ${shots}`) : shot.wet ? `Splash! +1 · ${who}` : shot.up ? `Picked up · ${who} · ${PICKED_UP}` : null
        if (text) setFlash({ n: shot.n, text })
        if (shot.holed && shots === 1) sound('findBig')
        // the hole is over: let it sink in before the next one comes up
        const next = shot.at !== live.at || !!live.result
        const done = () => setSettled(shot.n)
        if (next) hold = window.setTimeout(done, HOLE_MS)
        else if (shot.wet) hold = window.setTimeout(done, 650)
        else if (shot.holed) hold = window.setTimeout(done, SINK_MS)
        else done()
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => (cancelAnimationFrame(raf), clearTimeout(hold))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shot?.n])

  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => setFlash(null), 1400)
    return () => clearTimeout(t)
  }, [flash])

  /* ── "Hole 3 · Par 3" as each hole comes up ── */
  const [intro, setIntro] = useState<number | null>(null)
  const introduced = useRef('')
  useEffect(() => {
    const key = `${st.match}:${live.at}`
    if (rolling || !inMatch || introduced.current === key) return
    introduced.current = key
    setIntro(live.at)
  }, [st.match, live.at, rolling, inMatch])
  useEffect(() => {
    if (intro === null) return
    const t = setTimeout(() => setIntro(null), 1500)
    return () => clearTimeout(t)
  }, [intro])

  useEffect(() => {
    if (seriesOver && !rolling) sound('end')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seriesOver && !rolling])

  /* ── Ops lines up her shot once everything has stopped ── */
  const level = session.level ?? 'medium'
  useEffect(() => {
    if (!vsOps || !inMatch || rolling || live.turn !== 1 || live.balls[1].done) return
    const [lo, hi] = OPS_THINK[level]
    const n = live.shot?.n ?? 0
    let off = false
    const wait = lo + Math.random() * (hi - lo)
    const b = live.balls[1]
    const thought = opsPonder(holeById(live.holes[live.at]), [b.x, b.y], rnd(phaseNow() + wait / 1000), level)
    const t = setTimeout(async () => {
      const s = await thought
      if (off) return
      session.move<Live>((cur) => ((cur.shot?.n ?? 0) === n ? playShot(cur, 1, s) : undefined)).catch(() => {})
    }, wait)
    return () => ((off = true), clearTimeout(t))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vsOps, inMatch, rolling, live.turn, live.shot?.n, level])

  /* ── aiming: put a finger down anywhere, drag back away from where you want it to go, let go ── */
  const myTurn = inMatch && !watching && !rolling && (session.local ? true : live.turn === me.seat) && !(vsOps && live.turn !== 0)
  type Aim = { x0: number; y0: number; id: number; pull: Pull | null }
  const [aim, setAimState] = useState<Aim | null>(null)
  const aimRef = useRef(aim)
  const setAim = (a: Aim | null) => {
    aimRef.current = a
    setAimState(a)
  }
  useEffect(() => setAim(null), [myTurn])

  const pullOf = (a: Aim, e: ReactPointerEvent): Pull | null => {
    const dx = a.x0 - e.clientX
    const dy = a.y0 - e.clientY
    const d = Math.hypot(dx, dy)
    if (d < CANCEL || !board.current) return null
    return { angle: rnd(board.current.angleOf(dx, dy)), power: rnd(Math.min(1, (d - CANCEL) / Math.min(PULL_MAX, Math.min(innerWidth, innerHeight) * PULL))) }
  }
  const onDown = (e: ReactPointerEvent) => {
    if (!myTurn || aimRef.current) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    setAim({ x0: e.clientX, y0: e.clientY, id: e.pointerId, pull: null })
  }
  const onMove = (e: ReactPointerEvent) => {
    const a = aimRef.current
    if (a && a.id === e.pointerId) setAim({ ...a, pull: pullOf(a, e) })
  }
  const onUp = (e: ReactPointerEvent) => {
    const a = aimRef.current
    if (!a || a.id !== e.pointerId) return
    const p = pullOf(a, e)
    setAim(null)
    if (!p || !myTurn) return
    const by = live.turn
    const s = { ...p, phase: rnd(phaseNow()) }
    session.move<Live>((cur) => playShot(cur, by, s)).catch(() => {})
  }
  const onCancel = (e: ReactPointerEvent) => {
    if (aimRef.current?.id === e.pointerId) setAim(null)
  }
  const [view, setView] = useState<View>('whole')
  const [in3D, setIn3D] = useState(false)

  /* ── screens ── */
  const meta = (s: Seat) => {
    if (seriesOver) return COLOUR[s]
    const b = live.balls[s]
    if (b.done) return b.n >= PICKED_UP ? 'Picked up' : `In · ${b.n}`
    return `${b.n} shot${b.n === 1 ? '' : 's'}`
  }
  const card = (s: Seat) => {
    const total = totalOf(live, s)
    return <ScoreCard p={seats[s]} you={mine(s)} active={session.local && inMatch && live.turn === s} turn={inMatch && !rolling && live.turn === s} value={total} score={-total} meta={meta(s)} />
  }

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

  const playoff = at >= HOLES_PER_MATCH
  const hint = rolling || !inMatch || intro !== null
    ? null
    : aim
      ? aim.pull
        ? 'Slide back to cancel'
        : 'Let go here to cancel'
      : myTurn
        ? session.local
          ? `${name(live.turn)}’s shot · ${COLOUR[live.turn].toLowerCase()}`
          : live.balls[live.turn].n ? 'Your shot' : 'Drag back anywhere, let go'
        : watching
          ? `${name(live.turn)}’s shot`
          : `${name(live.turn)} ${vsOps ? 'is lining one up' : 'is lining up a shot'}`

  return (
    <main className="golf">
      <div className="mt-hud">
        {card(0)}
        <div className="golf-hole">
          <span className="label">{playoff ? 'Playoff' : `Hole ${at + 1}/${HOLES_PER_MATCH}`}</span>
          <span>Par {hole.par}</span>
        </div>
        {card(1)}
      </div>

      <div className="golf-stage">
        <GolfBoard
          ref={board}
          hole={hole}
          active={rolling && shot ? shot.by : live.turn}
          mine={myTurn}
          rolling={rolling}
          pull={aim?.pull ?? null}
          view={view}
          phase={phaseNow}
          busy={() => aimRef.current !== null || rollingNow.current}
          onScene={setIn3D}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onCancel}
        />
        {intro !== null && (
          <p key={`i${intro}`} className="golf-stamp golf-stamp--intro" role="status">
            {intro >= HOLES_PER_MATCH ? 'Playoff' : `Hole ${intro + 1}`}
            <small>
              {hole.name} · par {hole.par}
              <br />
              {placeById(hole.place).name}
            </small>
          </p>
        )}
        {flash && (
          <p key={flash.n} className="golf-stamp" role="status">
            {flash.text}
          </p>
        )}
        {hint && (
          <p key={hint} className="golf-hint" role="status">
            {hint}
          </p>
        )}
        {in3D && !aim && (
          <button type="button" className="icon-btn golf-view" onClick={() => setView(view === 'whole' ? 'ball' : 'whole')} aria-label={view === 'whole' ? 'Look from behind the ball' : 'See the whole hole'}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {view === 'whole' ? <><circle cx="12" cy="16.5" r="4.500" /><path d="M12 8V3m-3 3 3-3 3 3" /></> : <><rect x="6" y="3" width="12" height="18" rx="2" /><path d="M12 12V6.500l3 1.500-3 1.500" /><path d="M12 17h.01" /></>}
            </svg>
          </button>
        )}
      </div>
      {awaySecs !== null && opp && (
        <AwayNote game={GAME} code={room.code} who={opp} secs={awaySecs} />
      )}
    </main>
  )
}

/* ── Match results ──────────────────────────────────────────────────── */

function Results({ room, me, st, seats, exit }: { room: Room; me: Me; st: GolfState; seats: [Seated | null, Seated | null]; exit: MatchExit }) {
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const live = st.live
  const winner = (live.result?.winner ?? -1) as Seat | -1
  const noYou = session.local || !!session.watching
  const iWon = winner !== -1 && (noYou || winner === me.seat)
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
  const oppGone = !session.bot && (room.status === 'abandoned' || !opp?.online)
  const dealt = useRef(false)
  useEffect(() => {
    if (!me.isHost || dealt.current || !imReady || !oppReady) return
    dealt.current = true
    session.start({ ...initialGolfState(st.match + 1) })
  }, [session, me.isHost, imReady, oppReady, st.match])

  const names: [string, string] = [seats[0]?.name ?? 'Player 1', seats[1]?.name ?? 'Player 2']
  const rivalry = useRivalry(GAME, room, me, seats, winner, st.match, golfFeats(live))
  const c = [cardOf(live, 0), cardOf(live, 1)]
  const sum = (k: number) => c[k].slice(0, HOLES_PER_MATCH).reduce((a, b) => a + b, 0)
  const parTotal = live.holes.slice(0, HOLES_PER_MATCH).reduce((a, id) => a + holeById(id).par, 0)
  const played = Math.max(c[0].length, c[1].length)
  const playoff = played > HOLES_PER_MATCH
  const scoreLine = playoff ? `${sum(0)} — ${sum(1)} · playoff ${c[0][HOLES_PER_MATCH]}–${c[1][HOLES_PER_MATCH]}` : `${sum(0)} — ${sum(1)}`
  const card: CardInput = {
    game: 'Mini Golf',
    winner,
    scoreLine,
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: [0, 1].map((k) => ({ name: names[k], seat: k as 0 | 1, score: String(sum(k)), meta: 'shots' })) as CardInput['players'],
    detail: {
      kind: 'rounds',
      rows: Array.from({ length: played }, (_, at) => ({
        word: at >= HOLES_PER_MATCH ? `Playoff · par ${parOf(live, at)}` : `Hole ${at + 1} · par ${parOf(live, at)}`,
        seat: c[0][at] < c[1][at] ? 0 : c[1][at] < c[0][at] ? 1 : null,
        note: `${c[0][at]}–${c[1][at]}`,
      })),
    },
  }
  const title = winner === -1 ? 'Draw' : iWon && !noYou ? 'You win' : `${seats[winner]?.name ?? 'They'} wins`

  return (
    <EndScene
      game={GAME}
      winner={winner}
      party={iWon}
      title={title}
      cast={
          <>
            <ScoreCard p={seats[0]} you={!noYou && me.seat === 0} value={sum(0)} score={-sum(0)} meta="Shots" />
            <ScoreCard p={seats[1]} you={!noYou && me.seat === 1} value={sum(1)} score={-sum(1)} meta="Shots" />
          </>
        }
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={shareMessage('Mini Golf', GAME, names, winner, scoreLine)}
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
      <table className="golf-card">
        <thead>
          <tr>
            <th>Hole</th>
            <th>Par</th>
            <th className="golf-card--0">{names[0]}</th>
            <th className="golf-card--1">{names[1]}</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: played }, (_, at) => (
            <tr key={at} className={at === HOLES_PER_MATCH ? 'golf-card__playoff' : undefined}>
              <td>{at >= HOLES_PER_MATCH ? 'Playoff' : at + 1}</td>
              <td>{parOf(live, at)}</td>
              {[0, 1].map((k) => (
                <td key={k} className={c[k][at] === 1 ? 'golf-card__ace' : c[k][at] < parOf(live, at) ? 'golf-card__under' : undefined}>
                  {c[k][at] ?? '–'}
                </td>
              ))}
            </tr>
          ))}
          <tr className="golf-card__total">
            <td>Total</td>
            <td>{parTotal}</td>
            <td>{sum(0)}</td>
            <td>{sum(1)}</td>
          </tr>
        </tbody>
      </table>
    </EndScene>
  )
}
